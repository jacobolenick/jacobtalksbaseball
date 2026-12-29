import type { FeedItem } from "./feed"

export type Span = { text: string; style?: "em" | "strong"; href?: string }
export type Block = { type: "heading" | "text"; spans: Span[] }

/** Splits a line into plain, *italic*, **bold**, and [linked](https://...) text. */
export function spansFrom(line: string): Span[] {
  const spans: Span[] = []
  let last = 0
  for (const match of line.matchAll(/\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g)) {
    if (match.index > last) spans.push({ text: line.slice(last, match.index) })
    if (match[1]) spans.push({ text: match[1], style: "strong" })
    else if (match[2]) spans.push({ text: match[2], style: "em" })
    else spans.push({ text: match[3] ?? "", href: match[4] })
    last = match.index + match[0].length
  }
  if (last < line.length) spans.push({ text: line.slice(last) })
  return spans
}

/**
 * Reads one of Jacob's articles: a `date` between two --- lines, a # headline, then paragraphs
 * and ## headings. `name` is the file name, which keeps the article's address the same
 * if the headline changes.
 */
export function articleFrom(name: string, source: string, image?: string): FeedItem {
  const [, front = "", rest = ""] = source.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) ?? []
  const stamp = Date.parse(front.match(/^date:\s*(.+)$/m)?.[1] ?? "")
  const parts = rest.split(/\n\s*\n/).map((part) => part.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean)
  const title = parts.find((part) => part.startsWith("# "))?.slice(2).trim()
  if (!title || Number.isNaN(stamp)) throw new Error(`Article ${name} needs a date and a # headline.`)
  const body = parts
    .filter((part) => !part.startsWith("# "))
    .map((part): Block => (part.startsWith("## ") ? { type: "heading", spans: spansFrom(part.slice(3).trim()) } : { type: "text", spans: spansFrom(part) }))
  return {
    id: `article-${name}`,
    kind: "article",
    title,
    text: body.find((block) => block.type === "text")?.spans.map((span) => span.text).join("") ?? "",
    url: "",
    stamp,
    source: "Jacob Talks Baseball",
    author: "Jacob Olenick",
    image,
    body,
  }
}
