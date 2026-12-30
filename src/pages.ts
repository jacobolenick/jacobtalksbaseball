import { FOREIGN_LEAGUES, isForeignLeague, placePath, teamsLede, type LeagueId } from "./league"
import type { PageTab } from "./paths"

export const SITE = "https://jacobtalksbaseball.com"

/** How a page introduces itself in search results, browser tabs, and shared links. */
export type PageInfo = { path: string; name: string; title: string; description: string; heading: string }

const MLB: Record<PageTab, Omit<PageInfo, "path">> = {
  feed: {
    name: "Feed",
    title: "Jacob Talks Baseball | MLB News, Scores, Moves, and more",
    description:
      "Baseball news, scores, trades, signings, and free agency for all 30 MLB teams, plus original articles, videos, and a podcast from Jacob Olenick.",
    heading: "Feed",
  },
  moves: {
    name: "Moves",
    title: "MLB Trades, Signings, and Free Agency | Jacob Talks Baseball",
    description:
      "Track the latest MLB trades, signings, contracts, option decisions, and free agency moves from the last five weeks. Filter by team or type of move.",
    heading: "Moves",
  },
  scores: {
    name: "Scores",
    title: "MLB Scores and Results, 2026 Season | Jacob Talks Baseball",
    description:
      "Every MLB final from the 2026 season, from Opening Day through the World Series, with line scores, starting lineups, pitching lines, and video highlights.",
    heading: "Scores",
  },
  teams: {
    name: "Teams",
    title: "MLB Teams: Rosters, Coaches, and Payroll | Jacob Talks Baseball",
    description: "Active rosters, coaching staffs, front offices, and payroll for all 30 MLB teams, by division.",
    heading: "Teams",
  },
  podcast: {
    name: "Podcast",
    title: "Jacob Talks Baseball Podcast | Watch and Listen",
    description:
      "Watch or listen to the Jacob Talks Baseball Podcast, a casual show with host Jacob Olenick about MLB games, trades, news, fandom, and baseball cards.",
    heading: "Podcast",
  },
  profile: {
    name: "About Jacob",
    title: "About Jacob Olenick | Jacob Talks Baseball",
    description:
      "Jacob Olenick is a baseball creator and the host of Jacob Talks Baseball. See his latest videos, favorite team and players, and the ballparks he has visited.",
    heading: "Jacob Olenick",
  },
}

const NAMES = {
  aaa: { short: "Triple-A", long: "Triple-A, the top level of Minor League Baseball (MiLB)" },
  npb: { short: "NPB", long: "Japan's Nippon Professional Baseball (NPB)" },
  lmb: { short: "Mexican League", long: "the Mexican League (Liga Mexicana de Béisbol)" },
  lidom: { short: "LIDOM", long: "LIDOM, the Dominican Republic's winter league" },
}

export function pageInfo(league: LeagueId, tab: PageTab): PageInfo {
  // The home page opens on the MLB feed, so they are one page as far as search engines go.
  if (!isForeignLeague(league)) return { path: tab === "feed" ? "/" : placePath("mlb", tab), ...MLB[tab] }
  const { short, long } = NAMES[league]
  const path = placePath(league, tab)
  if (tab === "feed") {
    return { path, name: `${short} feed`, title: `${short} News and Video | Jacob Talks Baseball`, description: `The latest baseball news and video from ${long}.`, heading: "Feed" }
  }
  if (tab === "teams") {
    return { path, name: `${short} teams`, title: `${short} Teams and Rosters | Jacob Talks Baseball`, description: `Teams and rosters from ${long}. ${teamsLede(league)}`, heading: "Teams" }
  }
  return { path, name: `${short} scores`, title: `${short} Scores and Results | Jacob Talks Baseball`, description: `Final scores and results from ${long}.`, heading: "Scores" }
}

const MLB_TABS: PageTab[] = ["feed", "moves", "scores", "teams", "podcast", "profile"]
const WORLD_TABS: PageTab[] = ["scores", "teams", "feed"]

export const PAGES: { league: LeagueId; tab: PageTab; info: PageInfo }[] = [
  ...MLB_TABS.map((tab) => ({ league: "mlb" as LeagueId, tab, info: pageInfo("mlb", tab) })),
  ...FOREIGN_LEAGUES.flatMap((league) => WORLD_TABS.map((tab) => ({ league, tab, info: pageInfo(league, tab) }))),
]

export const SOCIAL = [
  "https://www.youtube.com/@jacobtalks-baseball",
  "https://www.instagram.com/jacobtalksbaseball/",
  "https://www.tiktok.com/@jacobtalksbaseball",
  "https://www.facebook.com/profile.php?id=61595596657892",
]

