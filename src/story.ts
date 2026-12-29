import type { FeedItem } from "./feed"
import { clubsIn } from "./teams"

function hash(value: string): string {
  let total = 5381
  for (let index = 0; index < value.length; index += 1) total = ((total * 33) ^ value.charCodeAt(index)) >>> 0
  return total.toString(36)
}

/** A readable address for a story: words from the headline, then a code that finds it again. */
export function storySlug(item: FeedItem): string {
  const words = item.title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’‘]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 60)
    .replace(/^-+|-+$/g, "")
  const code = hash(item.id)
  return words ? `${words}-${code}` : code
}

export function findStory(items: FeedItem[], slug: string): FeedItem | undefined {
  const code = slug.split("-").pop()
  return items.find((item) => (item.kind === "news" || item.kind === "article") && hash(item.id) === code)
}

/** Stories and videos about the same clubs, or the newest ones when there are none. */
export function relatedTo(story: FeedItem, items: FeedItem[], limit = 6): { heading: string; items: FeedItem[] } {
  const others = items.filter((item) => item.id !== story.id && item.kind !== "short")
  const clubs = clubsIn(story.title)
  const ids = new Set(clubs.map((club) => club.id))
  const same = others.filter((item) => clubsIn(item.title).some((club) => ids.has(club.id)))
  if (same.length) {
    return { heading: clubs.length === 1 ? `More on the ${clubs[0].nick}` : "Related", items: same.slice(0, limit) }
  }
  return { heading: "More from the feed", items: others.slice(0, limit) }
}
