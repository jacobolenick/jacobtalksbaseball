import assert from "node:assert/strict"
import test from "node:test"
import { isBaseballStory, OUTLETS, storiesFromOutlet, storyImage, type Outlet } from "./outlets"

const now = Date.parse("2026-12-23T16:00:00Z")

function outlet(name: string): Outlet {
  const found = OUTLETS.find((entry) => entry.name === name)
  assert.ok(found)
  return found
}

function item(title: string, link: string, description = "", date = "Tue, 22 Dec 2026 14:00:00 +0000"): string {
  return `<item><title>
    <![CDATA[${title}]]></title><link>
    ${link}
    </link><description>${description}</description><pubDate> ${date} </pubDate><dc:creator>Dayn Perry</dc:creator>
    <enclosure url="https://sportshub.cbsistatic.com/i/a.png" length="1" type="image/png" /></item>`
}

test("other sports in an outlet's MLB feed are dropped", () => {
  const cbs = storiesFromOutlet(
    outlet("CBS Sports"),
    item("Why Ohtani isn&#039;t chasing a Cy Young", "https://www.cbssports.com/mlb/news/ohtani/", "We&#039;re looking") +
      item("How Patriots stunned Chiefs", "https://www.cbssports.com/nfl/news/patriots/"),
    now,
  )
  assert.deepEqual(cbs.map((story) => story.title), ["Why Ohtani isn't chasing a Cy Young"])
  assert.equal(cbs[0]?.text, "We're looking")
  assert.equal(cbs[0]?.source, "CBS Sports")
  assert.equal(cbs[0]?.author, "Dayn Perry")
  assert.equal(cbs[0]?.image, "https://sportshub.cbsistatic.com/i/a.png?width=770&quality=70&auto=webp")

  const fox = outlet("FOX Sports")
  assert.equal(isBaseballStory(fox, { title: "Cardinals Exec Suspended", text: "", url: "https://www.foxsports.com/stories/nfl/cardinals" }), false)
})

test("outlets without the sport in the link are checked by their words", () => {
  const athletic = outlet("The Athletic")
  const keeps = (title: string, text: string, slug: string) =>
    isBaseballStory(athletic, { title, text, url: `https://www.nytimes.com/athletic/1/2026/12/04/${slug}/` })
  assert.equal(keeps("Fenway Sports Group made bid to purchase Boston Bruins", "The NHL team's arena", "fenway-sports-group-boston-bruins"), false)
  assert.equal(keeps("This Week in Sports Trivia", "The weekly quiz.", "this-week-in-sports-trivia"), false)
  assert.equal(keeps("Mark Walter was Magic Johnson's secret sauce", "The Dodgers owner helped the NBA icon", "magic-johnson-mark-walter"), false)
  assert.equal(keeps("An NHL lifer's advice to MLB fans", "Hockey fans can help", "nhl-mlb-lockout-advice"), true)
  assert.equal(keeps("You all loved the robbery", "Our most-clicked links", "mlb-most-clicked-links"), true)
})

test("old stories and repeats are dropped", () => {
  const url = "https://www.cbssports.com/mlb/news/a/"
  const stories = storiesFromOutlet(
    outlet("CBS Sports"),
    item("MLB news", url) + item("MLB news", url) + item("MLB old", "https://www.cbssports.com/mlb/news/b/", "", "Tue, 01 Dec 2026 14:00:00 +0000"),
    now,
  )
  assert.equal(stories.length, 1)
})

test("espn stories keep baseball articles and skip clips", () => {
  const article = (headline: string, href: string, type = "Story") => ({
    type,
    headline,
    description: "",
    published: "2026-12-22T12:28:29Z",
    images: [{ url: "https://a.espncdn.com/photo/a.jpg" }],
    links: { web: { href } },
  })
  const stories = storiesFromOutlet(
    outlet("ESPN"),
    JSON.stringify({
      articles: [
        article("MLB fan index", "https://www.espn.com/mlb/story/_/id/1/a"),
        article("Mahomes milestone", "https://www.espn.com/nfl/story/_/id/2/b"),
        article("Skenes to McAfee", "https://www.espn.com/video/clip/_/id/3/c", "Media"),
      ],
    }),
    now,
  )
  assert.deepEqual(stories.map((story) => story.title), ["MLB fan index"])
  assert.equal(stories[0]?.image, "https://a.espncdn.com/photo/a.jpg")
})

test("New York Post image links are repaired", () => {
  assert.equal(
    storyImage("https://nypost.com/wp-content%2Fuploads%2F2026%2F12%2Fa.jpg?w%3D1024"),
    "https://nypost.com/wp-content/uploads/2026/12/a.jpg?w=770",
  )
  assert.equal(storyImage(""), undefined)
})

test("curly quotes and dashes in headlines survive", () => {
  const stories = storiesFromOutlet(
    outlet("CBS Sports"),
    item("Sandoval blasts &#8216;racist&#8217; fans &#8211; again", "https://www.cbssports.com/mlb/news/s/"),
    now,
  )
  assert.equal(stories[0]?.title, "Sandoval blasts 'racist' fans – again")
})
