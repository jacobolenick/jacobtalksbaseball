import { attr, blocks, clip, tag, type FeedItem } from "./feed"
import { gamesFromSchedule, type HighlightHit } from "./scores"
import type { WorldClub, WorldGame } from "./worldParse"

export const TRIPLE_A_SEASON = 2026

type ClubRow = [id: number, abbr: string, name: string, slug: string, division: string, parent: string, city: string, stadium: string]

/** `slug` is the club's address on milb.com. */
const ROWS: ClubRow[] = [
  [422, "BUF", "Buffalo Bisons", "buffalo", "International League East", "Toronto Blue Jays", "Buffalo", "Sahlen Field"],
  [494, "CLT", "Charlotte Knights", "charlotte-knights", "International League East", "Chicago White Sox", "Charlotte", "Truist Field"],
  [234, "DUR", "Durham Bulls", "durham", "International League East", "Tampa Bay Rays", "Durham", "Durham Bulls Athletic Park"],
  [564, "JAX", "Jacksonville Jumbo Shrimp", "jacksonville", "International League East", "Miami Marlins", "Jacksonville", "VyStar Ballpark"],
  [1410, "LHV", "Lehigh Valley IronPigs", "lehigh-valley", "International League East", "Philadelphia Phillies", "Allentown", "Coca-Cola Park"],
  [568, "NOR", "Norfolk Tides", "norfolk", "International League East", "Baltimore Orioles", "Norfolk", "Harbor Park"],
  [534, "ROC", "Rochester Red Wings", "rochester", "International League East", "Washington Nationals", "Rochester", "ESL Ballpark"],
  [531, "SWB", "Scranton/WB RailRiders", "scranton-wb", "International League East", "New York Yankees", "Moosic", "PNC Field"],
  [552, "SYR", "Syracuse Mets", "syracuse", "International League East", "New York Mets", "Syracuse", "NBT Bank Stadium"],
  [533, "WOR", "Worcester Red Sox", "worcester", "International League East", "Boston Red Sox", "Worcester", "Polar Park"],
  [445, "COL", "Columbus Clippers", "columbus", "International League West", "Cleveland Guardians", "Columbus", "Huntington Park"],
  [431, "GWN", "Gwinnett Stripers", "gwinnett", "International League West", "Atlanta Braves", "Lawrenceville", "Gwinnett Field"],
  [484, "IND", "Indianapolis Indians", "indianapolis", "International League West", "Pittsburgh Pirates", "Indianapolis", "Victory Field"],
  [451, "IOW", "Iowa Cubs", "iowa", "International League West", "Chicago Cubs", "Des Moines", "Principal Park"],
  [416, "LOU", "Louisville Bats", "louisville", "International League West", "Cincinnati Reds", "Louisville", "Louisville Slugger Field"],
  [235, "MEM", "Memphis Redbirds", "memphis", "International League West", "St. Louis Cardinals", "Memphis", "AutoZone Park"],
  [556, "NAS", "Nashville Sounds", "nashville", "International League West", "Milwaukee Brewers", "Nashville", "First Horizon Park"],
  [541, "OMA", "Omaha Storm Chasers", "omaha", "International League West", "Kansas City Royals", "Papillion", "Werner Park"],
  [1960, "STP", "St. Paul Saints", "st-paul", "International League West", "Minnesota Twins", "St. Paul", "CHS Field"],
  [512, "TOL", "Toledo Mud Hens", "toledo", "International League West", "Detroit Tigers", "Toledo", "Fifth Third Field"],
  [342, "ABQ", "Albuquerque Isotopes", "albuquerque", "Pacific Coast League East", "Colorado Rockies", "Albuquerque", "Isotopes Park"],
  [4904, "ELP", "El Paso Chihuahuas", "el-paso", "Pacific Coast League East", "San Diego Padres", "El Paso", "Southwest University Park"],
  [238, "OKC", "Oklahoma City Comets", "oklahoma-city", "Pacific Coast League East", "Los Angeles Dodgers", "Oklahoma City", "Chickasaw Bricktown Ballpark"],
  [102, "RR", "Round Rock Express", "round-rock", "Pacific Coast League East", "Texas Rangers", "Round Rock", "Dell Diamond"],
  [5434, "SUG", "Sugar Land Space Cowboys", "sugar-land", "Pacific Coast League East", "Houston Astros", "Sugar Land", "Constellation Field"],
  [400, "LV", "Las Vegas Aviators", "las-vegas", "Pacific Coast League West", "Athletics", "Las Vegas", "Las Vegas Ballpark"],
  [2310, "RNO", "Reno Aces", "reno", "Pacific Coast League West", "Arizona Diamondbacks", "Reno", "Greater Nevada Field"],
  [105, "SAC", "Sacramento River Cats", "sacramento", "Pacific Coast League West", "San Francisco Giants", "Sacramento", "Sutter Health Park"],
  [561, "SL", "Salt Lake Bees", "salt-lake", "Pacific Coast League West", "Los Angeles Angels", "South Jordan", "The Ballpark at America First Square"],
  [529, "TAC", "Tacoma Rainiers", "tacoma", "Pacific Coast League West", "Seattle Mariners", "Tacoma", "Cheney Stadium"],
]

export const TRIPLE_A_CLUBS: WorldClub[] = ROWS.map(([id, abbr, nick, slug, division, parent, city, stadium]) => ({
  id,
  abbr,
  nick,
  code: String(id),
  slug,
  division,
  parent,
  city,
  stadium,
  logo: `https://www.mlbstatic.com/team-logos/${id}.svg`,
}))

const names = new Map(TRIPLE_A_CLUBS.map((club) => [club.id, club.nick]))

/** MLB's codes for the postseason mean something else in Japan, so Triple-A gets its own. */
const ROUNDS: Record<string, string> = { W: "TL", C: "TN" }

export function gamesFromTripleA(data: unknown): WorldGame[] {
  const games = new Map<number, WorldGame>()
  // A suspended game is listed on both days. The list runs newest first, so the day it began wins.
  for (const game of gamesFromSchedule(data)) {
    const awayName = names.get(game.awayId)
    const homeName = names.get(game.homeId)
    if (!awayName || !homeName) continue
    games.set(game.id, { ...game, awayName, homeName, gameType: ROUNDS[game.gameType] ?? game.gameType })
  }
  return [...games.values()].sort((a, b) => b.date.localeCompare(a.date) || a.id - b.id)
}

/** The title is a single game. */
export function tripleAChampion(games: WorldGame[]): number | null {
  const final = games.find((game) => game.gameType === "TN" && game.awayScore !== game.homeScore)
  if (!final) return null
  return final.awayScore > final.homeScore ? final.awayId : final.homeId
}

export function longDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" })
}

/** Clubs meet many times a season, so a highlight counts only if its title gives the date. */
export function tripleAHighlight(hits: HighlightHit[], away: string, home: string, iso: string): string | null {
  const [year, month, day] = iso.split("-").map(Number)
  const dated = new RegExp(`\\b${longDate(iso)}\\b(?!,? (?!${year})\\d{4})|\\b0?${month}/0?${day}/(20)?${String(year).slice(2)}\\b`, "i")
  const authors = new Set(["Minor League Baseball", away, home])
  const hit = hits.find(({ title, author }) => {
    const lower = title.toLowerCase()
    return authors.has(author.trim()) && /highlight|condensed|recap/.test(lower) && lower.includes(away.toLowerCase()) && lower.includes(home.toLowerCase()) && dated.test(title)
  })
  return hit?.id ?? null
}

const PER_CLUB = 3
const NEWS_DAYS = 90

/** Newest stories from one club's own feed on milb.com. */
export function storiesFromClub(club: WorldClub, xml: string, now = Date.now()): FeedItem[] {
  return blocks(xml, "item")
    .map((block): FeedItem => {
      const url = tag(block, "link")
      return {
        id: `news-${url}`,
        kind: "news",
        title: tag(block, "title"),
        text: clip(tag(block, "description"), 220),
        url,
        stamp: Date.parse(tag(block, "pubDate")),
        source: club.nick,
        author: "",
        image: attr(block, "image", "href") || undefined,
      }
    })
    .filter((item) => item.title && item.url.startsWith("https://www.milb.com/") && item.stamp <= now + 3_600_000 && now - item.stamp <= NEWS_DAYS * 86_400_000 && !/birthdays/i.test(item.title))
    .sort((a, b) => b.stamp - a.stamp)
    .slice(0, PER_CLUB)
}
