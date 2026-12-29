import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { clockET, dateLabel, shortDate, todayISO } from "./dates"
import { isOption } from "./classify"
import { headshot, teamLogo } from "./teams"
import logo from "./assets/logo.svg"
import { ChampionToast } from "./ChampionToast"
import { FeedView } from "./FeedView"
import { LeagueMenu } from "./LeagueMenu"
import { placePath, readPlace, storyPath, type LeagueId } from "./league"
import { ProfileButton, ProfilePage } from "./Creator"
import { PodcastView } from "./PodcastView"
import { ScoresView } from "./ScoresView"
import { TeamsView } from "./TeamsView"
import { WorldScores } from "./WorldScores"
import { WorldTeams } from "./WorldTeams"
import { pageInfo } from "./pages"
import type { PageTab } from "./paths"
import { Sheet, type SheetRequest } from "./Sheet"
import { TeamFilter } from "./TeamFilter"
import type { FilterId, Move } from "./types"
import { hydratePlayers, loadWire } from "./wire"

const FILTERS: { id: FilterId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "trade", label: "Trades" },
  { id: "signing", label: "Signings" },
  { id: "options", label: "Options" },
  { id: "free-agency", label: "Free agency" },
]

function matches(move: Move, filter: FilterId, showMinors: boolean, teamId: number | null): boolean {
  if (move.minor && !showMinors) return false
  if (teamId && !move.teamIds.includes(teamId)) return false
  if (filter === "all") return true
  if (filter === "trade") return move.kind === "trade"
  if (filter === "signing") return move.kind === "signing" || move.kind === "contract"
  if (filter === "options") return isOption(move.kind)
  return move.kind === "free-agency"
}

function forTicker(moves: Move[], filter: FilterId): Move[] {
  if (filter === "signing") return moves.slice(0, 40)
  const minors = moves.filter((move) => move.minor).slice(0, 12)
  const rest = moves.filter((move) => !move.minor)
  return [...rest, ...minors].sort((a, b) => {
    const indexA = moves.indexOf(a)
    const indexB = moves.indexOf(b)
    return indexA - indexB
  })
}

function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean)
  if (!parts.length) return "MLB"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase()
}

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError"
}

function Mark({ id, abbr }: { id?: number; abbr?: string }) {
  const [failed, setFailed] = useState(false)
  const src = !failed && id ? teamLogo(id) : undefined
  if (!src) return <span className="mark fallback">{abbr ?? "MLB"}</span>
  return <img className="mark" src={src} alt="" width={22} height={22} draggable={false} onError={() => setFailed(true)} />
}

function Face({ id, name }: { id?: number; name: string }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [id])
  return (
    <span className="face" aria-hidden="true">
      {id && !failed ? (
        <img src={headshot(id)} alt="" width={44} height={44} draggable={false} onError={() => setFailed(true)} />
      ) : (
        <span className="initials">{initials(name)}</span>
      )}
    </span>
  )
}

function Pills({ items, onOpen }: { items: Move[]; onOpen: (id: string) => void }) {
  let previous = ""
  return (
    <>
      {items.map((move) => {
        const showDate = move.date !== previous
        previous = move.date
        return (
          <button
            key={move.id}
            type="button"
            className="tick"
            aria-label={`${move.playerName}, ${move.chip}, ${shortDate(move.date)}`}
            onClick={() => onOpen(move.id)}
          >
            {showDate ? <span className="tick-date">{shortDate(move.date)}</span> : null}
            <Mark id={move.teamId} abbr={move.teamAbbr} />
            <span className="tick-name">{move.playerName}</span>
            <span className="chip">{move.chip}</span>
          </button>
        )
      })}
    </>
  )
}

function Ticker({
  items,
  loading,
  onOpen,
  onHome,
}: {
  items: Move[] | null
  loading: boolean
  onOpen: (id: string) => void
  onHome: () => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const pause = useRef({ hover: false, hold: false, wheel: false })
  const [loop, setLoop] = useState(false)
  const signature = items?.map((item) => item.id).join("|") ?? ""

  useLayoutEffect(() => {
    const frame = scroller.current
    const first = track.current
    if (!frame || !first) return
    setLoop(first.scrollWidth > frame.clientWidth + 24)
  }, [signature])

  useEffect(() => {
    const frame = scroller.current
    if (!frame) return
    frame.scrollLeft = 0
  }, [signature])

  useEffect(() => {
    const frame = scroller.current
    if (!frame || !loop) return
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    let raf = 0
    let last = performance.now()
    let wheelTimer = 0
    const step = (now: number) => {
      const delta = now - last
      last = now
      const state = pause.current
      const paused = state.hover || state.hold || state.wheel || media.matches || document.hidden
      if (!paused) {
        frame.scrollLeft += delta * 0.032
        const half = frame.scrollWidth / 2
        if (half > 0 && frame.scrollLeft >= half) frame.scrollLeft -= half
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
        frame.scrollLeft += event.deltaY
        event.preventDefault()
      }
      pause.current.wheel = true
      window.clearTimeout(wheelTimer)
      wheelTimer = window.setTimeout(() => {
        pause.current.wheel = false
      }, 1400)
    }
    frame.addEventListener("wheel", onWheel, { passive: false })
    return () => {
      cancelAnimationFrame(raf)
      frame.removeEventListener("wheel", onWheel)
      window.clearTimeout(wheelTimer)
    }
  }, [loop, signature])

  return (
    <div className="ticker">
      <button type="button" className="brand" onClick={onHome}>
        <img src={logo} alt="Jacob Talks Baseball" />
      </button>
      <div
        className="ticker-scroller"
        ref={scroller}
        aria-label="Recent MLB moves"
        onMouseEnter={() => {
          pause.current.hover = true
        }}
        onMouseLeave={() => {
          pause.current.hover = false
        }}
        onFocusCapture={() => {
          pause.current.hold = true
        }}
        onBlurCapture={() => {
          pause.current.hold = false
        }}
        onPointerDown={() => {
          pause.current.hold = true
        }}
        onPointerUp={() => {
          pause.current.hold = false
        }}
      >
        {loading || !items ? (
          <div className="skeleton-row" aria-hidden="true">
            <span className="skel" />
            <span className="skel" />
            <span className="skel" />
          </div>
        ) : items.length === 0 ? (
          <p className="ticker-note">No moves in this view.</p>
        ) : (
          <>
            <div className="track" ref={track}>
              <Pills items={items} onOpen={onOpen} />
            </div>
            {loop ? (
              <div className="track" aria-hidden="true" inert>
                <Pills items={items} onOpen={onOpen} />
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}

function MoveRow({
  move,
  open,
  pulse,
  onToggle,
  onReport,
  onPlayer,
}: {
  move: Move
  open: boolean
  pulse: boolean
  onToggle: () => void
  onReport: () => void
  onPlayer: () => void
}) {
  return (
    <article id={`move-${move.id}`} className={pulse ? "move pulse" : open ? "move open" : "move"}>
      <button type="button" className="row" aria-expanded={open} onClick={onToggle}>
        <Face id={move.playerId} name={move.playerName} />
        <span>
          <p className="name">{move.playerName}</p>
          <p className="detail">{move.detail}</p>
        </span>
        <span className="chip">{move.chip}</span>
      </button>
      {open ? (
        <div className="more">
          <p>{move.blurb}</p>
          <div className="links">
            {move.url ? (
              <button type="button" className="text-link" onClick={onReport}>
                Read the report
              </button>
            ) : null}
            {move.playerId ? (
              <button type="button" className="text-link" onClick={onPlayer}>
                Player page
              </button>
            ) : null}
          </div>
          <p className="origin">{move.source}</p>
        </div>
      ) : null}
    </article>
  )
}

export default function App() {
  const [moves, setMoves] = useState<Move[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [updated, setUpdated] = useState<Date | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [filter, setFilter] = useState<FilterId>("all")
  const [teamId, setTeamId] = useState<number | null>(null)
  const [showMinors, setShowMinors] = useState(true)
  const [openId, setOpenId] = useState<string | null>(null)
  const [pulseId, setPulseId] = useState<string | null>(null)
  const [sheet, setSheet] = useState<SheetRequest | null>(null)
  const [place, setPlace] = useState(() => readPlace(window.location.pathname))
  const { league, tab, story } = place
  const shownPage = useRef(`${league}/${tab}`)

  // Every page opens at its top. A smooth scroll would be cut off when the content swaps.
  // The feed looks after its own scrolling when a story opens or closes.
  useLayoutEffect(() => {
    const page = `${league}/${tab}`
    if (shownPage.current === page) return
    shownPage.current = page
    window.scrollTo({ top: 0, behavior: "instant" })
  }, [league, tab])

  // An open story sets the title to its own headline.
  useEffect(() => {
    if (!story) document.title = pageInfo(league, tab).title
  }, [league, tab, story])
  const [champions, setChampions] = useState(0)
  const movesRef = useRef<Move[] | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const today = todayISO()

  const load = useCallback(async () => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setRefreshing(movesRef.current !== null)
    try {
      const result = await loadWire(controller.signal)
      if (controller.signal.aborted) return
      movesRef.current = result.moves
      setMoves(result.moves)
      setError(null)
      setUpdated(new Date())
      setNotice(
        result.storiesFailed
          ? "Option reports didn’t load. Showing the official transaction log."
          : result.transactionFailed
            ? "The transaction log didn’t load. Showing reported moves."
            : null,
      )
      const hydrated = await hydratePlayers(result.moves, controller.signal)
      if (controller.signal.aborted) return
      movesRef.current = hydrated
      setMoves(hydrated)
    } catch (caught) {
      if (isAbort(caught) || controller.signal.aborted) return
      if (movesRef.current?.length) setNotice("Couldn’t refresh just now.")
      else setError("The wire didn’t load.")
    } finally {
      if (!controller.signal.aborted) setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    const kickoff = window.setTimeout(() => {
      void load()
    }, 0)
    const timer = window.setInterval(() => void load(), 180_000)
    return () => {
      window.clearTimeout(kickoff)
      window.clearInterval(timer)
      abortRef.current?.abort()
    }
  }, [load])

  useEffect(() => {
    if (!pulseId) return
    const timer = window.setTimeout(() => setPulseId(null), 1600)
    return () => window.clearTimeout(timer)
  }, [pulseId])

  const visible = (moves ?? []).filter((move) => matches(move, filter, showMinors, teamId))
  const tickerItems = moves ? forTicker(visible, filter) : null
  const groups: { date: string; label: string; moves: Move[] }[] = []
  for (const move of visible) {
    const last = groups[groups.length - 1]
    if (!last || last.date !== move.date) groups.push({ date: move.date, label: dateLabel(move.date, today), moves: [move] })
    else last.moves.push(move)
  }

  useEffect(() => {
    const current = readPlace(window.location.pathname)
    const path = current.story ? storyPath(current.league, current.story) : placePath(current.league, current.tab)
    if (window.location.pathname !== path) history.replaceState({ league: current.league, tab: current.tab }, "", path)
    if (current.league === "mlb" && current.tab === "scores") setChampions((value) => value + 1)
    const onPop = () => {
      const page = readPlace(window.location.pathname)
      setPlace(page)
      if (page.league === "mlb" && page.tab === "scores") setChampions((value) => value + 1)
    }
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [])

  function visit(next: PageTab, nextLeague: LeagueId = league) {
    const target: LeagueId = next === "profile" || next === "podcast" ? "mlb" : nextLeague
    const path = placePath(target, next)
    if (window.location.pathname !== path) history.pushState({ league: target, tab: next }, "", path)
    setPlace({ league: target, tab: next })
    if (target === "mlb" && next === "scores") setChampions((value) => value + 1)
  }

  function openPage(next: PageTab) {
    if (next === tab && !story) window.scrollTo({ top: 0, behavior: scrollBehavior() })
    visit(next)
  }

  function openStory(slug: string) {
    // Count the stories opened in a row, so Back to Feed can skip past them.
    const depth = story ? Number(history.state?.depth ?? 0) : 0
    const next = story && !depth ? 0 : depth + 1
    history.pushState({ league, tab: "feed", depth: next }, "", storyPath(league, slug))
    setPlace({ league, tab: "feed", story: slug })
  }

  function closeStory() {
    const depth = Number(history.state?.depth ?? 0)
    if (depth > 0) history.go(-depth)
    else visit("feed")
  }

  function selectTab(next: PageTab, event: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; button: number; preventDefault: () => void }) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    openPage(next)
  }

  function selectLeague(next: LeagueId) {
    if (next === league) return
    const keep = tab === "feed" || tab === "scores" || tab === "teams"
    if (next === "mlb") visit(keep ? tab : "moves", "mlb")
    else visit(keep ? tab : "scores", next)
  }

  function home() {
    if (league === "mlb") setFilter("all")
    window.scrollTo({ top: 0, behavior: scrollBehavior() })
  }

  const closeSheet = useCallback(() => setSheet(null), [])

  function openMove(id: string) {
    visit("moves", "mlb")
    setOpenId(id)
    setPulseId(id)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document.getElementById(`move-${id}`)?.scrollIntoView({ behavior: scrollBehavior(), block: "center" })
      })
    })
  }

  return (
    <>
      <a className="skip" href={tab === "moves" ? "#wire" : `#${tab}`}>
        Skip to {tab}
      </a>
      <header className="topbar">
        <Ticker items={tickerItems} loading={moves === null && !error} onOpen={openMove} onHome={home} />
        <div className="navbar">
          <nav className="tabs" aria-label="Sections">
          <a href={placePath(league, "feed")} aria-current={tab === "feed" ? "page" : undefined} onClick={(event) => selectTab("feed", event)}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <rect x="2" y="3" width="12" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <path d="M7 6.5 L11 8 L7 9.5 Z" fill="currentColor" />
            </svg>
            Feed
          </a>
          {league === "mlb" ? (
          <a href="/mlbmoves" aria-current={tab === "moves" ? "page" : undefined} onClick={(event) => selectTab("moves", event)}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2 4.5h12M2 8h12M2 11.5h8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            Moves
          </a>
          ) : null}
          <a href={placePath(league, "scores")} aria-current={tab === "scores" ? "page" : undefined} onClick={(event) => selectTab("scores", event)}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <rect x="2" y="3" width="12" height="10" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <path d="M8 3v10M2 8h12" fill="none" stroke="currentColor" strokeWidth="1.6" />
            </svg>
            Scores
          </a>
          <a href={placePath(league, "teams")} aria-current={tab === "teams" ? "page" : undefined} onClick={(event) => selectTab("teams", event)}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <circle cx="5.5" cy="5" r="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <circle cx="11" cy="5.5" r="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <path d="M1.8 13.2c.3-2 1.8-3.2 3.7-3.2s3.4 1.2 3.7 3.2M10 10.2c1.3.2 2.3 1.1 2.7 3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            Teams
          </a>
          <a href="/podcast" aria-current={tab === "podcast" ? "page" : undefined} onClick={(event) => selectTab("podcast", event)}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <rect x="5.5" y="1.5" width="5" height="8" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <path d="M3 7.5a5 5 0 0 0 10 0M8 12.5v2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            Podcast
          </a>
          </nav>
          <LeagueMenu league={league} onChange={selectLeague} />
          <ProfileButton
            pressed={tab === "profile"}
            onOpen={() => openPage("profile")}
          />
        </div>
      </header>
      <main id={tab === "moves" ? undefined : tab}>
        {tab === "feed" ? (
          <FeedView key={league} league={league} story={story} onStory={openStory} onBack={closeStory} />
        ) : league !== "mlb" && tab === "scores" ? (
          <WorldScores key={league} league={league} />
        ) : league !== "mlb" && tab === "teams" ? (
          <WorldTeams key={league} league={league} />
        ) : tab === "scores" ? (
          <ScoresView />
        ) : tab === "teams" ? (
          <TeamsView />
        ) : tab === "podcast" ? (
          <PodcastView />
        ) : tab === "profile" ? (
          <ProfilePage />
        ) : (
          <>
        <div className="head">
          <h1>Moves</h1>
          {updated ? (
            <button type="button" className="updated" onClick={() => void load()}>
              {refreshing ? "Updating…" : `Updated ${clockET(updated)}`}
            </button>
          ) : null}
        </div>
        <p className="lede">Trades, contracts, signings, and option decisions.</p>
        {notice ? <p className="notice" role="status">{notice}</p> : null}
        <div className="controls">
          <div className="segments" role="group" aria-label="Filter moves">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="segment"
                aria-pressed={filter === item.id}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <TeamFilter teamId={teamId} onChange={setTeamId} />
          <button
            type="button"
            className="minor-toggle"
            role="switch"
            aria-checked={showMinors}
            onClick={() => setShowMinors((value) => !value)}
          >
            <span className={showMinors ? "switch on" : "switch"} aria-hidden="true">
              <i />
            </span>
            Minor league deals
          </button>
        </div>

        <div id="wire">
          {error && !moves ? (
            <div className="error">
              <p>{error}</p>
              <button type="button" className="retry" onClick={() => void load()}>
                Try again
              </button>
            </div>
          ) : moves === null ? (
            <div className="list-skel" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
          ) : groups.length === 0 ? (
            <p className="empty">Nothing in this view from the last five weeks.</p>
          ) : (
            groups.map((group) => (
              <section className="group" key={group.date}>
                <h2>
                  {group.label}
                  <span>{group.moves.length}</span>
                </h2>
                <div className="card">
                  {group.moves.map((move) => (
                    <MoveRow
                      key={move.id}
                      move={move}
                      open={openId === move.id}
                      pulse={pulseId === move.id}
                      onToggle={() => setOpenId((current) => (current === move.id ? null : move.id))}
                      onReport={() => setSheet({ kind: "report", move })}
                      onPlayer={() => setSheet({ kind: "player", move })}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
        <footer>Jacob Talks MLB. Transaction log from MLB. Option decisions as reported by MLB Trade Rumors and MLB.com.</footer>
          </>
        )}
      </main>
      {league === "mlb" && champions > 0 ? <ChampionToast key={champions} onDone={() => setChampions(0)} /> : null}
      {sheet ? (
        <Sheet
          request={sheet}
          onClose={closeSheet}
          onShowPlayer={() => setSheet({ kind: "player", move: sheet.move })}
        />
      ) : null}
    </>
  )
}
