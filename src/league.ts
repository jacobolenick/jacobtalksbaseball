import { pathForTab, tabFromPath, type PageTab } from "./paths"

export type LeagueId = "mlb" | "aaa" | "npb" | "lmb" | "lidom"
export type ForeignLeague = Exclude<LeagueId, "mlb">

export type LeagueOption = {
  id: LeagueId
  short: string
  name: string
  detail: string
  logo: string
}

export const LEAGUES: LeagueOption[] = [
  { id: "mlb", short: "MLB", name: "MLB", detail: "Major League Baseball", logo: "https://www.mlbstatic.com/team-logos/league-on-light/1.svg" },
  { id: "aaa", short: "Triple-A", name: "Triple-A", detail: "Minor League Baseball (MiLB)", logo: "https://www.mlbstatic.com/team-logos/league-on-light/milb.svg" },
  { id: "npb", short: "NPB", name: "NPB", detail: "Japan · Central and Pacific", logo: "https://storage.googleapis.com/mlb-bdp-npb-static-images-prod/npb.png" },
  { id: "lmb", short: "LMB", name: "Mexican League", detail: "Liga Mexicana de Béisbol", logo: "https://lmb.com.mx/images/logo.png" },
  { id: "lidom", short: "LIDOM", name: "Dominican Republic", detail: "LIDOM winter league", logo: "https://lidom.com/resources/logos/512x512.png" },
]

/** Every league apart from MLB, in menu order. */
export const FOREIGN_LEAGUES: ForeignLeague[] = LEAGUES.map((league) => league.id).filter((id) => id !== "mlb")

export function isForeignLeague(value: string): value is ForeignLeague {
  return (FOREIGN_LEAGUES as string[]).includes(value)
}

export function leagueOption(id: LeagueId): LeagueOption {
  return LEAGUES.find((league) => league.id === id) ?? LEAGUES[0]
}

/** `story` is the address of an open article in the feed. */
export type Place = { league: LeagueId; tab: PageTab; story?: string }

export function placePath(league: LeagueId, tab: PageTab): string {
  if (league === "mlb") return pathForTab(tab)
  if (tab === "feed") return `/${league}/feed`
  if (tab === "teams") return `/${league}/teams`
  return `/${league}/scores`
}

export function storyPath(league: LeagueId, slug: string): string {
  return `${placePath(league, "feed")}/${slug}`
}

export function readPlace(pathname: string): Place {
  const path = pathname.replace(/\/+$/, "") || "/"
  const [first, second, third] = path.split("/").filter(Boolean)
  if (first && isForeignLeague(first)) {
    const tab: PageTab = second === "feed" || second === "newsfeed" ? "feed" : second === "teams" ? "teams" : "scores"
    return tab === "feed" && third ? { league: first, tab, story: third } : { league: first, tab }
  }
  if (first === "newsfeed" && second) return { league: "mlb", tab: "feed", story: second }
  return { league: "mlb", tab: tabFromPath(path) }
}

export function feedLede(league: LeagueId): string {
  if (league === "aaa") return "News from the 30 Triple-A clubs, and video from Minor League Baseball."
  if (league === "npb") return "News and video from NPB."
  if (league === "lmb") return "News and video from the Mexican League."
  if (league === "lidom") return "News and video from LIDOM."
  return "Articles by Jacob. News from MLB.com, ESPN, FOX Sports, CBS Sports, and more. Video and shorts from MLB, ESPN, and the clubs."
}

export function scoresLede(league: ForeignLeague, count: number): string {
  const season = league === "lidom" ? "2026–27" : "2026"
  const name = league === "aaa" ? "Triple-A" : league === "npb" ? "NPB" : league === "lmb" ? "Mexican League" : "LIDOM"
  if (!count) return `Finals from the ${season} ${name} season.`
  return `${count.toLocaleString("en-US")} finals from the ${season} ${name} season.`
}

export function teamsLede(league: ForeignLeague): string {
  if (league === "aaa") return "All 30 clubs of the International League and Pacific Coast League."
  if (league === "npb") return "Central League and Pacific League."
  if (league === "lmb") return "Norte and Sur, with the 2026 clubs."
  return "The six clubs of the Dominican winter league."
}
