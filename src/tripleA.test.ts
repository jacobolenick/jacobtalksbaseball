import assert from "node:assert/strict"
import test from "node:test"
import { placePath, readPlace } from "./league"
import { gamesFromTripleA, storiesFromClub, TRIPLE_A_CLUBS, tripleAHighlight } from "./tripleA"
import { directoryFromGames, seriesName } from "./worldParse"

const game = (gamePk: number, away: number, awayScore: number | undefined, home: number, homeScore: number | undefined, gameType = "R") => ({
  gamePk,
  gameType,
  status: { abstractGameState: "Final" },
  teams: { away: { team: { id: away, name: "A" }, score: awayScore }, home: { team: { id: home, name: "H" }, score: homeScore } },
})

test("Triple-A lists 30 clubs in four divisions, each with its own MLB club", () => {
  assert.equal(TRIPLE_A_CLUBS.length, 30)
  assert.equal(new Set(TRIPLE_A_CLUBS.map((club) => club.id)).size, 30)
  assert.equal(new Set(TRIPLE_A_CLUBS.map((club) => club.parent)).size, 30)
  assert.equal(new Set(TRIPLE_A_CLUBS.map((club) => club.division)).size, 4)
})

test("Triple-A has its own scores, teams, and feed paths", () => {
  assert.deepEqual(readPlace("/aaa"), { league: "aaa", tab: "scores" })
  assert.deepEqual(readPlace("/aaa/feed/a-story"), { league: "aaa", tab: "feed", story: "a-story" })
  assert.equal(placePath("aaa", "teams"), "/aaa/teams")
})

test("Triple-A counts a suspended game once, skips unplayed ones, and crowns the winner of the title game", () => {
  const games = gamesFromTripleA({
    dates: [
      { date: "2026-04-16", games: [game(1, 238, 5, 400, 2), game(2, 534, undefined, 235, undefined)] },
      { date: "2026-04-17", games: [game(1, 238, 5, 400, 2)] },
      { date: "2026-09-22", games: [game(3, 534, 4, 235, 3, "W")] },
      { date: "2026-09-26", games: [game(4, 238, 5, 534, 3, "C")] },
    ],
  })
  assert.deepEqual(games.map((item) => item.id), [4, 3, 1])
  assert.equal(games[2]?.date, "2026-04-16")
  assert.equal(seriesName(games[0]?.gameType ?? ""), "Triple-A National Championship")
  const directory = directoryFromGames("aaa", games, "2026-12-01")
  assert.equal(directory.honors.championId, 238)
  const comets = directory.divisions.flatMap((division) => division.teams).find((team) => team.id === 238)
  assert.deepEqual([comets?.wins, comets?.losses], [1, 0])
})

test("a Triple-A highlight needs both clubs, the right day, and a known channel", () => {
  const away = "Oklahoma City Comets"
  const home = "Rochester Red Wings"
  const pick = (title: string, author = "Minor League Baseball") => tripleAHighlight([{ id: "x", title, author }], away, home, "2026-09-26")
  assert.equal(pick(`${away} vs. ${home}: Triple-A Championship (September 26) | MiLB Highlights`), "x")
  assert.equal(pick(`${away} vs. ${home} Highlights 9/26/26`), "x")
  assert.equal(pick(`${away} vs. ${home} Highlights September 26, 2025`), null)
  assert.equal(pick(`${away} vs. ${home} Highlights September 2`), null)
  assert.equal(pick(`${away} vs. ${home} Highlights`), null)
  assert.equal(pick(`${away} vs. ${home} Highlights September 26`, "Somebody Else"), null)
})

test("club stories keep recent news and drop daily birthday posts", () => {
  const club = TRIPLE_A_CLUBS.find((item) => item.id === 534)
  assert.ok(club)
  const item = (title: string, slug: string, date: string) =>
    `<item><title><![CDATA[${title}]]></title><link>https://www.milb.com/rochester/news/${slug}</link><pubDate>${date}</pubDate><image href="https://img.mlbstatic.com/a"/></item>`
  const xml = [
    item("Rochester Baseball Birthdays | December 23", "b", "Wed, 23 Dec 2026 21:30:52 GMT"),
    item("Two Red Wings, Two Ways to Miss Bats", "c", "Wed, 23 Dec 2026 15:47:31 GMT"),
    item("Old news", "d", "Wed, 01 Apr 2026 15:47:31 GMT"),
  ].join("")
  const stories = storiesFromClub(club, xml, Date.parse("2026-12-29T00:00:00Z"))
  assert.deepEqual(stories.map((story) => story.title), ["Two Red Wings, Two Ways to Miss Bats"])
  assert.equal(stories[0]?.image, "https://img.mlbstatic.com/a")
  assert.equal(stories[0]?.source, "Rochester Red Wings")
})
