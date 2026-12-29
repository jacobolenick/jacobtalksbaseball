import { attr, blocks, clip, decode, tag } from "./feed"

export const PODCAST_PLAYLIST = "PLWOrY6US8gnI"
export const PODCAST_RSS = "https://media.rss.com/jacob-talks-baseball-podcast/feed.xml"

export type PodcastVideo = { id: string; title: string; published: string; views: number | null; length: string | null }

export type PodcastAudio = {
  id: string
  title: string
  text: string
  url: string
  audio: string
  published: string
  length: string | null
}

/** Either list is null when its source could not be reached. */
export type Podcast = { videos: PodcastVideo[] | null; audio: PodcastAudio[] | null }

/** Podcast feeds give a length in seconds or already written as a clock. */
export function episodeLength(value: string): string | null {
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(value)) return value
  const total = /^\d+$/.test(value) ? Number(value) : 0
  if (!total) return null
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = String(total % 60).padStart(2, "0")
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`
}

/** The show notes open with a summary, then turn into social links. Keep the summary. */
function summary(block: string): string {
  const notes = blocks(block, "description")[0] ?? ""
  const first = blocks(notes, "p").map(decode).find(Boolean)
  return clip(first ?? decode(notes), 240)
}

export function episodesFromRss(xml: string): PodcastAudio[] {
  return blocks(xml, "item")
    .flatMap((block) => {
      const title = tag(block, "title")
      const audio = attr(block, "enclosure", "url").replace(/&amp;/g, "&")
      const published = new Date(tag(block, "pubDate"))
      if (!title || !audio.startsWith("https://") || Number.isNaN(published.getTime())) return []
      return [
        {
          id: tag(block, "guid") || audio,
          title,
          text: summary(block),
          url: tag(block, "link"),
          audio,
          published: published.toISOString(),
          length: episodeLength(tag(block, "itunes:duration")),
        },
      ]
    })
    .sort((a, b) => b.published.localeCompare(a.published))
}

export async function loadPodcast(signal: AbortSignal): Promise<Podcast> {
  const response = await fetch("/api/feed/podcast", { signal })
  if (!response.ok) throw new Error("Episodes didn’t load.")
  return (await response.json()) as Podcast
}
