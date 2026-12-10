import { useState, useEffect, useRef } from 'react'
import { getSmsContext, getSmsTemplates, saveSmsTemplates, sendSms, type SmsTemplate } from '../api'
import { Spinner } from './Spinner'
import { AiCorrespondencePanel } from './AiCorrespondencePanel'
import { applyCtx, withRecipientContext } from './templateContext'

interface Props {
  companyKey: string
  initialGsm: string
  initialName: string
  onClose: () => void
}

function stripDiacritics(s: string) {
  const from = 'áěšČčřžýíéůúďóňťľôŕĺäöüßÁĚŠČŘŽÝÍÉŮÚĎÓŇŤ'
  const to   = 'aescCrzYIEuudontlOrlaoussAESCRZYIEUUDONT'
  let r = s
  for (let i = 0; i < from.length; i++) r = r.split(from[i]).join(to[i])
  return r
}

export const SendSmsModal = ({ companyKey, initialGsm, initialName, onClose }: Props) => {
  const [tab, setTab] = useState<'templates' | 'ai'>('templates')
  const [templates, setTemplates] = useState<SmsTemplate[]>([])
  const [draftTemplates, setDraftTemplates] = useState<SmsTemplate[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [managing, setManaging] = useState(false)
  const [loadingTemplates, setLoadingTemplates] = useState(true)
  const [savingTemplates, setSavingTemplates] = useState(false)
  const [templateError, setTemplateError] = useState('')
  const [recipients, setRecipients] = useState<{ label: string; gsm: string; importance?: number }[]>([
    { label: `${initialName} - ${initialGsm}`, gsm: initialGsm },
  ])
  const [ctx, setCtx] = useState<Record<string, string>>({})
  const [contextLoading, setContextLoading] = useState(true)
  const [contextError, setContextError] = useState('')
  const [to, setTo] = useState(initialGsm)
  const [text, setText] = useState('')
  const [generatingDraft, setGeneratingDraft] = useState(false)
  const [sendNow, setSendNow] = useState(true)
  const [noteType, setNoteType] = useState('S')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const textRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    let active = true
    setContextLoading(true)
    setContextError('')
    getSmsContext(companyKey).then(data => {
      if (!active) return
      if (data.recipients?.length) setRecipients(data.recipients)
      if (data.context) setCtx(data.context)
      if (!data.recipients?.find(r => r.gsm === initialGsm) && data.recipients?.length) {
        setTo(data.recipients[0].gsm)
      }
    }).catch((e: unknown) => {
      if (active) setContextError(e instanceof Error ? e.message : 'Nepodařilo se načíst údaje pro šablony.')
    }).finally(() => {
      if (active) setContextLoading(false)
    })
    return () => { active = false }
  }, [companyKey, initialGsm])

  useEffect(() => {
    let active = true
    getSmsTemplates().then(data => {
      if (active) setTemplates(data)
    }).catch((e: unknown) => {
      if (active) setTemplateError(e instanceof Error ? e.message : 'Nepodařilo se načíst SMS šablony.')
    }).finally(() => {
      if (active) setLoadingTemplates(false)
    })
    return () => { active = false }
  }, [])

  const handleTemplate = (tpl: SmsTemplate) => {
    const recipient = recipients.find(r => r.gsm === to)
    setText(applyCtx(tpl.text, withRecipientContext(ctx, recipient?.importance)))
    setNoteType(tpl.note_type)
    setTimeout(() => textRef.current?.focus(), 50)
  }

  const selectedTemplate = draftTemplates.find(t => t.id === selectedId)
  const dirty = JSON.stringify(draftTemplates) !== JSON.stringify(templates)
  const leaveEditor = () => {
    if (dirty && !window.confirm('Zahodit neuložené změny šablon?')) return
    setManaging(false)
    setTemplateError('')
  }
  const closeModal = () => {
    if (savingTemplates) return
    if (managing && dirty && !window.confirm('Zahodit neuložené změny šablon?')) return
    onClose()
  }
  const editTemplate = (field: 'label' | 'text' | 'note_type', value: string) => {
    setDraftTemplates(previous => previous.map(t => t.id === selectedId ? { ...t, [field]: value } : t))
  }
  const handleSaveTemplates = async () => {
    if (draftTemplates.some(t => !t.label.trim() || t.note_type.trim().length !== 1)) {
      setTemplateError('Každá šablona musí mít název a jeden znak typu poznámky.')
      return
    }
    setSavingTemplates(true)
    setTemplateError('')
    try {
      const saved = draftTemplates.map(t => ({ ...t, label: t.label.trim() }))
      await saveSmsTemplates(saved)
      setTemplates(saved)
      setDraftTemplates(saved)
      setManaging(false)
    } catch (e: unknown) {
      setTemplateError(e instanceof Error ? e.message : 'Nepodařilo se uložit SMS šablony.')
    } finally {
      setSavingTemplates(false)
    }
  }

  const handleSend = async () => {
    if (!text.trim() || !to) return
    setSending(true)
    setError('')
    try {
      await sendSms({
        company_key: Number(companyKey),
        to,
        text: stripDiacritics(text),
        send_immediately: sendNow,
        note_type: noteType,
        note_text: text.slice(0, 80),
      })
      setSent(true)
      setTimeout(onClose, 1200)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSending(false)
    }
  }

  const stripped = stripDiacritics(text)
  const charCount = stripped.length

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={closeModal}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        {/* Hlavička */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <div className="flex items-center gap-2 text-gray-800 font-semibold">
            <svg className="w-5 h-5 text-teal-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            Odeslat SMS
          </div>
          <div className="flex gap-1 text-sm">
            <button onClick={() => { if (!managing) setTab('templates') }}
              className={`px-3 py-1 rounded-lg transition-colors ${tab === 'templates' ? 'bg-teal-600 text-white' : 'text-gray-500 hover:bg-gray-100'}`}>
              Šablony
            </button>
            <button disabled={managing} onClick={() => setTab('ai')}
              className={`px-3 py-1 rounded-lg transition-colors ${tab === 'ai' ? 'bg-violet-600 text-white' : 'text-gray-500 hover:bg-gray-100'}`}>
              AI
            </button>
          </div>
          <button onClick={closeModal} disabled={savingTemplates} className="text-gray-400 hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {managing ? (
          <>
            <fieldset disabled={savingTemplates} className="px-5 py-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-gray-700">SMS šablony</h3>
                <button onClick={() => {
                  const template: SmsTemplate = { id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, label: 'Nový vzor', text: '', note_type: 'S' }
                  setDraftTemplates(previous => [...previous, template])
                  setSelectedId(template.id)
                }} className="text-xs font-medium text-teal-700 hover:underline">+ Přidat nový vzor</button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {draftTemplates.map(t => (
                  <button key={t.id} onClick={() => setSelectedId(t.id)}
                    className={`px-2.5 py-1 text-xs border rounded-lg ${selectedId === t.id ? 'bg-teal-50 border-teal-400 text-teal-700' : 'border-gray-300 hover:bg-gray-50'}`}>
                    {t.label || '(bez názvu)'}
                  </button>
                ))}
              </div>
              {selectedTemplate ? (
                <div className="space-y-3">
                  <label className="block text-xs font-medium text-gray-500">Název
                    <input className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-500"
                      maxLength={200} value={selectedTemplate.label} onChange={e => editTemplate('label', e.target.value)} />
                  </label>
                  <label className="block text-xs font-medium text-gray-500">Typ poznámky
                    <input className="mt-1 w-24 border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-500"
                      maxLength={1} value={selectedTemplate.note_type} onChange={e => editTemplate('note_type', e.target.value)} />
                  </label>
                  <label className="block text-xs font-medium text-gray-500">Text šablony
                    <textarea rows={6} maxLength={10000} className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-500 resize-y font-mono"
                      value={selectedTemplate.text} onChange={e => editTemplate('text', e.target.value)} />
                  </label>
                  <p className="text-xs text-gray-400">Proměnné: &lt;+acc_sex+&gt; a &lt;+acc_name+&gt; pro oslovení vybraného příjemce, &lt;+company+&gt; nebo &lt;+claim_invoice+&gt;.</p>
                  <button onClick={() => {
                    if (window.confirm(`Opravdu chcete smazat vzor „${selectedTemplate.label}“?`)) {
                      setDraftTemplates(previous => previous.filter(t => t.id !== selectedTemplate.id))
                      setSelectedId(null)
                    }
                  }} className="px-3 py-2 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50">Smazat tento vzor</button>
                </div>
              ) : <p className="text-sm text-gray-400">Vyberte vzor ze seznamu nebo přidejte nový.</p>}
              {templateError && <p role="alert" className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{templateError}</p>}
            </fieldset>
            <div className="flex justify-end gap-2 px-5 py-4 border-t border-gray-100">
              <button onClick={leaveEditor} disabled={savingTemplates} className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50">Zpět k šablonám</button>
              <button onClick={handleSaveTemplates} disabled={savingTemplates}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50">
                {savingTemplates && <Spinner size={4} />} Uložit vzory
              </button>
            </div>
          </>
        ) : (
        <>
        <div className="px-5 py-4 space-y-4">
          {/* Příjemce */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Příjemce</label>
            {recipients.length > 1 ? (
              <select className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-500"
                value={to} onChange={e => setTo(e.target.value)}>
                {recipients.map(r => (
                  <option key={r.gsm} value={r.gsm}>{r.label}</option>
                ))}
              </select>
            ) : (
              <div className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 bg-gray-50">
                {recipients[0]?.label ?? to}
              </div>
            )}
          </div>

          {tab === 'templates' ? (
            <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block text-xs font-medium text-gray-500">Šablona</label>
              <button disabled={loadingTemplates || !!templateError} onClick={() => {
                setDraftTemplates(templates.map(t => ({ ...t })))
                setSelectedId(null)
                setManaging(true)
              }} className="px-3 py-1.5 text-xs font-medium text-teal-700 border border-teal-200 rounded-lg bg-teal-50 hover:bg-teal-100 disabled:opacity-50">
                Upravit / přidat šablony
              </button>
            </div>
            {loadingTemplates && <p className="text-xs text-gray-400">Načítání šablon…</p>}
            {templateError && <p role="alert" className="text-xs text-red-600">{templateError}</p>}
            {contextError && <p role="alert" className="text-xs text-red-600">Nepodařilo se načíst údaje pro šablony: {contextError}</p>}
            <div className="flex flex-wrap gap-1.5">
              {templates.map(tpl => (
                <button key={tpl.id} disabled={contextLoading || !!contextError} onClick={() => handleTemplate(tpl)}
                  className="px-2.5 py-1 text-xs border border-gray-300 rounded-lg hover:bg-teal-50 hover:border-teal-400 hover:text-teal-700 transition-colors disabled:opacity-50">
                  {tpl.label}
                </button>
              ))}
            </div>
            </div>
          ) : (
            <AiCorrespondencePanel
              companyKey={companyKey}
              channel="sms"
              recipient={to}
              onDraft={(draft, type) => {
                setText(draft.message)
                setNoteType(type)
              }}
              onGeneratingChange={setGeneratingDraft}
            />
          )}

          {/* Zpráva */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-gray-500">Zpráva</label>
              <span className={`text-xs font-mono ${charCount > 160 ? 'text-red-500' : 'text-gray-400'}`}>
                {charCount} / 160
              </span>
            </div>
            <textarea ref={textRef} rows={5}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-500 resize-none font-mono"
              value={text} onChange={e => setText(e.target.value)}
              placeholder="Text zprávy (bez českých znaků)..." />
            {charCount > 0 && stripped !== text && (
              <p className="text-xs text-amber-500 mt-1">Diakritika bude automaticky převedena.</p>
            )}
          </div>

          {/* Odeslat ihned */}
          <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
            <input type="checkbox" checked={sendNow} onChange={e => setSendNow(e.target.checked)}
              className="w-4 h-4 accent-teal-600" />
            <span className="text-gray-700">Odeslat ihned</span>
            {!sendNow && <span className="text-xs text-gray-400">(uloží do poznámek)</span>}
          </label>

          {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          {sent && <p className="text-sm text-teal-700 bg-teal-50 rounded-lg px-3 py-2">SMS odeslána.</p>}
        </div>

        {/* Akce */}
        <div className="flex justify-end gap-2 px-5 py-4 border-t border-gray-100">
          <button onClick={closeModal}
            className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">
            Zrušit
          </button>
          <button onClick={handleSend} disabled={sending || generatingDraft || sent || !text.trim() || !to}
            className="flex items-center gap-2 px-4 py-2 text-sm bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50 transition-colors">
            {sending ? <Spinner size={4} /> : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            )}
            Odeslat
          </button>
        </div>
        </>
        )}
      </div>
    </div>
  )
}
