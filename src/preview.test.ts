import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { articleFrom } from "./article"
import { articlePage, jpegSize } from "./preview"

const read = (path: string) => readFileSync(new URL(path, import.meta.url))

test("an article page previews its own cover and headline", () => {
  const item = articleFrom("a", '---\ndate: 2026-12-29T00:00:00Z\n---\n\n# "Best" A\'s & $& <em>\n\nOpening line.\n', "/assets/a.jpg")
  const page = articlePage(read("../index.html").toString(), item, { width: 1600, height: 900 })
  assert.ok(page.includes('<meta property="og:title" content="&quot;Best&quot; A\'s &amp; $&amp; &lt;em&gt;" />'))
  assert.ok(page.includes('<meta property="og:image" content="https://jacobtalksbaseball.com/assets/a.jpg" />'))
  assert.ok(page.includes('<meta name="twitter:image" content="https://jacobtalksbaseball.com/assets/a.jpg" />'))
  assert.ok(page.includes('<meta property="og:description" content="Opening line." />'))
  assert.match(page, /<link rel="canonical" href="https:\/\/jacobtalksbaseball\.com\/newsfeed\/best-/)
  assert.ok(!page.includes("og.jpg"))
  assert.ok(page.includes('name="twitter:card" content="summary_large_image"'))
  assert.throws(() => articlePage("<title>x</title>", item, null))
})

test("cover sizes are read from the file", () => {
  assert.deepEqual(jpegSize(read("./articles/pirates-paul-skenes.jpg")), { width: 1600, height: 900 })
})
