import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import data from './indawn.json'
import './indawn.css'
import { normalizeTitle as normalize } from './titles'

// Reading paths from In Dawn (indawn.org), bundled at build time by scripts/indawn.mjs.
// Nothing is requested from indawn.org while the app runs. Links open the site in a new tab.
type Book = { id: string; title: string; author: string; original?: string; latin?: string; note?: { ar: string; en: string } }
type Level = { name: { ar: string; en: string }; books: Book[] }
type Science = { slug: string; category: string; name: { ar: string; en: string }; description: { ar: string; en: string }; levels: Level[] }
export type Pick = { name: string; author: string }

const sciences = data.sciences as Science[]
const picks: Science = { slug: 'picks', category: '', name: { ar: 'مختارات الفجر', en: 'In Dawn picks' },
  description: { ar: 'كتب منتقاة من الصفحة الرئيسية للفجر.', en: '' }, levels: [{ name: { ar: 'المختارات', en: 'Picks' }, books: data.picks as Book[] }] }
const all = [...sciences, picks]
const count = (s: Science) => s.levels.reduce((n, l) => n + l.books.length, 0)
const site = data.source
const updated = new Date(data.generatedAt).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { year: 'numeric', month: 'long', day: 'numeric' })

function matches(name: string) {
  const query = normalize(name)
  if (query.length < 2) return []
  return all.filter(s => s !== picks).map(s => {
    const names = [s.name.ar, s.name.en, s.slug.replaceAll('-', ' ')].map(normalize)
    const exact = names.includes(query)
    const near = !exact && query.length > 2 && names.some(n => n.includes(query) || (n.length > 2 && query.includes(n)))
    return { s, rank: (exact ? 2 : near ? 1 : 0) + (count(s) ? 4 : 0), hit: exact || near }
  }).filter(m => m.hit).sort((a, b) => b.rank - a.rank).map(m => m.s)
}

export default function Indawn({ name, has, add, close }: {
  name: string; has: (title: string) => boolean
  add: (books: Pick[], level?: string) => void; close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const related = useMemo(() => matches(name), [name])
  const [science, setScience] = useState<Science | undefined>(related.find(count))
  const [query, setQuery] = useState('')
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  const results = useMemo(() => {
    const q = normalize(query)
    if (!q) return []
    const found: { book: Book; science: Science }[] = []
    const seen = new Set<string>()
    for (const s of all) for (const l of s.levels) for (const book of l.books) {
      const text = normalize([book.title, book.original, book.author, book.latin].filter(Boolean).join(' '))
      if (text.includes(q) && !seen.has(book.title)) { seen.add(book.title); found.push({ book, science: s }) }
    }
    return found
  }, [query])
  const scienceHits = useMemo(() => query.trim() ? matches(query) : [], [query])

  function row(book: Book, from?: Science) {
    const added = has(book.title)
    const note = book.note?.ar || book.note?.en
    return <li key={book.id + book.title}>
      <div>
        <strong dir="auto">{book.title}</strong>
        <span dir="auto">{book.author}</span>
        {book.original && <span dir="auto" className="original">{book.original}</span>}
        {note && <p dir="auto">{note}</p>}
        {from && <small>{from.name.ar}</small>}
      </div>
      <div className="indawn-row-actions">
        <button type="button" disabled={added} className={added ? undefined : 'primary'}
          aria-label={(added ? 'مضاف: ' : 'أضف ') + book.title}
          onClick={() => add([{ name: book.title, author: book.author || 'غير معروف' }])}>{added ? 'مضاف ✓' : 'أضف'}</button>
        {book.id && <a href={site + '/book/' + encodeURIComponent(book.id)} target="_blank" rel="noopener noreferrer"
          aria-label={'افتح ' + book.title + ' في الفجر'}>الفجر ↗</a>}
      </div>
    </li>
  }

  function list(items: Science[]) {
    return <ul className="indawn-sciences">{items.map(s => {
      const n = count(s)
      return <li key={s.slug}><button type="button" disabled={!n} onClick={() => { setQuery(''); setScience(s) }}>
        <span>{s.name.ar}</span><small>{n ? n + ' كتاب' : 'لا توجد كتب بعد'}</small>
      </button></li>
    })}</ul>
  }

  return <dialog ref={dialog} className="indawn" dir="rtl" lang="ar" aria-label="كتب من الفجر · Books from In Dawn"
    onCancel={e => { e.preventDefault(); close() }}>
    <header>
      <h2>كتب من الفجر <small dir="auto">لـ «{name}»</small></h2>
      <button type="button" className="indawn-close" aria-label="إغلاق" onClick={close}>×</button>
    </header>
    <input type="search" dir="auto" value={query} onChange={e => setQuery(e.target.value)}
      placeholder="ابحث عن علم أو كتاب أو مؤلف" aria-label="ابحث في كتب الفجر" autoComplete="off"/>
    <div className="indawn-body">
      {query.trim() ? <>
        {scienceHits.length > 0 && <section><h3>علوم</h3>{list(scienceHits)}</section>}
        <section><h3>كتب</h3>
          {results.length ? <ul className="indawn-books">{results.map(r => row(r.book, r.science))}</ul>
            : <p className="indawn-empty">ما لقيت كتب بهالاسم في مسارات الفجر.</p>}
        </section>
      </> : science ? <>
        <nav>
          <button type="button" onClick={() => setScience(undefined)}>→ كل العلوم</button>
          {science !== picks && <a href={site + '/knowledge/' + science.category + '/' + science.slug} target="_blank"
            rel="noopener noreferrer">افتح المسار في الفجر ↗</a>}
        </nav>
        <h3 className="indawn-title">{science.name.ar}</h3>
        {science.description.ar && <p className="indawn-description">{science.description.ar}</p>}
        {science.levels.map(level => {
          const missing = level.books.filter(b => !has(b.title))
          return <section key={level.name.ar + level.name.en}>
            <div className="indawn-level">
              <h3>{level.name.ar || level.name.en}</h3>
              {science !== picks && <button type="button" disabled={!missing.length}
                onClick={() => add(missing.map(b => ({ name: b.title, author: b.author || 'غير معروف' })), level.name.ar || level.name.en)}>
                {missing.length ? 'أضف المستوى (' + missing.length + ')' : 'المستوى مضاف ✓'}</button>}
            </div>
            <ul className="indawn-books">{level.books.map(b => row(b))}</ul>
          </section>
        })}
      </> : <>
        {related.length > 0 ? <p className="indawn-empty">علوم قريبة من «{name}»:</p>
          : <p className="indawn-empty">ما لقيت علم في الفجر بنفس اسم «{name}». اختر علمًا أو ابحث.</p>}
        {related.length > 0 && list(related)}
        <section><h3>كل العلوم</h3>{list(all.filter(s => !related.includes(s)))}</section>
      </>}
    </div>
    <footer>
      <span>المصدر: <a href={site} target="_blank" rel="noopener noreferrer">الفجر · indawn.org</a> · تحديث {updated}</span>
    </footer>
  </dialog>
}
