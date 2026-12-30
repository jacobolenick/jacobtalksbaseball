import { readdirSync, readFileSync } from "node:fs"
import { defineConfig, type Plugin } from "vite"
import react from "@vitejs/plugin-react"
import { articleFrom } from "./src/article"
import { FOREIGN_LEAGUES, placePath, storyPath } from "./src/league"
import { PAGES } from "./src/pages"
import { articlePage, borrowedStoryPage, jpegSize, llmsGuide, sectionPage, sitemap } from "./src/preview"
import { handleApi } from "./src/server/api"
import { storySlug } from "./src/story"

function mlbFeeds(): Plugin {
  const attach = (middlewares: { use: (handler: (req: { url?: string }, res: NodeResponse, next: () => void) => void) => void }) => {
    middlewares.use(async (req, res, next) => {
      const result = await handleApi(req.url ?? "")
      if (!result) {
        next()
        return
      }
      res.statusCode = result.status
      for (const [name, value] of Object.entries(result.headers)) {
        if (name.toLowerCase() === "netlify-cdn-cache-control") continue
        res.setHeader(name, value)
      }
      res.end(result.body)
    })
  }

  return {
    name: "mlb-feeds",
    configureServer(server) {
      attach(server.middlewares)
    },
    configurePreviewServer(server) {
      attach(server.middlewares)
    },
  }
}

/**
 * Writes a page for every section and article with its own details and text already in place,
 * for search engines, AI assistants, and link previews, which mostly do not run the app.
 */
function builtPages(): Plugin {
  return {
    name: "built-pages",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      const index = bundle["index.html"]
      if (index?.type !== "asset") throw new Error("index.html was not built.")
      const html = String(index.source)
      const built = (source: string) => {
        const file = Object.values(bundle).find((output) => output.type === "asset" && output.originalFileNames.some((path) => path.endsWith(source)))
        if (!file) throw new Error(`${source} is missing from the build.`)
        return `/${file.fileName}`
      }
      const logo = built("assets/logo.svg")
      const folder = new URL("./src/articles/", import.meta.url)
      const articles = readdirSync(folder)
        .filter((file) => file.endsWith(".md"))
        .map((file) => file.replace(/\.md$/, ""))
        .map((name) => ({
          item: articleFrom(name, readFileSync(new URL(`${name}.md`, folder), "utf8"), built(`articles/${name}.jpg`)),
          size: jpegSize(readFileSync(new URL(`${name}.jpg`, folder))),
        }))
        .sort((a, b) => b.item.stamp - a.item.stamp)
      const items = articles.map((article) => article.item)

      const rules: string[] = []
      const write = (fileName: string, source: string) => this.emitFile({ type: "asset", fileName, source })
      const page = (path: string, source: string) => {
        write(`${path.slice(1)}.html`, source)
        rules.push(`${path} ${path}.html 200`)
      }

      for (const { item, size } of articles) page(storyPath("mlb", storySlug(item)), articlePage(html, item, size, logo))
      for (const { league, tab, info } of PAGES) {
        const source = sectionPage(html, info, logo, items)
        if (info.path === "/") index.source = source
        page(placePath(league, tab), source)
        if (league !== "mlb" && tab === "scores") rules.push(`/${league} ${info.path}.html 200`)
      }
      write("story.html", borrowedStoryPage(html))
      for (const feed of ["/newsfeed", ...FOREIGN_LEAGUES.map((league) => `/${league}/feed`)]) rules.push(`${feed}/* /story.html 200`)

      // Netlify reads this file before netlify.toml, and takes the first rule that fits.
      write("_redirects", `${rules.join("\n")}\n`)
      write("sitemap.xml", sitemap(items))
      write("llms.txt", llmsGuide(items))
    },
  }
}

type NodeResponse = {
  statusCode: number
  setHeader: (name: string, value: string) => void
  end: (body?: string) => void
}

export default defineConfig({
  plugins: [react(), mlbFeeds(), builtPages()],
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
})
