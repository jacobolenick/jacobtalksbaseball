import { articleFrom } from "./article"

// To publish an article, add name.md and its cover, name.jpg, to the articles folder.
const texts = import.meta.glob<string>("./articles/*.md", { query: "?raw", import: "default", eager: true })
const covers = import.meta.glob<string>("./articles/*.jpg", { import: "default", eager: true })

export const ARTICLES = Object.entries(texts)
  .map(([path, text]) => articleFrom(path.replace(/^.*\/|\.md$/g, ""), text, covers[path.replace(/\.md$/, ".jpg")]))
  .sort((a, b) => b.stamp - a.stamp)
