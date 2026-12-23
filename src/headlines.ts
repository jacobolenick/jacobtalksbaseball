import { chipFor, classifyAround, fold, foreignLeague, inTitle, isEditorial, isRumor, isSectionLabel, kindFromTitle, lastName, reportsMove, slugify } from "./classify"
import { clubFromLabel, clubsIn, type Club } from "./teams"
import type { Kind, Move } from "./types"

export type Report = {
  title: string
  link: string
  date: string
  stamp: number
  categories: string[]
  text: string
  source: string
}

const NAME = "[\\p{L}][\\p{L}'’.-]*"
const FULL = `${NAME}(?:\\s+${NAME}){0,2}`

function uniqueClubs(clubs: (Club | undefined)[]): Club[] {
  const seen = new Set<number>()
  const result: Club[] = []
  for (const club of clubs) {
    if (!club || seen.has(club.id)) continue
    seen.add(club.id)
    result.push(club)
  }
  return result
}

function isPlayerLabel(label: string): boolean {
  if (!label || isSectionLabel(label) || clubFromLabel(label)) return false
  const words = label.trim().split(/\s+/)
  return words.length >= 1 && words.length <= 4 && /^[\p{L}]/u.test(label)
}

function blurbFor(text: string, player: string, title: string): string {
  const clean = text.replace(/\s*\.\.\.\s*$/, "").trim()
  const sentences = clean
    .split(/(?<=\.)\s+(?=[A-ZÁÉÍÓÚÑ])/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
  const last = fold(player).split(" ").pop() ?? ""
  let start = sentences.findIndex((sentence) => fold(sentence).includes(last))
  if (start < 0) start = 0
  let chosen = sentences.slice(start, start + 2).join(" ")
  if (chosen.length < 40) chosen = title
  if (chosen.length > 460) chosen = `${chosen.slice(0, 440).replace(/\s+\S*$/, "")}...`
  return chosen
}

/** "A Acquire X From B For Y" sends X to A and Y to B; "A Trade X To B" sends X to B. */
function tradeRoute(title: string, player: string, clubs: Club[]): { from: Club; to: Club } | null {
  const titled = clubsIn(title)
  const subject = titled[0]
  const other = titled[1] ?? (clubs.length === 2 ? clubs.find((club) => club.id !== subject?.id) : undefined)
  if (!subject || !other || /\bswap/i.test(title)) return null
  const text = fold(title)
  const exchange = text.indexOf(" for ")
  const returned = exchange >= 0 && text.indexOf(lastName(player)) > exchange
  return /acquir/i.test(title) !== returned ? { from: other, to: subject } : { from: subject, to: other }
}

function present(
  kind: Kind,
  title: string,
  player: string,
  clubs: Club[],
  minor: boolean,
): { detail: string; logo?: Club } {
  const titled = clubsIn(title)
  const club = titled[0] ?? clubs[0]

  if (kind === "trade") {
    const route = tradeRoute(title, player, clubs)
    if (route) return { detail: `${route.from.nick} → ${route.to.nick}`, logo: route.to }
    return { detail: club?.nick ?? "Trade", logo: club }
  }

  if (kind === "claim") {
    const claimer = titled[0] ?? clubs[0]
    const origin = clubs.find((entry) => entry.id !== claimer?.id)
    if (claimer && origin) return { detail: `${origin.nick} → ${claimer.nick}`, logo: claimer }
    return { detail: claimer?.nick ?? "Claimed", logo: claimer }
  }

  if (kind === "signing") {
    const deal = minor ? "Minor league contract" : "Major league contract"
    return { detail: club ? `${club.nick} · ${deal}` : deal, logo: club }
  }

  if (isOptionKind(kind)) {
    const line =
      kind === "staying" ? "Opt-out declined" : kind === "option-exercised" || kind === "option-declined" ? "Club option" : "Player option"
    return { detail: club ? `${club.nick} · ${line}` : line, logo: club }
  }

  return { detail: club?.nick ?? chipFor(kind), logo: club }
}

/** The overseas league a player is signing with, as opposed to one he is leaving for an MLB club. */
function signingAbroad(report: Report): string | undefined {
  const named = foreignLeague(report.title)
  if (named && /\bwith (?:the )?(?:kbo|npb|cpbl|mexican)/i.test(report.title)) return named
  if (clubsIn(report.title).length) return undefined
  return named ?? foreignLeague(report.categories.join(", "))
}

function isOptionKind(kind: Kind): boolean {
  return (
    kind === "opt-out" ||
    kind === "staying" ||
    kind === "opt-in" ||
    kind === "option-exercised" ||
    kind === "option-declined"
  )
}

function guessName(clause: string): string | null {
  const patterns = [
    new RegExp(
      `^(${FULL})\\s+(?:has |have )?(?:opts out|opted out|will not opt|declines|declined|to remain|opting|will exercise|exercises)\\b`,
      "iu",
    ),
    new RegExp(`\\bpick(?:s|ed)? up (${NAME})['’]s\\b`, "iu"),
    new RegExp(`\\b(${FULL})\\s+becomes?\\s+(?:a )?free agent\\b`, "iu"),
    new RegExp(`\\bon (${FULL})\\s*$`, "iu"),
    new RegExp(`\\bfor (?:[\\p{L}'’.-]+\\s+){0,3}(${NAME})\\s*$`, "iu"),
  ]
  for (const pattern of patterns) {
    const match = clause.match(pattern)
    const name = match?.[1]?.replace(/[,]+$/, "").trim()
    if (name && !clubFromLabel(name)) return name
  }
  return null
}

function moveFor(
  report: Report,
  player: string,
  kind: Kind,
  clubs: Club[],
): Move {
  const abroad = kind === "signing" ? signingAbroad(report) : undefined
  const minor = kind === "signing" && !abroad && /\bminors\b|minor league/i.test(`${report.title} ${report.text.slice(0, 350)}`)
  const view: { detail: string; logo?: Club } = abroad
    ? { detail: `${abroad} contract` }
    : present(kind, report.title, player, clubs, minor)
  const sourceSlug = report.source === "MLB.com" ? "mlbcom" : "mlbtr"
  return {
    id: `report-${sourceSlug}-${report.date}-${kind}-${slugify(player)}`,
    date: report.date,
    stamp: report.stamp,
    playerName: player,
    teamId: view.logo?.id,
    teamAbbr: abroad ?? view.logo?.abbr,
    teamIds: clubs.map((club) => club.id),
    kind,
    chip: chipFor(kind, minor),
    detail: view.detail,
    blurb: blurbFor(report.text, player, report.title),
    url: report.link,
    source: report.source,
    minor,
  }
}

export function movesFromReport(report: Report): Move[] {
  if (!report.title || isEditorial(report.title) || !reportsMove(report.title, report.categories)) return []
  const clubs = uniqueClubs([
    ...report.categories.map((category) => clubFromLabel(category)),
    ...clubsIn(report.title),
  ])
  const labels = report.categories.filter(isPlayerLabel)
  // When the headline names its players, the others tagged are usually background.
  const named = labels.filter((label) => inTitle(report.title, label))
  const several = /\b(?:two|three|four|five|six|seven|eight|nine|ten|several|multiple) (?:\w+ ){0,2}(?:players|others|deals|moves)\b/i.test(report.title)
  const players = (named.length && !several ? named : labels).filter(
    (label) => !fold(report.title).includes(`in ${fold(label)} trade`),
  )
  const blob = `${report.title}. ${report.text}`

  if (players.length) {
    if (isRumor(report.title)) return []
    const moves: Move[] = []
    const seen = new Set<string>()
    for (const player of players) {
      const kind = kindFromTitle(report.title, player) ?? classifyAround(blob, player)
      if (!kind) continue
      const id = `${kind}-${fold(player)}`
      if (seen.has(id)) continue
      seen.add(id)
      moves.push(moveFor(report, player, kind, clubs))
    }
    return moves
  }

  return report.title
    .replace(/\s*\(source\)\s*$/i, "")
    .split(/\s*;\s*/)
    .flatMap((clause) => {
      if (isRumor(clause)) return []
      const player = guessName(clause)
      if (!player) return []
      // Only the headline counts here: the story below it often recalls older deals.
      const kind = kindFromTitle(clause, player) ?? classifyAround(clause, player)
      if (!kind) return []
      return [moveFor(report, player, kind, uniqueClubs([...clubs, ...clubsIn(clause)]))]
    })
}
