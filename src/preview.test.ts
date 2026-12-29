import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { articleFrom } from "./article"
import { PAGES } from "./pages"
import { articlePage, borrowedStoryPage, jpegSize, llmsGuide, sectionPage, sitemap } from "./preview"

const index = () => read("../index.html").toString()

const read = (path: string) => readFileSync(new URL(path, import.meta.url))

test("an article page previews its own cover and headline", () => {
  const item = articleFrom("a", '---\ndate: 2026-12-29T00:00:00Z\n---\n\n# "Best" A\'s & $& <em>\n\nOpening line.\n', "/assets/a.jpg")
  const page = articlePage(read("../index.html").toString(), item, { width: 1600, height: 900 }, "/logo.svg")
  assert.ok(page.includes('<meta property="og:title" content="&quot;Best&quot; A\'s &amp; $&amp; &lt;em&gt;" />'))
  assert.ok(page.includes('<meta property="og:image" content="https://jacobtalksbaseball.com/assets/a.jpg" />'))
  assert.ok(page.includes('<meta name="twitter:image" content="https://jacobtalksbaseball.com/assets/a.jpg" />'))
  assert.ok(page.includes('<meta property="og:description" content="Opening line." />'))
  assert.match(page, /<link rel="canonical" href="https:\/\/jacobtalksbaseball\.com\/newsfeed\/best-/)
  assert.ok(!page.includes("share.jpg"))
  assert.ok(page.includes('name="twitter:card" content="summary_large_image"'))
  assert.throws(() => articlePage("<title>x</title>", item, null, "/logo.svg"))
  assert.ok(page.includes('<p class="article-text">Opening line.</p>'))
  assert.ok(sitemap([item]).includes("/newsfeed/best-"))
  assert.ok(llmsGuide([item]).includes("/newsfeed/best-"))
})

test("cover sizes are read from the file", () => {
  assert.deepEqual(jpegSize(read("./articles/pirates-paul-skenes.jpg")), { width: 1600, height: 900 })
})

test("every section has its own address, title, and description", () => {
  for (const key of ["path", "title", "description"] as const) assert.equal(new Set(PAGES.map((page) => page.info[key])).size, PAGES.length)
  for (const { info } of PAGES) {
    assert.ok(info.title.length <= 70 && info.description.length <= 165, info.path)
    const page = sectionPage(index(), info, "/logo.svg", [])
    assert.ok(page.includes(`<link rel="canonical" href="https://jacobtalksbaseball.com${info.path}" />`))
    assert.ok(page.includes('content="https://jacobtalksbaseball.com/share.jpg"'))
    JSON.parse(page.match(/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? "")
  }
})

test("stories from other outlets stay out of search results", () => {
  const page = borrowedStoryPage(index())
  assert.ok(page.includes('content="noindex, follow"'))
  assert.ok(!page.includes('rel="canonical"'))
})

test("the sharing image matches the size it is given", () => {
  assert.deepEqual(jpegSize(read("../public/share.jpg")), { width: 1200, height: 675 })
})
