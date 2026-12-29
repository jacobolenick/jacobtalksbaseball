import type { Span } from "./article"
import { clip, type FeedItem } from "./feed"
import { storyPath } from "./league"
import { pageInfo, PAGES, SITE, SOCIAL, type PageInfo } from "./pages"
import { PODCAST_RSS } from "./podcast"
import { storySlug } from "./story"

type Size = { width: number; height: number }

function escape(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

/** Width and height from a JPEG's frame header. */
export function jpegSize(bytes: Uint8Array): Size | null {
  let at = 2
  while (at + 9 < bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1]
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: bytes[at + 5] * 256 + bytes[at + 6], width: bytes[at + 7] * 256 + bytes[at + 8] }
    }
    at += 2 + bytes[at + 2] * 256 + bytes[at + 3]
  }
  return null
}

/** Fails the build when a tag goes missing, rather than quietly publishing the wrong details. */
function swap(html: string, pattern: RegExp, next: string): string {
  if (!pattern.test(html)) throw new Error(`index.html has no tag matching ${pattern}`)
  return html.replace(pattern, () => next)
}

function withTags(html: string, title: string, url: string, tags: [string, string][]): string {
  let page = swap(html, /<title>[^<]*<\/title>/, `<title>${escape(title)}</title>`)
  page = swap(page, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${escape(url)}" />`)
  for (const [name, content] of tags) {
    const attribute = name.startsWith("og:") ? "property" : "name"
    page = swap(page, new RegExp(`<meta\\s+${attribute}="${name}"[^>]*>`), content ? `<meta ${attribute}="${name}" content="${escape(content)}" />` : "")
  }
  return page
}

/** Facts in the form search engines read. `<` is escaped so text can never close the script. */
function withFacts(html: string, facts: object[]): string {
  const data = JSON.stringify({ "@context": "https://schema.org", "@graph": facts }).replace(/</g, "\\u003c")
  return swap(html, /<\/head>/, `  <script type="application/ld+json">${data}</script>\n  </head>`)
}

/** Text for readers that do not run the app. The app replaces it as soon as it starts. */
function withBody(html: string, logo: string, main: string): string {
  const links = PAGES.filter((page) => page.league === "mlb" && page.tab !== "profile")
    .map(({ info }) => `<a href="${info.path}">${info.name}</a>`)
    .join("")
  const header = `<header class="topbar"><div class="ticker"><a class="brand" href="/"><img src="${logo}" alt="Jacob Talks Baseball" /></a></div><div class="navbar"><nav class="tabs" aria-label="Sections">${links}</nav></div></header>`
  return swap(html, /<div id="root"><\/div>/, `<div id="root">${header}<main>${main}</main></div>`)
}

const JACOB = { "@type": "Person", "@id": `${SITE}/jacob#person`, name: "Jacob Olenick", url: `${SITE}/jacob`, jobTitle: "Baseball creator", sameAs: SOCIAL }

function publisher(logo: string) {
  return { "@type": "Organization", "@id": `${SITE}/#organization`, name: "Jacob Talks Baseball", url: `${SITE}/`, logo: `${SITE}${logo}`, founder: { "@id": JACOB["@id"] }, sameAs: SOCIAL }
}

function articleUrl(item: FeedItem): string {
  return storyPath("mlb", storySlug(item))
}

export function sectionPage(html: string, info: PageInfo, logo: string, articles: FeedItem[]): string {
  const url = `${SITE}${info.path}`
  const facts: object[] = [publisher(logo), JACOB]
  if (info.path === "/") {
    facts.push({ "@type": "WebSite", "@id": `${SITE}/#website`, name: "Jacob Talks Baseball", url, description: info.description, inLanguage: "en", publisher: { "@id": `${SITE}/#organization` } })
  } else {
    facts.push({ "@type": info.path === "/jacob" ? "ProfilePage" : "WebPage", name: info.title, url, description: info.description, ...(info.path === "/jacob" ? { mainEntity: { "@id": JACOB["@id"] } } : {}) })
  }
  if (info.path === "/podcast") {
    facts.push({ "@type": "PodcastSeries", name: "Jacob Talks Baseball Podcast", url, description: info.description, webFeed: PODCAST_RSS, author: { "@id": JACOB["@id"] } })
  }
  const latest = info.path === "/" || info.path === "/jacob" ? articles : []
  const list = (heading: string, rows: { path: string; name: string; text: string }[]) =>
    `<section class="group"><h2>${heading}</h2><div class="card">${rows
      .map((row) => `<a class="related" href="${row.path}"><span><strong>${escape(row.name)}</strong><small>${escape(row.text)}</small></span></a>`)
      .join("")}</div></section>`
  const main = [
    `<h1>${escape(info.heading)}</h1><p class="lede">${escape(info.description)}</p>`,
    latest.length ? list("Articles by Jacob", latest.map((item) => ({ path: articleUrl(item), name: item.title, text: item.text }))) : "",
    info.path === "/" ? list("Explore", PAGES.filter((page) => page.info.path !== "/").map((page) => ({ path: page.info.path, name: page.info.name, text: page.info.description }))) : "",
  ].join("")
  const page = withTags(html, info.title, url, [
    ["description", info.description],
    ["og:url", url],
    ["og:title", info.title],
    ["og:description", info.description],
    ["twitter:title", info.title],
    ["twitter:description", info.description],
  ])
  return withBody(withFacts(page, facts), logo, main)
}

function spansHtml(spans: Span[]): string {
  return spans
    .map((span) => {
      const text = escape(span.text)
      if (span.href) return `<a href="${escape(span.href)}">${text}</a>`
      return span.style ? `<${span.style}>${text}</${span.style}>` : text
    })
    .join("")
}

/** An article with its own link preview, its facts, and its full text. */
export function articlePage(html: string, item: FeedItem, size: Size | null, logo: string): string {
  const url = `${SITE}${articleUrl(item)}`
  const image = `${SITE}${item.image}`
  const summary = clip(item.text, 200)
  const published = new Date(item.stamp).toISOString()
  const page = withTags(html, `${item.title} | Jacob Talks Baseball`, url, [
    ["description", summary],
    ["og:type", "article"],
    ["og:url", url],
    ["og:title", item.title],
    ["og:description", summary],
    ["og:image", image],
    ["og:image:width", String(size?.width ?? "")],
    ["og:image:height", String(size?.height ?? "")],
    ["og:image:alt", item.title],
    ["twitter:title", item.title],
    ["twitter:description", summary],
    ["twitter:image", image],
  ])
  const facts = [
    publisher(logo),
    JACOB,
    {
      "@type": "Article",
      headline: item.title,
      description: summary,
      image: [image],
      datePublished: published,
      author: { "@id": JACOB["@id"], "@type": "Person", name: JACOB.name, url: JACOB.url },
      publisher: { "@id": `${SITE}/#organization` },
      mainEntityOfPage: url,
      inLanguage: "en",
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Jacob Talks Baseball", item: `${SITE}/` },
        { "@type": "ListItem", position: 2, name: item.title, item: url },
      ],
    },
  ]
  const day = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "America/New_York" }).format(item.stamp)
  const body = (item.body ?? [])
    .map((block) => (block.type === "heading" ? `<h2>${spansHtml(block.spans)}</h2>` : `<p class="article-text">${spansHtml(block.spans)}</p>`))
    .join("")
  const main = `<article class="article"><p class="kicker">${escape(item.source)}</p><h1>${escape(item.title)}</h1><p class="article-meta">${escape(item.author)} · <time datetime="${published}">${day}</time></p><img src="${item.image}" alt="" />${body}</article>`
  return withBody(withFacts(page, facts), logo, main)
}

/** Stories from other outlets belong to those outlets, and leave the feed within days. */
export function borrowedStoryPage(html: string): string {
  return swap(swap(html, /\s*<link rel="canonical"[^>]*>/, ""), /<meta\s+name="robots"[^>]*>/, '<meta name="robots" content="noindex, follow" />')
}

export function sitemap(articles: FeedItem[]): string {
  const rows = [
    ...PAGES.map(({ info }) => `  <url><loc>${SITE}${info.path}</loc></url>`),
    ...articles.map((item) => `  <url><loc>${SITE}${articleUrl(item)}</loc><lastmod>${new Date(item.stamp).toISOString()}</lastmod></url>`),
  ]
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</urlset>\n`
}

/** A plain guide to the site for AI assistants. See llmstxt.org. */
export function llmsGuide(articles: FeedItem[]): string {
  const link = (name: string, path: string, text: string) => `- [${name}](${SITE}${path}): ${text}`
  const pages = (mlb: boolean) => PAGES.filter((page) => (page.league === "mlb") === mlb).map(({ info }) => link(info.name, info.path, info.description))
  return [
    "# Jacob Talks Baseball",
    `> ${pageInfo("mlb", "feed").description}`,
    "Jacob Talks Baseball is run by Jacob Olenick, a baseball creator and podcast host. Articles are written by Jacob. News stories in the feed come from other outlets, which are credited and linked.",
    `## Articles by Jacob\n\n${articles.map((item) => link(item.title, articleUrl(item), item.text)).join("\n")}`,
    `## MLB\n\n${pages(true).join("\n")}`,
    `## Leagues around the world\n\n${pages(false).join("\n")}`,
    `## Follow Jacob\n\n${SOCIAL.map((url) => `- ${url}`).join("\n")}\n- Podcast RSS feed: ${PODCAST_RSS}`,
  ].join("\n\n") + "\n"
}
