const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '/api'

// Pokud API_BASE je proxy (proxy.php), sestavíme URL jako ?path=/auth/login
// Jinak normálně: /api/auth/login
const buildUrl = (path: string) =>
  API_BASE.includes('proxy.php')
    ? `${API_BASE}?path=${encodeURIComponent(path)}`
    : API_BASE + path

const getToken = () => localStorage.getItem('token') ?? ''

const h = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${getToken()}`,
})

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const r = await fetch(buildUrl(url), { headers: h(), ...options })
  if (r.status === 401) {
    localStorage.removeItem('token')
    window.location.hash = '#/login'
    throw new Error('Unauthorized')
  }
  if (!r.ok) {
    const text = await r.text()
    let msg = text
    try { msg = JSON.parse(text).error ?? text } catch {}
    throw new Error(msg)
  }
  return r.json()
}

const get = <T>(url: string) => request<T>(url)
const post = <T>(url: string, body: unknown) =>
  request<T>(url, { method: 'POST', body: JSON.stringify(body) })
const put = <T>(url: string, body: unknown) =>
  request<T>(url, { method: 'PUT', body: JSON.stringify(body) })
const patch = <T>(url: string, body: unknown) =>
  request<T>(url, { method: 'PATCH', body: JSON.stringify(body) })
const del = <T>(url: string) => request<T>(url, { method: 'DELETE' })

// ── Auth ─────────────────────────────────────────────────────────────────────

export const login = (username: string, password: string) =>
  post<{ token: string; user: any }>('/auth/login', { username, password })

export const getMe = () => get<any>('/auth/me')

// ── Search ───────────────────────────────────────────────────────────────────

export const getSearchMeta = () => get<{ tariffs: any[]; branches: any[] }>('/search/meta')

export const search = (params: Record<string, string | number | undefined>) => {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, String(v))
  }
  return get<{ total: number; limit: number; offset: number; data: any[] }>(`/search?${qs}`)
}

// Export všech záznamů odpovídajících filtru do XLSX
// (stejné parametry jako search(), bez limit/offset/order)
export const exportXlsx = async (params: Record<string, string | number | undefined>): Promise<Blob> => {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, String(v))
  }
  const r = await fetch(buildUrl(`/search/export?${qs}`), { headers: h() })
  if (r.status === 401) {
    localStorage.removeItem('token')
    window.location.hash = '#/login'
    throw new Error('Unauthorized')
  }
  if (!r.ok) {
    let msg = 'Export selhal'
    try { msg = (await r.json()).error ?? msg } catch {}
    throw new Error(msg)
  }
  return r.blob()
}

// ── Statistics ────────────────────────────────────────────────────────────────

export const getStatsOverview = () => get<any>('/statistics/overview')
export const getStatsInvoicesMonthly = (year?: number) =>
  get<any[]>(`/statistics/invoices-monthly${year ? `?year=${year}` : ''}`)
export const getStatsContractsMonthly = (year?: number) =>
  get<any[]>(`/statistics/contracts-monthly${year ? `?year=${year}` : ''}`)
export const getStatsClaims = () => get<any[]>('/statistics/claims')
export const getStatsExpiredAccess = () => get<any[]>('/statistics/expired-access')
export const getStatsOverdueCompanies = (region?: string) =>
  get<any[]>(`/statistics/overdue-companies${region ? `?region=${encodeURIComponent(region)}` : ''}`)
export const getStatsDiaryByOwner = () => get<any[]>('/statistics/diary-by-owner')
export const getStatsLentMonthly = () => get<any[]>('/statistics/lent-monthly')
export const getStatsOrdersMonthly = () => get<any[]>('/statistics/orders-monthly')
export const getStatsLentAccessStats = () => get<any>('/statistics/lent-access-stats')
export const getStatsShowMonthly = () => get<any[]>('/statistics/show-monthly')
export const getStatsShowCompanies = (month?: string, status?: 'active' | 'inactive') => {
  const p = new URLSearchParams()
  if (month) p.set('month', month)
  if (status) p.set('status', status)
  return get<any[]>(`/statistics/show-companies${p.toString() ? `?${p}` : ''}`)
}
export interface LentCompany {
  company_key: string | number
  id: string | null
  company: string
  city: string | null
  country: string | null
  tariff: string | null
  month: string
  prog_lent_date: string
  admittance_date: string | null
  active: boolean | null
  show_date: string | null
  login_count: number
  active_days: number
  last_login: string | null
  obligation_count: number
  order_count: number
  scheduled_report_count: number
  total_scheduled_report_count: number
}
export const deleteCompanyReports = (companyKey: string) =>
  del<{ success: true; deleted_count: number }>(`/queries/reports-schedule/${encodeURIComponent(companyKey)}`)

export const getStatsLentCompanies = (params: { status?: 'active' | 'inactive'; month?: string; trial?: boolean; tariff_group?: 'trial' | 'demo' | 'other'; free_offer?: 'with' | 'without' } = {}) => {
  const p = new URLSearchParams()
  if (params.status)            p.set('status', params.status)
  if (params.month)             p.set('month', params.month)
  if (params.trial !== undefined) p.set('trial', String(params.trial))
  if (params.tariff_group)      p.set('tariff_group', params.tariff_group)
  if (params.free_offer)        p.set('free_offer', params.free_offer)
  return get<LentCompany[]>(`/statistics/lent-companies?${p}`)
}
export const getStatsOrderBaseMonthly   = () => get<any[]>('/statistics/order-base-monthly')
export const getStatsInvoiceBaseMonthly = () => get<any[]>('/statistics/invoice-base-monthly')
export const getDiaryUpcoming = (initials: string) =>
  get<any>(`/diary?owner=${encodeURIComponent(initials)}&days=14`)
export const getDiaryWindow = (owner: string, date: string, days: number) =>
  get<any>(`/diary?owner=${encodeURIComponent(owner)}&date=${date}&days=${days}`)
export const getDiaryEmployees = () => get<string[]>('/diary/employees')
export type NotesFilters = {
  from?: string
  to?: string
  creator?: string
  type?: string
}

export type NoteSearchRow = {
  note_key: number
  company_key: string | null
  company_id: string | null
  company: string | null
  creator: string | null
  creation_date: string | null
  type: string | null
  text: string | null
}

export const searchNotes = (filters: NotesFilters, offset = 0) => {
  const params = new URLSearchParams({ offset: String(offset) })
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value)
  }
  return get<{ total: number; limit: number; offset: number; data: NoteSearchRow[] }>(`/notes?${params}`)
}
export const completeDiaryEntry = (id: number, completed: boolean) =>
  patch<{ success: boolean }>(`/diary/${id}/complete`, { completed })
export const createDiaryEntry = (body: { owner: string; company_key: number; time: string; text: string }) =>
  post<{ diary_key: number }>('/diary', body)
export const updateDiaryEntry = (id: number, text: string, time?: string) =>
  put<{ success: boolean }>(`/diary/${id}`, { text, ...(time ? { time } : {}) })

// ── Google Calendar ───────────────────────────────────────────────────────────
export const getGcalStatus = () => get<{ connected: boolean }>('/gcal/status')
export const getGcalAuthUrl = () => get<{ url: string }>('/gcal/auth-url')
export const disconnectGcal = () => del<{ success: boolean }>('/gcal/disconnect')
export const getGcalEvents = (date: string, days: number) =>
  get<{ connected: boolean; items: any[] }>(`/gcal/events?date=${date}&days=${days}`)

// ── Companies ─────────────────────────────────────────────────────────────────

export const getCompany = (id: string) => get<any>(`/companies/${id}`)
export const getCompanySummary = (id: string) => get<any>(`/companies/${id}/summary`)
export const updateCompany = (id: string, body: Record<string, any>) => put<any>(`/companies/${id}`, body)
export const updateServices = (id: string, body: Record<string, any>) => put<any>(`/companies/${id}/services`, body)
export const updateInvoiceAddress = (id: string, body: Record<string, any>) =>
  put<any>(`/companies/${id}/invoice-address`, body)
export const deleteCompany = (id: string) => del<{ ok: true }>(`/companies/${id}`)
export const generateCompanyId = (id: string) => post<{ success: boolean; id: string }>(`/companies/${id}/generate-id`, {})
export const removeCompanyId = (id: string) => del<{ success: boolean }>(`/companies/${id}/id`)

// contacts
export const getContacts = (id: string) => get<{ persons: any[]; contacts: any[]; userAccounts: any[] }>(`/companies/${id}/contacts`)
export const addPerson = (id: string, body: Record<string, any>) => post<any>(`/companies/${id}/contacts/persons`, body)
export const updatePerson = (id: string, pid: string, body: Record<string, any>) =>
  put<any>(`/companies/${id}/contacts/persons/${pid}`, body)
export const deletePerson = (id: string, pid: string) => del<any>(`/companies/${id}/contacts/persons/${pid}`)
export const addContact = (id: string, body: Record<string, any>) => post<any>(`/companies/${id}/contacts`, body)
export const updateContact = (id: string, cid: string, body: Record<string, any>) =>
  put<any>(`/companies/${id}/contacts/${cid}`, body)
export const deleteContact = (id: string, cid: string) => del<any>(`/companies/${id}/contacts/${cid}`)
export const upsertUserAccount = (id: string, body: Record<string, any>) => put<any>(`/companies/${id}/user-account`, body)

// invoices
export const getInvoices = (id: string, offset = 0, limit = 10) =>
  get<{ total: number; base_sum: number; data: any[] }>(`/companies/${id}/invoices?limit=${limit}&offset=${offset}`)

export const getInvoicingList = (params: {
  year?: number; company_key?: string; number?: string; date_from?: string; date_to?: string
  series?: string; settled?: string; proforma?: 'true' | 'false'; limit?: number; offset?: number
} = {}) => {
  const p = new URLSearchParams()
  if (params.year)        p.set('year', String(params.year))
  if (params.company_key) p.set('company_key', params.company_key)
  if (params.number)      p.set('number', params.number)
  if (params.date_from)   p.set('date_from', params.date_from)
  if (params.date_to)     p.set('date_to', params.date_to)
  if (params.series)      p.set('series', params.series)
  if (params.settled)     p.set('settled', params.settled)
  if (params.proforma)    p.set('proforma', params.proforma)
  if (params.limit)       p.set('limit', String(params.limit))
  if (params.offset)      p.set('offset', String(params.offset))
  return get<{ total: number; limit: number; offset: number; data: any[] }>(`/invoicing?${p}`)
}
export const getUnpaidInvoicesCount = (companyKey: string) =>
  get<{ count: number }>(`/companies/${companyKey}/invoices/count-unpaid`)
export const getInvoiceDetail = (id: string) => get<any>(`/invoicing/${id}`)
// type: 'U' = Účetní, 'S' = Servis, 'E' = osobní e-mail; person_name = jméno kontaktní osoby (pokud existuje)
export type InvoiceEmailContact = { value: string; type: string; person_name?: string | null }
export const getInvoiceEmailContacts = (id: string) =>
  get<InvoiceEmailContact[]>(`/invoicing/${id}/email-contacts`)
export const sendInvoiceEmail = (id: string, body: { to: string; cc?: string; subject: string; body: string }) =>
  post<{ ok: boolean }>(`/invoicing/${id}/send-email`, body)
export const settleInvoice = (id: string, date?: string) =>
  put<{ success: boolean }>(`/invoicing/${id}/settle`, { date })
export const cancelInvoice = (id: string) =>
  put<{ success: boolean }>(`/invoicing/${id}/cancel`, {})
export const deleteInvoice = (id: string) =>
  del<{ success: boolean }>(`/invoicing/${id}`)
export const getInvoicingMeta = () =>
  get<{ series: Record<string, string>; payment_methods: Record<string, string> }>('/invoicing/meta')
export const getInvoicingServices = () => get<any[]>('/invoicing/services')
export const getCnbRate = (code: string) => get<{ code: string; rate: number; date: string }>(`/invoicing/cnb-rate/${code}`)
export const updateInvoice = (id: string, body: any) => put<any>(`/invoicing/${id}`, body)
export const createInvoiceSingle = (body: any) => post<any>('/invoicing/create', body)

export const downloadInvoicePdf = async (id: string): Promise<Blob> => {
  const r = await fetch(buildUrl(`/invoicing/${id}/pdf`), { headers: h() })
  if (!r.ok) throw new Error('PDF se nepodařilo vygenerovat')
  return r.blob()
}

// vehicles
export const getVehicles = (id: string) => get<any[]>(`/companies/${id}/vehicles`)
export type CityOption = { city_key: number; name: string; zip: string; country: string }
export const searchCities = (q: string) =>
  get<CityOption[]>(`/offers/cities?q=${encodeURIComponent(q)}`)

export const addVehicle = (id: string, body: Record<string, any>) => post<any>(`/companies/${id}/vehicles`, body)
export const updateVehicle = (id: string, vid: string, body: Record<string, any>) =>
  put<any>(`/companies/${id}/vehicles/${vid}`, body)
export const deleteVehicle = (id: string, vid: string) =>
  del<any>(`/companies/${id}/vehicles/${vid}`)

// drivers
export const getDrivers = (id: string) => get<any[]>(`/companies/${id}/drivers`)
export const addDriver = (id: string, body: Record<string, any>) => post<any>(`/companies/${id}/drivers`, body)
export const updateDriver = (id: string, did: string, body: Record<string, any>) =>
  put<any>(`/companies/${id}/drivers/${did}`, body)
export const deleteDriver = (id: string, did: string) => del<any>(`/companies/${id}/drivers/${did}`)

// simcards
export const getSimcards = (id: string) => get<any[]>(`/companies/${id}/simcards`)
export const getSimcardTariffs = (id: string) => get<any[]>(`/companies/${id}/simcard-tariffs`)
export const addSimcard = (id: string, body: Record<string, any>) => post<any>(`/companies/${id}/simcards`, body)
export const updateSimcard = (id: string, imsi: string, body: Record<string, any>) =>
  put<any>(`/companies/${id}/simcards/${encodeURIComponent(imsi)}`, body)
export const deleteSimcard = (id: string, imsi: string) =>
  del<any>(`/companies/${id}/simcards/${encodeURIComponent(imsi)}`)
export const getSimcardUploadLog = (id: string, imsi: string) =>
  get<any[]>(`/companies/${id}/simcards/${encodeURIComponent(imsi)}/upload-log`)
export const getSimcardServiceData = (id: string, imsi: string) =>
  get<any[]>(`/companies/${id}/simcards/${encodeURIComponent(imsi)}/service-data`)

// access
export const extendAccess = (id: string, months: number) =>
  post<{ admittance_date: string }>(`/companies/${id}/extend-access`, { months })

// notes
export const getNotes = (id: string, years?: number) =>
  get<any[]>(`/companies/${id}/notes${years ? `?years=${years}` : ''}`)
export const addNote = (id: string, body: Record<string, any>) => post<any>(`/companies/${id}/notes`, body)
export const updateNote = (id: string, nid: string, body: Record<string, any>) =>
  put<any>(`/companies/${id}/notes/${nid}`, body)
export const deleteNote = (id: string, nid: string) => del<any>(`/companies/${id}/notes/${nid}`)

// online log
export interface OnlineLog {
  row_id: string
  action: string | null
  time: string
  detail: string | null
}
export const getOnlineLog = (id: string) => get<OnlineLog[]>(`/companies/${id}/online-log`)
export const deleteOnlineLog = (id: string, rowId: string) =>
  del<{ success: boolean; deleted_count: number }>(`/companies/${id}/online-log/${encodeURIComponent(rowId)}`)

export const getImpersonateUrl = (id: string, type: string, username: string) =>
  get<{ url: string }>(`/companies/${id}/impersonate?type=${encodeURIComponent(type)}&username=${encodeURIComponent(username)}`)

// diary
export const getDiary = (companyKey: string) =>
  get<{ data: any[] }>(`/diary?company_key=${companyKey}&limit=100`)

// ── SMS ───────────────────────────────────────────────────────────────────────

export type SmsTemplate = { id: string; label: string; text: string; note_type: string }
export const getSmsTemplates = () => get<SmsTemplate[]>('/send-sms/templates')
export const saveSmsTemplates = (templates: SmsTemplate[]) => put<{ success: boolean }>('/send-sms/templates', templates)
export const getSmsContext = (companyKey: string) => get<{
  context: Record<string, string>
  recipients: { label: string; gsm: string; importance: number }[]
}>(`/send-sms/context/${companyKey}`)
export const sendSms = (body: {
  company_key: number; to: string; text: string
  send_immediately: boolean; note_type: string; note_text: string
}) => post<{ success: boolean; sms_id: number }>('/send-sms/send', body)

export const getMailContext = (companyKey: string) =>
  get<{ context: Record<string, string>; recipients: { label: string; email: string }[]; senders: Record<string, { name: string; email: string }> }>(`/send-mail/context/${companyKey}`)
export const AI_CORRESPONDENCE_MODELS = [
  { id: 'gpt-6-luna', label: 'GPT-6 Luna — úsporný' },
  { id: 'gpt-6.1-sol', label: 'GPT-6.1 Sol — pokročilý' },
  { id: 'gpt-6-astra', label: 'GPT-6 Astra — nejvýkonnější' },
] as const
export type AiCorrespondenceModel = typeof AI_CORRESPONDENCE_MODELS[number]['id']

export const AI_CORRESPONDENCE_DATA_SOURCES = [
  { id: 'notes', label: 'Posledních 10 poznámek firmy' },
  { id: 'connection_log', label: 'Posledních 20 přihlášení / záznamů Online' },
  { id: 'issued_invoices', label: 'Posledních 10 faktur vystavených firmě' },
  { id: 'new_activity', label: 'Nové zakázky, objednávky a faktury za 7 dní' },
] as const
export type AiCorrespondenceDataSource = typeof AI_CORRESPONDENCE_DATA_SOURCES[number]['id']
export interface AiCorrespondenceType {
  id: string
  name: string
  subject?: string
  prompt: string
  dataSources: AiCorrespondenceDataSource[]
  note_type: string
}

const AI_MODEL_STORAGE_KEY = 'aiCorrespondenceModel'
export const getAiCorrespondenceModel = (): AiCorrespondenceModel => {
  const saved = localStorage.getItem(AI_MODEL_STORAGE_KEY)
  return AI_CORRESPONDENCE_MODELS.find(model => model.id === saved)?.id ?? AI_CORRESPONDENCE_MODELS[0].id
}
export const saveAiCorrespondenceModel = (model: AiCorrespondenceModel) =>
  localStorage.setItem(AI_MODEL_STORAGE_KEY, model)

export const getAiCorrespondenceTypes = (channel: 'email' | 'sms' | 'letter') =>
  get<AiCorrespondenceType[]>(`/ai-correspondence/types?channel=${channel}`)
export const saveAiCorrespondenceTypes = (channel: 'email' | 'sms' | 'letter', types: AiCorrespondenceType[]) =>
  put<{ success: boolean }>(`/ai-correspondence/types?channel=${channel}`, types)

export interface LetterImage {
  id: string
  name: string
  file: string
  description: string
}
export interface LetterIllustration {
  id: string
  caption: string
}
export interface CorrespondenceDraft {
  subject?: string
  message: string
  illustrations?: LetterIllustration[]
}
export const getLetterImages = () => get<LetterImage[]>('/ai-correspondence/letter-images')
export const getLetterImageContent = (path: string) => get<{ dataUrl: string }>(path)
export const uploadLetterImage = (filename: string, description: string, dataUrl: string) =>
  put<{ image: LetterImage; replaced: boolean }>('/ai-correspondence/letter-images', { filename, description, dataUrl })

export const generateCorrespondenceDraft = (body: {
  company_key: number
  channel: 'email' | 'sms' | 'letter'
  recipient: string
  type_id: string
  model: AiCorrespondenceModel
}) => post<CorrespondenceDraft>('/ai-correspondence/draft', body)
export const sendMail = (body: {
  company_key: number; to: string; sender: string
  subject: string; message: string
  bcc?: boolean; bcc_email?: string
  note_type: string; note_text: string
  ctx?: Record<string, string>
}) => post<{ success: boolean }>('/send-mail/send', body)
export const getEmailTemplates = () => get<any[]>('/send-mail/templates')
export const saveEmailTemplates = (templates: any[]) => put<{ success: boolean }>('/send-mail/templates', templates)

// ── Workers ───────────────────────────────────────────────────────────────────

export const listWorkers = () => get<any[]>('/workers')
export const getWorker = (initials: string) => get<any>(`/workers/${encodeURIComponent(initials)}`)

// ── Bank ──────────────────────────────────────────────────────────────────────

export const getBankStatements = () => get<any[]>('/bank/statements')
export const deleteBankStatement = (id: number) => del<any>(`/bank/statements/${id}`)

export const getBankTransactions = (params: {
  unmatched?: boolean
  credit_debit?: string
  date_from?: string
  date_to?: string
  vs?: string
  statement_id?: number
  limit?: number
  offset?: number
}) => {
  const q = new URLSearchParams()
  if (params.unmatched)    q.set('unmatched', 'true')
  if (params.credit_debit) q.set('credit_debit', params.credit_debit)
  if (params.date_from)    q.set('date_from', params.date_from)
  if (params.date_to)      q.set('date_to', params.date_to)
  if (params.vs)           q.set('vs', params.vs)
  if (params.statement_id) q.set('statement_id', String(params.statement_id))
  q.set('limit',  String(params.limit  ?? 50))
  q.set('offset', String(params.offset ?? 0))
  return get<any[]>(`/bank/transactions?${q}`)
}

export const matchBankTransaction = (txId: number, invoiceKey: number, isProforma = false) =>
  post<any>(`/bank/transactions/${txId}/match`, isProforma ? { company_key: invoiceKey } : { invoice_key: invoiceKey })

export const unmatchBankTransaction = (txId: number) =>
  del<any>(`/bank/transactions/${txId}/match`)

export const searchBankInvoices = (q: string, amount?: number, proforma?: boolean) => {
  const params = new URLSearchParams({ q })
  if (amount != null) params.set('amount', String(amount))
  if (proforma) params.set('proforma', 'true')
  return get<any[]>(`/bank/invoices-search?${params}`)
}

export const uploadBankXml = (files: FileList | File[]) => {
  const form = new FormData()
  Array.from(files).forEach(f => form.append('files', f))
  return fetch(buildUrl('/bank/upload-xml'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${getToken()}` },
    body: form,
  }).then(async r => {
    if (!r.ok) { const t = await r.text(); throw new Error(JSON.parse(t).error ?? t) }
    return r.json() as Promise<{ imported: number; skipped: number; errors: string[] }>
  })
}


// ── Queries ───────────────────────────────────────────────────────────────────

export type ReportsScheduleRow = {
  schedule_id: number
  company_key: number
  type: string
  title: string | null
  emails: string[] | null
  schedule_day: number[] | null
  schedule_month: number[] | null
  schedule_weekday: number[] | null
  created_time: string | null
  generated_time: string | null
  generation_duration: number | null
  generation_error: string | null
  period_from: string | null
  period_to: string | null
  one_time: boolean | null
  updated_time: string | null
  generation_started: string | null
  drv_keys: number[] | null
  script_input: unknown | null
}

export const getReportsSchedule = (params: { company_key?: string; type?: string; one_time?: string; limit?: number; offset?: number } = {}) => {
  const p = new URLSearchParams()
  if (params.company_key) p.set('company_key', params.company_key)
  if (params.type) p.set('type', params.type)
  if (params.one_time) p.set('one_time', params.one_time)
  if (params.limit) p.set('limit', String(params.limit))
  if (params.offset) p.set('offset', String(params.offset))
  return get<ReportsScheduleRow[]>(`/queries/reports-schedule${p.toString() ? '?' + p : ''}`)
}

export type AiPromptRow = {
  prompt_id: number
  company_key: number | null
  tin: string | null
  company_name: string | null
  type: string | null
  prompt: string | null
  updated_time: string | null
}

export const getAiPrompt = (params: { company_key?: string; type?: string; limit?: number } = {}) => {
  const p = new URLSearchParams()
  if (params.company_key) p.set('company_key', params.company_key)
  if (params.type) p.set('type', params.type)
  if (params.limit) p.set('limit', String(params.limit))
  return get<AiPromptRow[]>(`/queries/ai-prompt${p.toString() ? '?' + p : ''}`)
}

export type AddressBookNoCompanyRow = {
  book_key: number | null
  company_key: number | null
  company: string | null
  street: string | null
  city: string | null
  zip: string | null
  country: string | null
  cin: string | null
}

export const getAddressBookNoCompany = () =>
  get<AddressBookNoCompanyRow[]>('/queries/address-book-no-company')

export type TariffRow = { tariff: string; name: string }
export const getTariffs = () => get<TariffRow[]>('/queries/tariffs')

export const importAddressBookEntry = (data: {
  company: string; street: string; city: string; zip: string
  country: string; cin: string; region: string; tariff: string
}) => post<{ company_key: number }>('/queries/address-book-import', data)

export const banAddressBookEntry = (data: {
  company: string; street: string; city: string; zip: string; country: string; cin: string
}) => post<void>('/queries/address-book-ban', data)

export type OrsrResult = {
  name: string | null
  address: string | null
  court: string | null
  section: string | null
}

export const getOrsrLookup = (cin: string) =>
  get<OrsrResult>(`/queries/orsr-lookup/${encodeURIComponent(cin)}`)

export type ApiRequestsByCompanyRow = {
  company_key: number
  company: string
  autocomplete: number
  autocomplete_czk: number
  autocomplete_latest: number
  autocomplete_latest_czk: number
  directions: number
  directions_czk: number
  geocoding: number
  geocoding_czk: number
  here_route_cost: number
  here_route_cost_czk: number
  maps_javascript: number
  maps_javascript_czk: number
  openai_pdf: number
  openai_pdf_czk: number
  openai_asistent: number
  openai_asistent_czk: number
  timocom_radar: number
  timocom_radar_czk: number
  timocom_tabule: number
  timocom_tabule_czk: number
  timocom_asistent: number
  timocom_asistent_czk: number
  place_details: number
  place_details_czk: number
  tollguru_route_cost: number
  tollguru_route_cost_czk: number
  openai_disponent: number
  openai_disponent_czk: number
  occurrence_count: number
  total_czk: number
  usd_rate: number
}

export const getApiRequestsByCompany = (days?: number) =>
  get<ApiRequestsByCompanyRow[]>(`/queries/api-requests-by-company${days ? `?days=${days}` : ''}`)

export type SearchBResult = {
  match_type: 'company_key' | 'car_key' | 'spz' | 'imsi' | 'tm_tel' | 'account'
  company_key: number | null
  id: string | null
  company: string | null
  car_key: number | null
  spz: string | null
  sim_imsi: string | null
  phone: string | null
  account: string | null
  bank: string | null
}

export const searchB = (q: string) =>
  get<SearchBResult[]>(`/search/b?q=${encodeURIComponent(q)}`)

// ── GPS imports dashboard ────────────────────────────────────────────────────

export type ImportStatus = 'ok' | 'error' | 'stale' | 'suspended'

export type ImportServiceRow = {
  company_key: number
  company_id: string | null
  company_name: string | null
  orphan_company: boolean
  import_type: string
  import_name: string | null
  comp_id: string | null
  comp_name: string | null
  last_import_time: string | null
  last_error: string | null
  suspended_on: string | null
  newest_rec: string | null
  total_cars: number
  active_cars: number
  cars_with_error: number
  inactive_cars: number
  retired_cars: number
  silent_min: number
  gone_days: number
  no_gps: boolean
  status: ImportStatus
}

export type ImportCarStatus = 'ok' | 'error' | 'silent' | 'gone-from-vendor' | 'inactive' | 'retired'

export type ImportCarRow = {
  company_key: number
  import_type: string
  ext_id: string
  ext_name: string | null
  car_key: number | null
  spz: string | null
  vin: string | null
  inactive: boolean | null
  retired: boolean
  last_imported_rec_time: string | null
  last_car_import_time: string | null
  last_import_time: string | null
  last_error: string | null
  car_status: ImportCarStatus
}

export const getImports = () => get<ImportServiceRow[]>('/imports')

export const getImportCars = (companyKey: number, importType: string) =>
  get<ImportCarRow[]>(`/imports/${companyKey}/${encodeURIComponent(importType)}/cars`)

export type OrderCheckFilters = {
  from: string
  to: string
  prefixGroup: 'all' | 'wood' | 'gps' | 'mm'
  companyKey?: string
  carKey?: string
}

export type OrderCheckEvent = {
  time: string
  type: 'L' | 'U'
  pos_gps: string | null
  order_number: string
  car_key: number | null
  spz: string | null
  company_key: number | null
  company: string | null
  city_name: string | null
  zip: string | null
  country: string | null
  driver_name: string | null
}

export type OrderCheckRow = {
  orderNumber: string
  carKey: number | null
  companyKey: number | null
  company: string | null
  spz: string | null
  driverName: string | null
  distance: number
  events: OrderCheckEvent[]
  coordinates: string[]
  sentFiles?: {
    company: string | null
    fileName: string | null
    createdTime: string | null
    sentTime: string | null
    confirmedTime: string | null
    sentTo: string | null
    sentManually: boolean | null
  }[]
}

export type OrderCheckOptions = {
  companies: { company_key: number; company: string }[]
  cars: { car_key: number; company_key: number; spz: string; company: string }[]
  destinations: {
    value: PrejimkaDestination
    prefixes: readonly string[]
    label: string
    email: string
  }[]
}

export const getOrderCheckOptions = () => get<OrderCheckOptions>('/truckmanager/order-check/options')

export const runOrderCheck = (filters: OrderCheckFilters) =>
  post<OrderCheckRow[]>('/truckmanager/order-check', filters)

export type PrejimkaCsvPreview = {
  orderNumber: string
  pointCount: number
  gps1: string
  gps2: string
}

export const preparePrejimkaCsv = (filters: OrderCheckFilters, orders: string[]) =>
  post<PrejimkaCsvPreview[]>('/truckmanager/order-check/prejimka-preview', { ...filters, orders })

export type PrejimkaDestination = 'prejimky' | 'gpsdata' | 'wood' | 'wamm'
export const sendPrejimkaCsv = (filters: OrderCheckFilters, preview: PrejimkaCsvPreview, destination: PrejimkaDestination, requestId: string) =>
  post<{ success: true; number: number }>('/truckmanager/order-check/prejimka-send', {
    ...filters, orderNumber: preview.orderNumber, gps1: preview.gps1, gps2: preview.gps2, destination, requestId,
  })

export const exportOrderCheck = async (filters: OrderCheckFilters): Promise<Blob> => {
  const r = await fetch(buildUrl('/truckmanager/order-check/export'), {
    method: 'POST',
    headers: h(),
    body: JSON.stringify(filters),
  })
  if (r.status === 401) {
    localStorage.removeItem('token')
    window.location.hash = '#/login'
    throw new Error('Unauthorized')
  }
  if (!r.ok) {
    let msg = 'Export selhal'
    try { msg = (await r.json()).error ?? msg } catch {}
    throw new Error(msg)
  }
  return r.blob()
}
