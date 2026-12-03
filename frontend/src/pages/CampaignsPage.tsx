import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Bot,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSpreadsheet,
  Loader2,
  Megaphone,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Square,
  Users,
  X,
} from 'lucide-react'
import api from '../lib/api'

type Organization = {
  id: number
  name: string
}

type Agent = {
  id: number
  name: string
  organization_id: number
  status: string
}

type Campaign = {
  id: number
  name: string
  organization_id: number
  agent_id: number
  status: string
  total_contacts: number
  processed_contacts: number
  successful_calls: number
  failed_calls: number
  started_at: string | null
  completed_at: string | null
  organization?: Organization
  agent?: Agent
}

type Contact = {
  id: number
  name: string | null
  phone_number: string
  status: string
  attempts: number
  duration_seconds: number
  failure_reason?: string | null
  called_at?: string | null
}

type Progress = {
  campaign_id: number
  name: string
  status: string
  total_contacts: number
  processed_contacts: number
  pending_contacts: number
  queued_contacts: number
  calling_contacts: number
  successful_calls: number
  failed_calls: number
  stopped_contacts: number
  completion_percentage: number
}

type Paginated<T> = {
  data: T[]
  current_page: number
  last_page: number
  total: number
}

const statusStyles: Record<string, string> = {
  draft: 'bg-slate-500/15 text-slate-300',
  queued: 'bg-amber-500/15 text-amber-300',
  running: 'bg-blue-500/15 text-blue-300',
  paused: 'bg-orange-500/15 text-orange-300',
  completed: 'bg-emerald-500/15 text-emerald-300',
  stopped: 'bg-rose-500/15 text-rose-300',
  pending: 'bg-slate-500/15 text-slate-300',
  calling: 'bg-blue-500/15 text-blue-300',
  failed: 'bg-rose-500/15 text-rose-300',
  no_answer: 'bg-orange-500/15 text-orange-300',
  busy: 'bg-amber-500/15 text-amber-300',
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${statusStyles[status] || statusStyles.draft}`}>
      {status.replace('_', ' ')}
    </span>
  )
}

function formatDate(value?: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleString()
}

function getError(error: any): string {
  return (
    error?.response?.data?.message ||
    Object.values(error?.response?.data?.errors || {})?.flat()?.[0] as string ||
    'Something went wrong. Please try again.'
  )
}

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [agents, setAgents] = useState<Agent[]>([])
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [contacts, setContacts] = useState<Contact[]>([])

  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [actionLoading, setActionLoading] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ current_page: 1, last_page: 1, total: 0 })

  const [contactSearch, setContactSearch] = useState('')
  const [contactStatus, setContactStatus] = useState('')
  const [contactPage, setContactPage] = useState(1)
  const [contactPagination, setContactPagination] = useState({ current_page: 1, last_page: 1, total: 0 })

  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({
    organization_id: '',
    agent_id: '',
    name: '',
  })
  const [csvFile, setCsvFile] = useState<File | null>(null)

  const loadCampaigns = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const response = await api.get<Paginated<Campaign>>('/campaigns', {
        params: {
          search: search || undefined,
          status: statusFilter || undefined,
          page,
          per_page: 10,
        },
      })

      setCampaigns(response.data.data)
      setPagination({
        current_page: response.data.current_page,
        last_page: response.data.last_page,
        total: response.data.total,
      })
    } catch (err) {
      setError(getError(err))
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, page])

  const loadOrganizations = useCallback(async () => {
    try {
      const response = await api.get('/organizations', {
        params: { per_page: 100 },
      })
      setOrganizations(response.data.data || [])
    } catch {
      setOrganizations([])
    }
  }, [])

  const loadAgents = useCallback(async (organizationId: string) => {
    if (!organizationId) {
      setAgents([])
      return
    }

    try {
      const response = await api.get('/agents', {
        params: {
          organization_id: organizationId,
          status: 'active',
          per_page: 100,
        },
      })
      setAgents(response.data.data || [])
    } catch {
      setAgents([])
    }
  }, [])

  const loadContacts = useCallback(async (campaignId: number, requestedPage = contactPage) => {
    try {
      const response = await api.get<Paginated<Contact>>(`/campaigns/${campaignId}/contacts`, {
        params: {
          search: contactSearch || undefined,
          status: contactStatus || undefined,
          page: requestedPage,
          per_page: 10,
        },
      })

      setContacts(response.data.data)
      setContactPagination({
        current_page: response.data.current_page,
        last_page: response.data.last_page,
        total: response.data.total,
      })
    } catch (err) {
      setError(getError(err))
    }
  }, [contactSearch, contactStatus, contactPage])

  const loadCampaignDetails = useCallback(async (campaign: Campaign) => {
    setDetailLoading(true)
    setError('')

    try {
      const [campaignResponse, progressResponse] = await Promise.all([
        api.get(`/campaigns/${campaign.id}`),
        api.get(`/campaigns/${campaign.id}/progress`),
      ])

      setSelectedCampaign(campaignResponse.data)
      setProgress(progressResponse.data)
      setContactPage(1)
      setContactSearch('')
      setContactStatus('')

      const contactsResponse = await api.get<Paginated<Contact>>(
        `/campaigns/${campaign.id}/contacts`,
        { params: { page: 1, per_page: 10 } }
      )

      setContacts(contactsResponse.data.data)
      setContactPagination({
        current_page: contactsResponse.data.current_page,
        last_page: contactsResponse.data.last_page,
        total: contactsResponse.data.total,
      })
    } catch (err) {
      setError(getError(err))
    } finally {
      setDetailLoading(false)
    }
  }, [])

  useEffect(() => {
    loadCampaigns()
  }, [loadCampaigns])

  useEffect(() => {
    loadOrganizations()
  }, [loadOrganizations])

  useEffect(() => {
    if (selectedCampaign) {
      loadContacts(selectedCampaign.id, contactPage)
    }
  }, [selectedCampaign?.id, contactPage, contactSearch, contactStatus, loadContacts])

  useEffect(() => {
    if (!selectedCampaign || selectedCampaign.status !== 'running') return

    const interval = window.setInterval(async () => {
      try {
        const response = await api.get(`/campaigns/${selectedCampaign.id}/progress`)
        setProgress(response.data)

        if (['completed', 'stopped', 'paused'].includes(response.data.status)) {
          setSelectedCampaign(current =>
            current ? { ...current, status: response.data.status } : current
          )
          loadCampaigns()
        }
      } catch {
        // Keep the last successfully loaded progress.
      }
    }, 5000)

    return () => window.clearInterval(interval)
  }, [selectedCampaign?.id, selectedCampaign?.status, loadCampaigns])

  useEffect(() => {
    if (!showCreate) return
    loadAgents(form.organization_id)
  }, [showCreate, form.organization_id, loadAgents])

  function openCreateModal() {
    setForm({ organization_id: '', agent_id: '', name: '' })
    setCsvFile(null)
    setAgents([])
    setError('')
    setNotice('')
    setShowCreate(true)
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!csvFile) {
      setError('Please select a CSV file.')
      return
    }

    const formData = new FormData()
    formData.append('organization_id', form.organization_id)
    formData.append('agent_id', form.agent_id)
    formData.append('name', form.name)
    formData.append('contacts', csvFile)

    setSaving(true)
    setError('')

    try {
      const response = await api.post('/campaigns', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })

      setShowCreate(false)
      setNotice(
        `Campaign created. ${response.data.imported_contacts} contacts imported; ${response.data.invalid_rows_skipped} invalid and ${response.data.duplicate_rows_skipped} duplicate rows skipped.`
      )
      setPage(1)
      setSelectedCampaign(null)
      setProgress(null)
      await loadCampaigns()
    } catch (err) {
      setError(getError(err))
    } finally {
      setSaving(false)
    }
  }

  async function runAction(action: 'start' | 'pause' | 'resume' | 'stop') {
    if (!selectedCampaign) return

    const confirmed = action === 'stop'
      ? window.confirm('Are you sure you want to stop this campaign?')
      : true

    if (!confirmed) return

    setActionLoading(action)
    setError('')
    setNotice('')

    try {
      const response = await api.post(`/campaigns/${selectedCampaign.id}/${action}`)
      setNotice(response.data.message || `Campaign ${action} successful.`)

      const [campaignResponse, progressResponse] = await Promise.all([
        api.get(`/campaigns/${selectedCampaign.id}`),
        api.get(`/campaigns/${selectedCampaign.id}/progress`),
      ])

      setSelectedCampaign(campaignResponse.data)
      setProgress(progressResponse.data)
      await loadCampaigns()
      await loadContacts(selectedCampaign.id, contactPage)
    } catch (err) {
      setError(getError(err))
    } finally {
      setActionLoading('')
    }
  }

  function closeDetails() {
    setSelectedCampaign(null)
    setProgress(null)
    setContacts([])
    setError('')
    setNotice('')
  }

  const progressPercent = progress?.completion_percentage ?? 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-500/15 text-blue-400">
              <Megaphone size={21} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Campaigns</h1>
              <p className="mt-1 text-sm text-[#8291a7]">
                Manage outbound calling campaigns and track progress
              </p>
            </div>
          </div>
        </div>

        {!selectedCampaign && (
          <button
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            <Plus size={17} />
            Create Campaign
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {error}
          <button onClick={() => setError('')} className="ml-auto">
            <X size={16} />
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="ml-auto">
            <X size={16} />
          </button>
        </div>
      )}

      {selectedCampaign ? (
        <div className="space-y-5">
          <button
            onClick={closeDetails}
            className="inline-flex items-center gap-2 text-sm text-[#9aa9bd] transition hover:text-white"
          >
            <ArrowLeft size={17} />
            Back to campaigns
          </button>

          {detailLoading ? (
            <div className="flex justify-center rounded-xl border border-[#243149] bg-[#111c2d] py-16">
              <Loader2 className="animate-spin text-blue-400" size={28} />
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-[#243149] bg-[#111c2d] p-5">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-xl font-bold text-white">{selectedCampaign.name}</h2>
                      <StatusBadge status={selectedCampaign.status} />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#8291a7]">
                      <span className="inline-flex items-center gap-2">
                        <Building2 size={15} />
                        {selectedCampaign.organization?.name || 'Organization'}
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <Bot size={15} />
                        {selectedCampaign.agent?.name || 'Agent'}
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <Clock size={15} />
                        Started: {formatDate(selectedCampaign.started_at)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {selectedCampaign.status === 'draft' && (
                      <ActionButton
                        label="Start"
                        icon={<Play size={15} />}
                        loading={actionLoading === 'start'}
                        onClick={() => runAction('start')}
                      />
                    )}
                    {selectedCampaign.status === 'running' && (
                      <ActionButton
                        label="Pause"
                        icon={<Pause size={15} />}
                        loading={actionLoading === 'pause'}
                        onClick={() => runAction('pause')}
                      />
                    )}
                    {selectedCampaign.status === 'paused' && (
                      <ActionButton
                        label="Resume"
                        icon={<Play size={15} />}
                        loading={actionLoading === 'resume'}
                        onClick={() => runAction('resume')}
                      />
                    )}
                    {['running', 'paused', 'queued'].includes(selectedCampaign.status) && (
                      <ActionButton
                        label="Stop"
                        icon={<Square size={14} />}
                        danger
                        loading={actionLoading === 'stop'}
                        onClick={() => runAction('stop')}
                      />
                    )}
                    <button
                      onClick={() => loadCampaignDetails(selectedCampaign)}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#30415b] px-3 py-2 text-sm text-[#c4d0df] hover:bg-[#1b2a40]"
                    >
                      <RefreshCw size={15} />
                      Refresh
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <MetricCard label="Total Contacts" value={progress?.total_contacts ?? selectedCampaign.total_contacts} icon={<Users size={18} />} />
                <MetricCard label="Processed" value={progress?.processed_contacts ?? selectedCampaign.processed_contacts} icon={<Activity size={18} />} />
                <MetricCard label="Successful Calls" value={progress?.successful_calls ?? selectedCampaign.successful_calls} icon={<CheckCircle2 size={18} />} />
                <MetricCard label="Failed Calls" value={progress?.failed_calls ?? selectedCampaign.failed_calls} icon={<AlertCircle size={18} />} />
              </div>

              <div className="rounded-xl border border-[#243149] bg-[#111c2d] p-5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold text-white">Campaign Progress</h3>
                  <span className="text-sm font-semibold text-blue-300">
                    {progressPercent.toFixed(2)}%
                  </span>
                </div>
                <div className="mt-4 h-3 overflow-hidden rounded-full bg-[#26364d]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all"
                    style={{ width: `${Math.min(100, progressPercent)}%` }}
                  />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <ProgressItem label="Pending" value={progress?.pending_contacts ?? 0} />
                  <ProgressItem label="Queued" value={progress?.queued_contacts ?? 0} />
                  <ProgressItem label="Calling" value={progress?.calling_contacts ?? 0} />
                  <ProgressItem label="Stopped" value={progress?.stopped_contacts ?? 0} />
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-[#243149] bg-[#111c2d]">
                <div className="flex flex-col justify-between gap-3 border-b border-[#243149] p-5 lg:flex-row lg:items-center">
                  <div>
                    <h3 className="font-semibold text-white">Campaign Contacts</h3>
                    <p className="mt-1 text-xs text-[#8291a7]">
                      {contactPagination.total} contacts in this campaign
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="relative">
                      <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8291a7]" />
                      <input
                        value={contactSearch}
                        onChange={event => {
                          setContactSearch(event.target.value)
                          setContactPage(1)
                        }}
                        placeholder="Search name or phone"
                        className="w-full rounded-lg border border-[#30415b] bg-[#0c1422] py-2 pl-9 pr-3 text-sm text-white outline-none focus:border-blue-500 sm:w-56"
                      />
                    </div>
                    <select
                      value={contactStatus}
                      onChange={event => {
                        setContactStatus(event.target.value)
                        setContactPage(1)
                      }}
                      className="rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
                    >
                      <option value="">All statuses</option>
                      {['pending', 'queued', 'calling', 'completed', 'failed', 'no_answer', 'busy', 'stopped'].map(status => (
                        <option key={status} value={status}>{status.replace('_', ' ')}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[800px] text-left text-sm">
                    <thead className="bg-[#162338] text-[11px] uppercase tracking-wide text-[#8291a7]">
                      <tr>
                        <th className="px-5 py-3">Contact</th>
                        <th className="px-5 py-3">Phone Number</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3">Attempts</th>
                        <th className="px-5 py-3">Duration</th>
                        <th className="px-5 py-3">Called At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#243149]">
                      {contacts.map(contact => (
                        <tr key={contact.id} className="text-[#c4d0df] hover:bg-[#17253a]">
                          <td className="px-5 py-3 font-medium text-white">{contact.name || '—'}</td>
                          <td className="px-5 py-3">{contact.phone_number}</td>
                          <td className="px-5 py-3"><StatusBadge status={contact.status} /></td>
                          <td className="px-5 py-3">{contact.attempts}</td>
                          <td className="px-5 py-3">{contact.duration_seconds}s</td>
                          <td className="px-5 py-3 text-xs text-[#8291a7]">{formatDate(contact.called_at)}</td>
                        </tr>
                      ))}
                      {contacts.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-5 py-10 text-center text-[#8291a7]">
                            No contacts found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  page={contactPagination.current_page}
                  lastPage={contactPagination.last_page}
                  total={contactPagination.total}
                  onChange={setContactPage}
                />
              </div>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <MetricCard label="Total Campaigns" value={pagination.total} icon={<Megaphone size={18} />} />
            <MetricCard label="Running Campaigns" value={campaigns.filter(c => c.status === 'running').length} icon={<Activity size={18} />} />
            <MetricCard label="Completed Campaigns" value={campaigns.filter(c => c.status === 'completed').length} icon={<CheckCircle2 size={18} />} />
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-[#243149] bg-[#111c2d] p-4 sm:flex-row">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8291a7]" />
              <input
                value={search}
                onChange={event => {
                  setSearch(event.target.value)
                  setPage(1)
                }}
                placeholder="Search campaigns..."
                className="w-full rounded-lg border border-[#30415b] bg-[#0c1422] py-2.5 pl-9 pr-3 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>
            <select
              value={statusFilter}
              onChange={event => {
                setStatusFilter(event.target.value)
                setPage(1)
              }}
              className="rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500"
            >
              <option value="">All statuses</option>
              {['draft', 'queued', 'running', 'paused', 'completed', 'stopped'].map(status => (
                <option key={status} value={status}>{status.replace('_', ' ')}</option>
              ))}
            </select>
            <button
              onClick={loadCampaigns}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#30415b] px-4 py-2 text-sm text-[#c4d0df] hover:bg-[#1b2a40]"
            >
              <RefreshCw size={15} />
              Refresh
            </button>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#243149] bg-[#111c2d]">
            <div className="flex items-center justify-between border-b border-[#243149] px-5 py-4">
              <div>
                <h3 className="font-semibold text-white">All Campaigns</h3>
                <p className="mt-1 text-xs text-[#8291a7]">{pagination.total} campaigns found</p>
              </div>
            </div>

            {loading ? (
              <div className="flex justify-center py-16">
                <Loader2 className="animate-spin text-blue-400" size={28} />
              </div>
            ) : campaigns.length === 0 ? (
              <div className="flex flex-col items-center py-16 text-center">
                <Megaphone size={34} className="text-[#52647e]" />
                <p className="mt-3 font-medium text-white">No campaigns found</p>
                <p className="mt-1 text-sm text-[#8291a7]">Create a campaign to get started.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="bg-[#162338] text-[11px] uppercase tracking-wide text-[#8291a7]">
                    <tr>
                      <th className="px-5 py-3">Campaign</th>
                      <th className="px-5 py-3">Organization</th>
                      <th className="px-5 py-3">Agent</th>
                      <th className="px-5 py-3">Contacts</th>
                      <th className="px-5 py-3">Progress</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Created</th>
                      <th className="px-5 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#243149]">
                    {campaigns.map(campaign => {
                      const percentage = campaign.total_contacts > 0
                        ? Math.round((campaign.processed_contacts / campaign.total_contacts) * 100)
                        : 0

                      return (
                        <tr key={campaign.id} className="text-[#c4d0df] hover:bg-[#17253a]">
                          <td className="px-5 py-4">
                            <div className="font-semibold text-white">{campaign.name}</div>
                            <div className="mt-1 text-xs text-[#8291a7]">#{campaign.id}</div>
                          </td>
                          <td className="px-5 py-4">{campaign.organization?.name || '—'}</td>
                          <td className="px-5 py-4">{campaign.agent?.name || '—'}</td>
                          <td className="px-5 py-4">{campaign.total_contacts}</td>
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#30415b]">
                                <div className="h-full rounded-full bg-blue-500" style={{ width: `${percentage}%` }} />
                              </div>
                              <span className="text-xs">{percentage}%</span>
                            </div>
                          </td>
                          <td className="px-5 py-4"><StatusBadge status={campaign.status} /></td>
                          <td className="px-5 py-4 text-xs text-[#8291a7]">{formatDate(campaign.started_at)}</td>
                          <td className="px-5 py-4">
                            <button
                              onClick={() => loadCampaignDetails(campaign)}
                              className="rounded-lg border border-[#30415b] px-3 py-1.5 text-xs font-semibold text-blue-300 hover:bg-blue-500/10"
                            >
                              View details
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {!loading && campaigns.length > 0 && (
              <Pagination
                page={pagination.current_page}
                lastPage={pagination.last_page}
                total={pagination.total}
                onChange={setPage}
              />
            )}
          </div>
        </>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4">
          <div className="my-auto w-full max-w-xl rounded-xl border border-[#30415b] bg-[#111c2d] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#243149] px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-white">Create Campaign</h2>
                <p className="mt-1 text-xs text-[#8291a7]">Import contacts from a CSV file</p>
              </div>
              <button onClick={() => setShowCreate(false)} className="text-[#8291a7] hover:text-white">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 p-5">
              <div>
                <label className="mb-2 block text-sm font-medium text-[#c4d0df]">Campaign Name *</label>
                <input
                  required
                  maxLength={255}
                  value={form.name}
                  onChange={event => setForm({ ...form, name: event.target.value })}
                  placeholder="e.g. December Sales Follow-up"
                  className="w-full rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-[#c4d0df]">Organization *</label>
                <select
                  required
                  value={form.organization_id}
                  onChange={event => setForm({ ...form, organization_id: event.target.value, agent_id: '' })}
                  className="w-full rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                >
                  <option value="">Select organization</option>
                  {organizations.map(org => (
                    <option key={org.id} value={org.id}>{org.name}</option>
                  ))}
                </select>
                {organizations.length === 0 && (
                  <p className="mt-1 text-xs text-amber-300">No organizations available. Check that organizations exist.</p>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-[#c4d0df]">Active Agent *</label>
                <select
                  required
                  value={form.agent_id}
                  onChange={event => setForm({ ...form, agent_id: event.target.value })}
                  disabled={!form.organization_id}
                  className="w-full rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500 disabled:opacity-50"
                >
                  <option value="">Select active agent</option>
                  {agents.map(agent => (
                    <option key={agent.id} value={agent.id}>{agent.name}</option>
                  ))}
                </select>
                {form.organization_id && agents.length === 0 && (
                  <p className="mt-1 text-xs text-amber-300">No active agents found for this organization.</p>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-[#c4d0df]">Contacts CSV *</label>
                <label className="flex cursor-pointer flex-col items-center rounded-lg border border-dashed border-[#405575] bg-[#0c1422] px-4 py-6 text-center transition hover:border-blue-500">
                  <FileSpreadsheet size={27} className="text-emerald-400" />
                  <span className="mt-2 text-sm font-medium text-white">
                    {csvFile ? csvFile.name : 'Choose a CSV file'}
                  </span>
                  <span className="mt-1 text-xs text-[#8291a7]">CSV or TXT, maximum 10 MB</span>
                  <input
                    type="file"
                    accept=".csv,.txt,text/csv,text/plain"
                    className="hidden"
                    onChange={event => setCsvFile(event.target.files?.[0] || null)}
                  />
                </label>
                <div className="mt-2 rounded-lg bg-[#0c1422] p-3 text-xs text-[#9aa9bd]">
                  CSV must contain a <code className="text-blue-300">phone_number</code> column.
                  Optional column: <code className="text-blue-300">name</code>.
                  <br />
                  Phone numbers must use international E.164 format, e.g. <code className="text-blue-300">+919876543210</code>.
                  Maximum 10,000 unique valid contacts.
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#243149] pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg border border-[#30415b] px-4 py-2.5 text-sm text-[#c4d0df] hover:bg-[#1b2a40]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !csvFile || !form.organization_id || !form.agent_id}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving && <Loader2 size={16} className="animate-spin" />}
                  Create Campaign
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function MetricCard({
  label,
  value,
  icon,
}: {
  label: string
  value: number
  icon: React.ReactNode
}) {
  return (
    <div className="rounded-xl border border-[#243149] bg-[#111c2d] p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs text-[#8291a7]">{label}</span>
        <span className="text-blue-400">{icon}</span>
      </div>
      <div className="mt-3 text-2xl font-bold text-white">{value.toLocaleString()}</div>
    </div>
  )
}

function ProgressItem({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="text-xs text-[#8291a7]">{label}</div>
      <div className="mt-1 font-semibold text-white">{value.toLocaleString()}</div>
    </div>
  )
}

function ActionButton({
  label,
  icon,
  loading,
  danger,
  onClick,
}: {
  label: string
  icon: React.ReactNode
  loading: boolean
  danger?: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
        danger ? 'bg-rose-600 hover:bg-rose-500' : 'bg-blue-600 hover:bg-blue-500'
      }`}
    >
      {loading ? <Loader2 size={15} className="animate-spin" /> : icon}
      {label}
    </button>
  )
}

function Pagination({
  page,
  lastPage,
  total,
  onChange,
}: {
  page: number
  lastPage: number
  total: number
  onChange: (page: number) => void
}) {
  if (total === 0) return null

  return (
    <div className="flex items-center justify-between border-t border-[#243149] px-5 py-3">
      <span className="text-xs text-[#8291a7]">
        Page {page} of {lastPage} · {total} records
      </span>
      <div className="flex gap-2">
        <button
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="rounded-lg border border-[#30415b] p-2 text-[#c4d0df] hover:bg-[#1b2a40] disabled:opacity-40"
        >
          <ChevronLeft size={16} />
        </button>
        <button
          disabled={page >= lastPage}
          onClick={() => onChange(page + 1)}
          className="rounded-lg border border-[#30415b] p-2 text-[#c4d0df] hover:bg-[#1b2a40] disabled:opacity-40"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  )
}