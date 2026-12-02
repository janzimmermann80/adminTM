import { useRef, useState } from 'react'
import { Layout } from '../components/Layout'
import { Pagination } from '../components/Pagination'
import { Spinner } from '../components/Spinner'
import { CompanyDetailModal } from '../components/CompanyDetailModal'
import { searchNotes, type NotesFilters, type NoteSearchRow } from '../api'
import { NOTE_TYPES, NOTE_TYPE_LABELS } from '../noteTypes'
import { formatDate } from '../utils'

export const Notes = () => {
  const [filters, setFilters] = useState(() => {
    const today = new Date()
    const from = new Date(today)
    from.setDate(from.getDate() - 6)
    const dateValue = (date: Date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    return { from: dateValue(from), to: dateValue(today), creator: '', type: '' }
  })
  const [applied, setApplied] = useState<NotesFilters>({})
  const [result, setResult] = useState<{ total: number; limit: number; offset: number; data: NoteSearchRow[] } | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [companyKey, setCompanyKey] = useState<string | null>(null)
  const requestId = useRef(0)

  const load = async (query: NotesFilters, offset = 0) => {
    const id = ++requestId.current
    setLoading(true)
    setError('')
    try {
      const data = await searchNotes(query, offset)
      if (id === requestId.current) {
        setResult(data)
        setApplied(query)
      }
    } catch (e) {
      if (id === requestId.current) setError(e instanceof Error ? e.message : 'Nepodařilo se načíst poznámky.')
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }

  const inputCls = 'border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-teal-500 outline-none bg-white'

  return (
    <Layout>
      <h1 className="text-xl font-bold text-gray-900 mb-5">Poznámky</h1>
      <form className="bg-white rounded-xl border border-gray-200 p-4 mb-5 flex flex-wrap items-end gap-4"
        onSubmit={e => {
          e.preventDefault()
          if (filters.from && filters.to && filters.from > filters.to) {
            setError('Datum od nesmí být pozdější než datum do.')
            return
          }
          void load({ ...filters, creator: filters.creator.trim().toUpperCase() })
        }}>
        <label className="flex flex-col gap-1 text-xs text-gray-500">
          Datum od
          <input type="date" className={inputCls} value={filters.from}
            onChange={e => setFilters(p => ({ ...p, from: e.target.value }))} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-gray-500">
          Datum do
          <input type="date" className={inputCls} value={filters.to}
            onChange={e => setFilters(p => ({ ...p, to: e.target.value }))} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-gray-500">
          Iniciály
          <input className={inputCls + ' w-28 uppercase'} value={filters.creator} placeholder="Všechny" maxLength={100}
            onChange={e => setFilters(p => ({ ...p, creator: e.target.value }))} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-gray-500">
          Typ poznámky
          <select className={inputCls + ' max-w-full'} value={filters.type}
            onChange={e => setFilters(p => ({ ...p, type: e.target.value }))}>
            <option value="">Všechny typy</option>
            {NOTE_TYPES.map(type => <option key={type} value={type}>{NOTE_TYPE_LABELS[type]}</option>)}
          </select>
        </label>
        <button type="submit" disabled={loading}
          className="bg-[#0a6b6b] hover:bg-[#085858] text-white px-5 py-2 rounded-lg text-sm disabled:opacity-60">
          Vyhledat
        </button>
      </form>

      {error && <div role="alert" className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm mb-4">{error}</div>}
      {loading ? <div className="flex justify-center py-12"><Spinner size={8} /></div> : !error && (
        result ? (
          <>
            <p className="text-sm text-gray-500 mb-3">Nalezeno poznámek: {result.total.toLocaleString('cs-CZ')}</p>
            <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs text-gray-500 uppercase tracking-wide">
                  <tr>
                    <th className="px-4 py-3">Datum</th>
                    <th className="px-4 py-3">Iniciály</th>
                    <th className="px-4 py-3">Firma</th>
                    <th className="px-4 py-3">Typ</th>
                    <th className="px-4 py-3">Text</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {result.data.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400">Žádné poznámky pro zadané filtry.</td></tr>}
                  {result.data.map(note => (
                    <tr key={note.note_key} className="hover:bg-gray-50 align-top">
                      <td className="px-4 py-3 whitespace-nowrap">{formatDate(note.creation_date)}</td>
                      <td className="px-4 py-3 font-mono">{note.creator}</td>
                      <td className="px-4 py-3">
                        {note.company_key != null ? (
                          <button className="text-teal-700 hover:underline text-left" onClick={() => setCompanyKey(String(note.company_key))}>
                            {note.company || note.company_id || note.company_key}
                          </button>
                        ) : note.company}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap" title={NOTE_TYPE_LABELS[note.type ?? '']}>
                        {note.type === '0' ? '—' : note.type}
                      </td>
                      <td className="px-4 py-3 whitespace-pre-wrap break-words max-w-2xl">{note.text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination total={result.total} limit={result.limit} offset={result.offset} onChange={offset => void load(applied, offset)} />
          </>
        ) : <p className="text-sm text-gray-500">Zadejte filtry a klikněte na Vyhledat. Datum do zahrnuje celý zvolený den.</p>
      )}
      {companyKey !== null && <CompanyDetailModal companyKey={companyKey} initialTab="notes" onClose={() => setCompanyKey(null)} />}
    </Layout>
  )
}
