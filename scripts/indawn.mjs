// Refresh the bundled In Dawn (indawn.org) reading paths.
// Run `npm run indawn`, review the diff of src/indawn.json, then build.
// The app never contacts indawn.org: the paths ship inside the build and work offline.
import { writeFile } from 'node:fs/promises'

const source = 'https://indawn.org/data/site-content.json'
const response = await fetch(source, { headers: { accept: 'application/json' } })
if (!response.ok) throw Error('In Dawn returned ' + response.status)
const site = await response.json()
const knowledge = site?.knowledge
if (!Array.isArray(knowledge?.categories) || !Array.isArray(knowledge?.sciences)) throw Error('Unexpected In Dawn format')

const text = value => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''
const pair = value => ({ ar: text(value?.ar), en: text(value?.en) })

// Library records use "Last, First, 1954- author". Show "First Last".
function person(raw) {
  let name = text(raw).replace(/,?\s*\(?\d{3,4}\s*-\s*(\d{3,4})?\)?/g, ' ')
    .replace(/,?\s*\b(author|editor|translator|ed\.|trans\.)\s*$/i, '').replace(/[,\s]+$/, '').replace(/\s+/g, ' ').trim()
  const parts = name.split(',').map(p => p.trim()).filter(Boolean)
  if (parts.length === 2 && !/[\u0600-\u06FF]/.test(name)) name = parts[1] + ' ' + parts[0]
  return name
}
function people(arabic, latin) {
  const list = (Array.isArray(arabic) && arabic.some(text) ? arabic : Array.isArray(latin) ? latin : []).map(person).filter(Boolean)
  return [...new Set(list)].join('، ')
}
function book(ref, note) {
  const title = text(ref?.titleAr) || text(ref?.title)
  if (!title) return
  const original = text(ref?.title)
  const result = { id: text(ref?.bookId || ref?.id), title, author: people(ref?.authorsAr, ref?.authors) }
  if (original && original !== title) result.original = original
  const latin = people(undefined, ref?.authors)
  if (latin && latin !== result.author) result.latin = latin
  if (note?.ar || note?.en) result.note = pair(note)
  return result
}

const published = item => !item?.status || item.status === 'published'
const categories = new Map(knowledge.categories.filter(c => published(c) && c.slug && c.name).map(c => [c.id, c]))
const sciences = knowledge.sciences.filter(s => published(s) && s.slug && categories.has(s.categoryId))
  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map(s => {
    const category = categories.get(s.categoryId)
    return {
      slug: s.slug, category: category.slug, categoryName: pair(category.name), name: pair(s.name),
      description: pair(s.description),
      levels: (Array.isArray(s.levels) ? s.levels : []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .map(level => ({
          name: pair(level.name),
          books: (Array.isArray(level.books) ? level.books : []).slice().sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
            .map(b => book(b.bookRef, b.note)).filter(Boolean)
        })).filter(level => level.books.length)
    }
  })
const picks = (Array.isArray(site.picks) ? site.picks : []).slice().sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
  .map(p => book({ ...p.bookSnapshot, bookId: p.bookId || p.bookSnapshot?.id })).filter(Boolean)

const data = { source: 'https://indawn.org', generatedAt: text(site.generatedAt), sciences, picks }
await writeFile('src/indawn.json', JSON.stringify(data, null, 1) + '\n')
const books = sciences.reduce((sum, s) => sum + s.levels.reduce((n, l) => n + l.books.length, 0), 0)
console.log(`In Dawn ${data.generatedAt}: ${sciences.length} sciences, ${books} path books, ${picks.length} picks`)
