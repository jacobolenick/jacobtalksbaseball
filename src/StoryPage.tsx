import { useEffect, useRef, useState } from "react"
import { allowedArticleUrl, loadBrief } from "./brief"
import type { Span } from "./article"
import { feedWhen, type FeedItem } from "./feed"
import { relatedTo, storySlug } from "./story"

// An article link can open with its own title already set, so leaving it goes back to this one.
const SITE_TITLE = "Jacob Talks Baseball | MLB News, Scores, Moves, and more"

function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" className="story-back" onClick={onBack}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path d="M9 2 L4 7 L9 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Back to Feed
    </button>
  )
}

function Spans({ spans }: { spans: Span[] }) {
  return spans.map((span, index) =>
    span.href ? (
      <a key={index} href={span.href} target="_blank" rel="noopener noreferrer">{span.text}</a>
    ) : span.style === "em" ? (
      <em key={index}>{span.text}</em>
    ) : span.style === "strong" ? (
      <strong key={index}>{span.text}</strong>
    ) : (
      span.text
    ),
  )
}

export function StoryMissing({ onBack }: { onBack: () => void }) {
  return (
    <>
      <BackButton onBack={onBack} />
      <p className="empty">This story is no longer in the feed.</p>
    </>
  )
}

export function StoryPage({
  item,
  items,
  storyPath,
  onBack,
  onStory,
  onVideo,
}: {
  item: FeedItem
  items: FeedItem[]
  storyPath: (slug: string) => string
  onBack: () => void
  onStory: (slug: string) => void
  onVideo: (item: FeedItem) => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [summary, setSummary] = useState(item.text)
  const [noImage, setNoImage] = useState(false)
  const related = relatedTo(item, items)
  const byline = [item.author && item.author !== item.source ? item.author : "", feedWhen(item.stamp)].filter(Boolean).join(" · ")

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    document.title = `${item.title} | Jacob Talks Baseball`
    return () => {
      document.title = SITE_TITLE
    }
  }, [item])

  useEffect(() => {
    // MLB.com leaves the summary out of its feed, so ask for it here.
    if (item.text || !allowedArticleUrl(item.url)) return
    const controller = new AbortController()
    loadBrief(item.url, controller.signal)
      .then((brief) => {
        if (brief?.summary && !controller.signal.aborted) setSummary(/[.!?"')]$/.test(brief.summary) ? brief.summary : `${brief.summary}...`)
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [item])

  return (
    <>
      <BackButton onBack={onBack} />
      <article className="article">
        <p className="kicker">{item.source}</p>
        <h1 ref={heading} tabIndex={-1}>{item.title}</h1>
        {byline ? <p className="article-meta">{byline}</p> : null}
        {item.image && !noImage ? <img src={item.image} alt="" onError={() => setNoImage(true)} /> : null}
        {item.body ? (
          item.body.map((block, index) =>
            block.type === "heading" ? (
              <h2 key={index}><Spans spans={block.spans} /></h2>
            ) : (
              <p key={index} className="article-text"><Spans spans={block.spans} /></p>
            ),
          )
        ) : (
          <>
            {summary ? <p className="article-text">{summary}</p> : null}
            <a className="story-link" href={item.url} target="_blank" rel="noopener noreferrer">
              Full story on {item.source}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </>
        )}
      </article>
      {related.items.length ? (
        <section className="group">
          <h2>{related.heading}</h2>
          <div className="card">
            {related.items.map((other) => {
              const body = (
                <>
                  {other.image ? <img src={other.image} alt="" loading="lazy" /> : null}
                  <span>
                    <strong>{other.title}</strong>
                    <small>{[other.kind === "video" ? "Video" : "", other.source, feedWhen(other.stamp)].filter(Boolean).join(" · ")}</small>
                  </span>
                </>
              )
              if (other.videoId) {
                return (
                  <button key={other.id} type="button" className="related" onClick={() => onVideo(other)}>
                    {body}
                  </button>
                )
              }
              const slug = storySlug(other)
              return (
                <a
                  key={other.id}
                  className="related"
                  href={storyPath(slug)}
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
                    event.preventDefault()
                    onStory(slug)
                  }}
                >
                  {body}
                </a>
              )
            })}
          </div>
        </section>
      ) : null}
    </>
  )
}
