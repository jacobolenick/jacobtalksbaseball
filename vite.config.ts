import { readdirSync, readFileSync } from "node:fs"
import { defineConfig, type Plugin } from "vite"
import react from "@vitejs/plugin-react"
import { articleFrom } from "./src/article"
import { storyPath } from "./src/league"
import { articlePage, jpegSize } from "./src/preview"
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

/** Writes a page for each article, so a shared link shows its own cover and headline. */
function articlePages(): Plugin {
  return {
    name: "article-pages",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      const index = bundle["index.html"]
      if (index?.type !== "asset") throw new Error("index.html was not built.")
      const html = String(index.source)
      const folder = new URL("./src/articles/", import.meta.url)
      const rules: string[] = []
      for (const file of readdirSync(folder).filter((name) => name.endsWith(".md"))) {
        const name = file.replace(/\.md$/, "")
        const cover = Object.values(bundle).find(
          (output) => output.type === "asset" && output.originalFileNames.some((path) => path.endsWith(`articles/${name}.jpg`)),
        )
        if (!cover) throw new Error(`${file} needs a cover, ${name}.jpg.`)
        const item = articleFrom(name, readFileSync(new URL(file, folder), "utf8"), `/${cover.fileName}`)
        const path = storyPath("mlb", storySlug(item))
        this.emitFile({
          type: "asset",
          fileName: `${path.slice(1)}.html`,
          source: articlePage(html, item, jpegSize(readFileSync(new URL(`${name}.jpg`, folder)))),
        })
        rules.push(`${path} ${path}.html 200`)
      }
      // Netlify reads this file before netlify.toml, so these win over its /newsfeed/* rule.
      this.emitFile({ type: "asset", fileName: "_redirects", source: `${rules.join("\n")}\n` })
    },
  }
}

type NodeResponse = {
  statusCode: number
  setHeader: (name: string, value: string) => void
  end: (body?: string) => void
}

export default defineConfig({
  plugins: [react(), mlbFeeds(), articlePages()],
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
})
