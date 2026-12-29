import { clip, type FeedItem } from "./feed"
import { storyPath } from "./league"
import { storySlug } from "./story"

export const SITE = "https://jacobtalksbaseball.com"

function escape(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

/** Width and height from a JPEG's frame header. */
export function jpegSize(bytes: Uint8Array): { width: number; height: number } | null {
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

/**
 * The site's page with an article's own link preview. Social sites read these tags without
 * running the app, so each article needs a page where they are already filled in.
 */
export function articlePage(html: string, item: FeedItem, size: { width: number; height: number } | null): string {
  const url = `${SITE}${storyPath("mlb", storySlug(item))}`
  const image = `${SITE}${item.image}`
  const summary = clip(item.text, 200)
  const tags: [string, string][] = [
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
  ]
  let page = swap(html, /<title>[^<]*<\/title>/, `<title>${escape(`${item.title} | Jacob Talks Baseball`)}</title>`)
  page = swap(page, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${escape(url)}" />`)
  for (const [name, content] of tags) {
    const attribute = name.startsWith("og:") ? "property" : "name"
    page = swap(page, new RegExp(`<meta\\s+${attribute}="${name}"[^>]*>`), content ? `<meta ${attribute}="${name}" content="${escape(content)}" />` : "")
  }
  return page
}

/** Fails the build when a tag goes missing, rather than quietly sharing the wrong preview. */
function swap(html: string, pattern: RegExp, next: string): string {
  if (!pattern.test(html)) throw new Error(`index.html has no tag matching ${pattern}`)
  return html.replace(pattern, () => next)
}
