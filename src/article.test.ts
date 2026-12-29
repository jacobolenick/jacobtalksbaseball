import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import test from "node:test"
import { articleFrom, spansFrom } from "./article"
import { findStory, storySlug } from "./story"

test("an article file becomes a feed story with its full text", () => {
  const item = articleFrom("a-b", "---\ndate: 2026-12-29T00:00:00Z\n---\n\n# The headline\n\nFirst *Forbes* line.\n\n## A section\n\nMore.\n", "/a.jpg")
  assert.equal(item.kind, "article")
  assert.equal(item.title, "The headline")
  assert.equal(item.text, "First Forbes line.")
  assert.deepEqual(item.body?.map((block) => block.type), ["text", "heading", "text"])
  assert.equal(findStory([item], storySlug(item)), item)
  assert.throws(() => articleFrom("bad", "# No date"))
})

test("article text keeps italics, bold, and secure links", () => {
  assert.deepEqual(spansFrom("On *Forbes*, **now** [here](https://a.com/b)."), [
    { text: "On " }, { text: "Forbes", style: "em" }, { text: ", " }, { text: "now", style: "strong" }, { text: " " },
    { text: "here", href: "https://a.com/b" }, { text: "." },
  ])
  assert.deepEqual(spansFrom("[x](javascript:alert)"), [{ text: "[x](javascript:alert)" }])
})

test("every published article has a date, a headline, and a cover", () => {
  const folder = new URL("./articles/", import.meta.url)
  const files = readdirSync(folder)
  for (const file of files.filter((name) => name.endsWith(".md"))) {
    assert.ok(articleFrom(file, readFileSync(new URL(file, folder), "utf8")).body?.length)
    assert.ok(files.includes(file.replace(/\.md$/, ".jpg")), `${file} needs a cover`)
  }
})
