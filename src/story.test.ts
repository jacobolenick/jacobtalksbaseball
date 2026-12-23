import assert from "node:assert/strict"
import test from "node:test"
import { descriptionFrom } from "./brief"
import type { FeedItem } from "./feed"
import { readPlace, storyPath } from "./league"
import { findStory, relatedTo, storySlug } from "./story"

const item = (title: string, url: string, partial: Partial<FeedItem> = {}): FeedItem => ({
  id: `news-${url}`, kind: "news", title, text: "", url, stamp: 0, source: "ESPN", author: "", ...partial,
})
const sox = item("Red Sox’s Crochet wins the Cy Young", "https://a.com/1")
const more = item("Red Sox add a reliever", "https://a.com/2")
const cubs = item("Cubs sign an infielder", "https://a.com/3")
const japan = item("阪神タイガース", "https://a.com/4")
const all = [sox, more, cubs, japan]

test("a story address leads back to the same story", () => {
  assert.match(storySlug(sox), /^red-soxs-crochet-wins-the-cy-young-[a-z0-9]+$/)
  for (const story of all) assert.equal(findStory(all, storySlug(story)), story)
  assert.equal(findStory(all, "gone-abc"), undefined)
  assert.deepEqual(readPlace(storyPath("mlb", "a-b1")), { league: "mlb", tab: "feed", story: "a-b1" })
  assert.deepEqual(readPlace(storyPath("npb", "a-b1")), { league: "npb", tab: "feed", story: "a-b1" })
})

test("related stories share a club, or are the newest", () => {
  assert.deepEqual(relatedTo(sox, all), { heading: "More on the Red Sox", items: [more] })
  assert.deepEqual(relatedTo(japan, all).items, [sox, more, cubs])
})

test("the page summary is read from its link preview", () => {
  assert.equal(descriptionFrom('<meta charset="utf-8"><meta property="og:description" content="Tom &amp; Jo&#x27;s deal"/>'), "Tom & Jo's deal")
  assert.equal(descriptionFrom("<meta charset='utf-8'>"), "")
})
