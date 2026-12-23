import { attr, blocks, clip, decode, tag, type FeedItem } from "./feed"
import { clubsIn } from "./teams"

export type Outlet = {
  name: string
  url: string
  format: "rss" | "espn"
  /** The outlet puts the sport in its links, so only /mlb/ and /baseball/ links are kept. */
  sportInUrl: boolean
}

export const OUTLETS: Outlet[] = [
  { name: "ESPN", url: "https://site.api.espn.com/apis/site/v2/sports/baseball/mlb/news?limit=40", format: "espn", sportInUrl: true },
  {
    name: "FOX Sports",
    url: "https://api.foxsports.com/v2/content/optimized-rss?partnerKey=MB0Wehpmuj2lUhuRhQaafhBjAJqaPU244mlTDK1i&size=30&tags=fs/mlb",
    format: "rss",
    sportInUrl: true,
  },
  { name: "CBS Sports", url: "https://www.cbssports.com/rss/headlines/mlb/", format: "rss", sportInUrl: true },
  { name: "The Athletic", url: "https://www.nytimes.com/athletic/rss/mlb/", format: "rss", sportInUrl: false },
  { name: "New York Post", url: "https://nypost.com/mlb/feed/", format: "rss", sportInUrl: false },
]

const DAYS = 7
const PER_OUTLET = 15

const BASEBALL =
  /\b(mlb|mlbpa|baseball|world series|home runs?|homers?|pitch(er|ers|ing)|bullpen|innings?|batting|shortstop|outfielder|infielder|alcs|nlcs|cy young|npb|cooperstown|minor[\s-]leagues?|(al|nl) (east|central|west))\b/i
const OTHER_SPORT =
  /\b(nfl|nba|wnba|nhl|ufc|pga|nascar|mls|f1|ncaa|football|basketball|hockey|soccer|golf|tennis|quarterbacks?|touchdowns?|super bowl)\b/i

function hasBaseball(text: string): boolean {
  return BASEBALL.test(text) || clubsIn(text).length > 0
}

/** Outlets let other sports into their MLB feeds, so every story is checked. */
export function isBaseballStory(outlet: Outlet, story: { title: string; text: string; url: string }): boolean {
  let path: string
  try {
    path = new URL(story.url).pathname
  } catch {
    return false
  }
  if (outlet.sportInUrl) return /\/(mlb|baseball)\//.test(path)
  if (hasBaseball(`${story.title} ${path.replace(/[-/]+/g, " ")}`)) return true
  return hasBaseball(story.text) && !OTHER_SPORT.test(`${story.title} ${story.text}`)
}

/** Ask for a web-sized copy, since some originals run several megabytes. */
export function storyImage(raw: string): string | undefined {
  try {
    const url = new URL(raw.replace(/&amp;/g, "&"))
    if (url.protocol !== "https:") return undefined
    if (url.hostname === "nypost.com") {
      // Their feed escapes the slashes and the "?" of its own image links.
      const path = decodeURIComponent(url.pathname).split("?")[0]
      return `https://nypost.com${path}?w=770`
    }
    if (url.hostname === "static01.nyt.com" || url.hostname === "sportshub.cbsistatic.com") {
      url.search = "?width=770&quality=70&auto=webp"
    }
    return url.toString()
  } catch {
    return undefined
  }
}

function fromRss(outlet: Outlet, xml: string): FeedItem[] {
  return blocks(xml, "item").map((block) => {
    const url = tag(block, "link")
    return {
      id: `news-${url}`,
      kind: "news",
      title: tag(block, "title"),
      text: clip(tag(block, "description"), 220),
      url,
      stamp: Date.parse(tag(block, "pubDate")),
      source: outlet.name,
      author: tag(block, "dc:creator"),
      image: storyImage(attr(block, "media:content", "url") || attr(block, "enclosure", "url")),
    }
  })
}

type EspnArticle = {
  type?: string
  headline?: string
  description?: string
  published?: string
  byline?: string
  images?: { url?: string }[]
  links?: { web?: { href?: string } }
}

function fromEspn(outlet: Outlet, body: string): FeedItem[] {
  const data = JSON.parse(body) as { articles?: EspnArticle[] }
  return (data.articles ?? [])
    .filter((article) => article.type !== "Media")
    .map((article) => {
      const url = article.links?.web?.href ?? ""
      return {
        id: `news-${url}`,
        kind: "news",
        title: decode(article.headline ?? ""),
        text: clip(decode(article.description ?? ""), 220),
        url,
        stamp: Date.parse(article.published ?? ""),
        source: outlet.name,
        author: decode(article.byline ?? ""),
        image: storyImage(article.images?.[0]?.url ?? ""),
      }
    })
}

export function storiesFromOutlet(outlet: Outlet, body: string, now = Date.now()): FeedItem[] {
  const seen = new Set<string>()
  return (outlet.format === "espn" ? fromEspn(outlet, body) : fromRss(outlet, body))
    .filter((item) => {
      if (!item.title || !item.url.startsWith("https://") || seen.has(item.url)) return false
      if (!Number.isFinite(item.stamp) || item.stamp > now + 3_600_000 || now - item.stamp > DAYS * 86_400_000) return false
      if (!isBaseballStory(outlet, item)) return false
      seen.add(item.url)
      return true
    })
    .sort((a, b) => b.stamp - a.stamp)
    .slice(0, PER_OUTLET)
}
