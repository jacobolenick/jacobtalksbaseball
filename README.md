# Jacob Talks Baseball

The home of [Jacob Talks Baseball](https://jacobtalksbaseball.com): one place for baseball fans to follow roster moves, news, scores, and teams, in MLB and beyond.

**Live site:** [jacobtalksbaseball.com](https://jacobtalksbaseball.com)

![The Scores page of Jacob Talks Baseball, with a ticker of recent moves across the top](docs/preview.png)

## Features

### Moves
- Trades, signings, contracts, option decisions, and free agency from the last five weeks, grouped by day.
- Combines MLB's official transaction log with reports from MLB Trade Rumors and MLB.com.
- Filter by type of move or by team, and show or hide minor league deals.
- Open a move for a summary, the full report, or the player's page with career stats.
- A ticker across the top of every page shows the latest moves. The list refreshes every three minutes.

### Feed
- Articles written by Jacob, readable in full on the site.
- Baseball stories from MLB.com, ESPN, FOX Sports, CBS Sports, The Athletic, and the New York Post, each linking to the original article.
- Stories about other sports are filtered out.
- Videos and Shorts from MLB, ESPN, and all 30 clubs, playable on the page.

### Scores
- Every final from the 2026 season, from Opening Day through the World Series, with a team filter.
- Open a game for the line score, starting lineups, pitching lines, and video highlights.

### Teams
- A page for each MLB club with its active roster, coaching staff, front office, and payroll.
- Division winners and the World Series champion are marked.

### Podcast
- Episodes of the Jacob Talks Baseball Podcast, to watch from the YouTube playlist or listen to from the RSS feed. New episodes appear on their own.

### More leagues
Use the menu in the top corner to switch to **Triple-A**, Japan's **NPB**, the **Mexican League**, or the Dominican Republic's **LIDOM**. Each has its own scores, teams, and feed.

### About Jacob
Jacob's latest videos and Shorts, social links, favorite team and players, and a checklist of the ballparks he has visited.

## Built with

- [React](https://react.dev) and [TypeScript](https://www.typescriptlang.org)
- [Vite](https://vite.dev)
- [Netlify](https://www.netlify.com) for hosting, with one serverless function that gathers the feeds

No API keys or environment variables are needed.

## Run it locally

You need [Node.js](https://nodejs.org) 20.19 or newer.

```bash
npm install
npm run dev
```

Then open http://127.0.0.1:5173.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the site locally, including the feeds |
| `npm test` | Runs the tests |
| `npm run build` | Checks types and builds the site into `dist` |
| `npm run preview` | Serves the built site |

## Where things are

| Path | What's there |
| --- | --- |
| `src/App.tsx` | Page layout, navigation, and the Moves page |
| `src/FeedView.tsx`, `src/ScoresView.tsx`, `src/TeamsView.tsx` | The other MLB pages |
| `src/WorldScores.tsx`, `src/WorldTeams.tsx` | Triple-A, NPB, Mexican League, and LIDOM pages |
| `src/tripleA.ts` | The Triple-A clubs, and how their scores and news are read |
| `src/PodcastView.tsx`, `src/podcast.ts` | The podcast page, with its playlist and RSS feed |
| `src/Creator.tsx` | The about page |
| `src/articles/` | Jacob's articles. To publish one, add `name.md` (a date, a headline, and the text) and its cover, `name.jpg` |
| `src/pages.ts` | Each page's title and description for search engines and shared links |
| `src/preview.ts` | The pages, sitemap, and `llms.txt` the build writes for search engines and AI assistants |
| `src/outlets.ts` | News outlets in the feed, and the baseball-only filter |
| `src/channels.ts` | YouTube channels in the feed |
| `src/server/` | The feed endpoints under `/api` |

## Follow Jacob

[YouTube](https://www.youtube.com/@jacobtalks-baseball) · [Instagram](https://www.instagram.com/jacobtalksbaseball/) · [TikTok](https://www.tiktok.com/@jacobtalksbaseball) · [Facebook](https://www.facebook.com/profile.php?id=61595596657892)

---

This is an independent fan site and is not affiliated with Major League Baseball. Team names, logos, and articles belong to their owners.
