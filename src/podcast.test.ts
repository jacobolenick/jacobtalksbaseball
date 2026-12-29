import assert from "node:assert/strict"
import test from "node:test"
import { episodeLength, episodesFromRss, videoEpisodes } from "./podcast"

const item = (title: string, date: string, enclosure: string) => `<item>
<title><![CDATA[${title}]]></title><itunes:title><![CDATA[${title}]]></itunes:title>
<description><![CDATA[<p></p><p>Welcome to the show. </p><p>IG: <a href="https://example.com">link</a></p>]]></description>
<link>https://rss.com/podcasts/show/1</link>${enclosure}
<guid isPermaLink="false">${title}</guid><itunes:duration>753</itunes:duration><pubDate>${date}</pubDate></item>`

test("podcast episodes come out newest first with their audio", () => {
  const audio = '<enclosure url="https://content.rss.com/a.mp3?x=1&amp;y=2" length="1" type="audio/mpeg"/>'
  const episodes = episodesFromRss(
    `<rss><channel><title>Show</title>${item("Episode 1: A's", "Tue, 29 Dec 2026 01:10:14 GMT", audio)}${item("Episode 2", "Tue, 05 Jan 2027 01:10:14 GMT", audio)}${item("No audio", "Tue, 05 Jan 2027 01:10:14 GMT", "")}</channel></rss>`,
  )
  assert.deepEqual(episodes.map((episode) => episode.title), ["Episode 2", "Episode 1: A's"])
  assert.equal(episodes[1]?.audio, "https://content.rss.com/a.mp3?x=1&y=2")
  assert.equal(episodes[1]?.text, "Welcome to the show.")
  assert.equal(episodes[1]?.length, "12:33")
  assert.equal(episodes[1]?.url, "https://rss.com/podcasts/show/1")
})

test("episode lengths read as a clock", () => {
  assert.equal(episodeLength("3725"), "1:02:05")
  assert.equal(episodeLength("12:33"), "12:33")
  assert.equal(episodeLength(""), null)
})

test("every podcast video becomes an episode, in the order it was posted", () => {
  const entry = (id: string, title: string, published: string) => ({ id, title, published })
  const uploads = [
    entry("e3", "Episode 3: Jacob Talks Baseball Podcast", "2027-01-20"),
    entry("e2", "Episode 2", "2027-01-10"),
    entry("x", "Why is the food so expensive at MLB games?", "2027-01-09"),
  ]
  const playlist = [entry("e0", "Trailer", "2026-11-01"), entry("e1", "Episode 1", "2026-12-01"), entry("e2", "Episode 2", "2027-01-10")]
  assert.deepEqual(videoEpisodes(playlist, uploads).map((episode) => episode.id), ["e3", "e2", "e1", "e0"])
  assert.deepEqual(videoEpisodes(playlist, []).map((episode) => episode.id), ["e2", "e1", "e0"])
})
