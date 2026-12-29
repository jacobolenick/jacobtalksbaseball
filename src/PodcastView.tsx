import { useCallback, useEffect, useRef, useState } from "react"
import cover from "./assets/podcast.jpg"
import { clipMeta, ClipPlayer, poster } from "./Creator"
import { postedAgo } from "./feed"
import { loadPodcast, PODCAST_PLAYLIST, PODCAST_RSS, type Podcast, type PodcastVideo } from "./podcast"

const LINKS = [
  { name: "YouTube", href: `https://www.youtube.com/playlist?list=${PODCAST_PLAYLIST}` },
  { name: "RSS.com", href: "https://rss.com/podcasts/jacob-talks-baseball-podcast" },
  { name: "RSS feed", href: PODCAST_RSS },
]

export function PodcastView() {
  const [podcast, setPodcast] = useState<Podcast | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [playing, setPlaying] = useState<PodcastVideo | null>(null)
  const audioList = useRef<HTMLDivElement>(null)
  const closePlayer = useCallback(() => setPlaying(null), [])
  const now = Date.now()

  useEffect(() => {
    const controller = new AbortController()
    setFailed(false)
    loadPodcast(controller.signal)
      .then((next) => {
        if (!controller.signal.aborted) setPodcast(next)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [attempt])

  /** Only one episode plays at a time. */
  function pauseAudio(except?: HTMLAudioElement) {
    audioList.current?.querySelectorAll("audio").forEach((player) => {
      if (player !== except) player.pause()
    })
  }

  return (
    <>
      <div className="podcast-hero">
        <img src={cover} alt="Jacob Talks Baseball Podcast cover" width={220} height={220} />
        <div>
          <h1>Podcast</h1>
          <p className="lede">A casual podcast about baseball with host Jacob. Games, trades, news, fandom, baseball cards, and more.</p>
          <div className="podcast-links">
            {LINKS.map((link) => (
              <a key={link.name} className="story-link" href={link.href} target="_blank" rel="noopener noreferrer">
                {link.name}
              </a>
            ))}
          </div>
        </div>
      </div>

      {failed ? (
        <div className="error">
          <p>Episodes didn’t load.</p>
          <button type="button" className="retry" onClick={() => setAttempt((value) => value + 1)}>
            Try again
          </button>
        </div>
      ) : podcast === null ? (
        <div className="list-skel" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      ) : (
        <>
          <section className="group">
            <h2>Watch</h2>
            {!podcast.videos ? (
              <p className="empty">YouTube episodes didn’t load.</p>
            ) : podcast.videos.length === 0 ? (
              <p className="empty">No video episodes yet.</p>
            ) : (
              <div className="episode-grid">
                {podcast.videos.map((video) => (
                  <button
                    key={video.id}
                    type="button"
                    className="clip-card"
                    onClick={() => {
                      pauseAudio()
                      setPlaying(video)
                    }}
                  >
                    <img src={poster(video.id)} alt="" />
                    <span className="clip-body">
                      <span className="clip-kicker">
                        <strong>YouTube</strong>
                        {video.length ? <span>{video.length}</span> : null}
                      </span>
                      <span className="clip-title">{video.title}</span>
                      <span className="clip-meta">{clipMeta(video, now)}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="group">
            <h2>Listen</h2>
            {!podcast.audio ? (
              <p className="empty">Audio episodes didn’t load.</p>
            ) : podcast.audio.length === 0 ? (
              <p className="empty">No audio episodes yet.</p>
            ) : (
              <div className="feed-list" ref={audioList}>
                {podcast.audio.map((episode) => (
                  <article className="episode" key={episode.id}>
                    <img src={cover} alt="" width={96} height={96} />
                    <div className="episode-copy">
                      <span className="clip-kicker">
                        <strong>Audio</strong>
                        {episode.length ? <span>{episode.length}</span> : null}
                      </span>
                      <h3 className="clip-title">{episode.title}</h3>
                      <span className="clip-meta">{postedAgo(episode.published, now)}</span>
                    </div>
                    {episode.text ? <p className="episode-text">{episode.text}</p> : null}
                    <audio
                      controls
                      preload="none"
                      src={episode.audio}
                      aria-label={episode.title}
                      onPlay={(event) => pauseAudio(event.currentTarget)}
                    />
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {playing ? <ClipPlayer clip={playing} kind="video" onClose={closePlayer} /> : null}
    </>
  )
}
