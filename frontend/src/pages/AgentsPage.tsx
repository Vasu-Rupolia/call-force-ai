import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  Bot,
  Plus,
  Search,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  X,
  RefreshCw,
  Eye,
  Phone,
} from 'lucide-react'
import api from '../lib/api'

interface Organization {
  id: number
  name: string
}

interface Agent {
  id: number
  organization_id: number
  organization?: Organization
  name: string
  phone: string
  voice: string | null
  languages: string[] | null
  status: 'active' | 'inactive'
  direction: 'inbound' | 'outbound'
  call_type: 'sip' | 'web'
  call_transfer_enabled: boolean
  call_transfer_number: string | null
  system_prompt: string | null
  created_at: string
}

interface AgentForm {
  organization_id: string
  name: string
  phone: string
  voice: string
  languages: string
  status: 'active' | 'inactive'
  direction: 'inbound' | 'outbound'
  call_type: 'sip' | 'web'
  call_transfer_enabled: boolean
  call_transfer_number: string
  system_prompt: string
}

interface Pagination {
  current_page: number
  last_page: number
  per_page: number
  total: number
}

const emptyForm: AgentForm = {
  organization_id: '',
  name: '',
  phone: '',
  voice: '',
  languages: '',
  status: 'active',
  direction: 'inbound',
  call_type: 'web',
  call_transfer_enabled: false,
  call_transfer_number: '',
  system_prompt: '',
}

const inputClass =
  'mt-1.5 w-full rounded-lg border border-[#30415b] bg-[#111c2d] px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-[#64748b] focus:border-[#5794f5]'

function getErrorMessage(error: any) {
  const errors = error.response?.data?.errors

  if (errors) {
    const firstError = Object.values(errors)[0]
    if (Array.isArray(firstError) && firstError.length) {
      return String(firstError[0])
    }
  }

  return error.response?.data?.message || 'Something went wrong. Please try again.'
}

export default function AgentsPage() {
  const [agents, setAgents] = useState<Agent[]>([])
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [pagination, setPagination] = useState<Pagination>({
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
  })

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [organizationFilter, setOrganizationFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [directionFilter, setDirectionFilter] = useState('')
  const [callTypeFilter, setCallTypeFilter] = useState('')
  const [page, setPage] = useState(1)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [viewingAgent, setViewingAgent] = useState<Agent | null>(null)
  const [form, setForm] = useState<AgentForm>(emptyForm)
  const [saving, setSaving] = useState(false)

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

  const loadAgents = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const response = await api.get('/agents', {
        params: {
          page,
          per_page: 10,
          search: search || undefined,
          organization_id: organizationFilter || undefined,
          status: statusFilter || undefined,
          direction: directionFilter || undefined,
          call_type: callTypeFilter || undefined,
        },
      })

      setAgents(response.data.data || [])
      setPagination({
        current_page: response.data.current_page,
        last_page: response.data.last_page,
        per_page: response.data.per_page,
        total: response.data.total,
      })
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [page, search, organizationFilter, statusFilter, directionFilter, callTypeFilter])

  useEffect(() => {
    loadOrganizations()
  }, [loadOrganizations])

  useEffect(() => {
    loadAgents()
  }, [loadAgents])

  function showMessage(text: string) {
    setMessage(text)
    window.setTimeout(() => setMessage(''), 3500)
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPage(1)
    setSearch(searchInput.trim())
  }

  function openCreateModal() {
    setEditingId(null)
    setViewingAgent(null)
    setForm(emptyForm)
    setModalOpen(true)
  }

  function openEditModal(agent: Agent) {
    setEditingId(agent.id)
    setViewingAgent(null)
    setForm({
      organization_id: String(agent.organization_id),
      name: agent.name,
      phone: agent.phone,
      voice: agent.voice || '',
      languages: (agent.languages || []).join(', '),
      status: agent.status,
      direction: agent.direction,
      call_type: agent.call_type,
      call_transfer_enabled: agent.call_transfer_enabled,
      call_transfer_number: agent.call_transfer_number || '',
      system_prompt: agent.system_prompt || '',
    })
    setModalOpen(true)
  }

  async function openViewModal(agent: Agent) {
    try {
      const response = await api.get(`/agents/${agent.id}`)
      setViewingAgent(response.data.data)
    } catch (err) {
      showMessage(getErrorMessage(err))
      return
    }

    setEditingId(null)
    setModalOpen(true)
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)

    const payload = {
      organization_id: Number(form.organization_id),
      name: form.name.trim(),
      phone: form.phone.trim(),
      voice: form.voice.trim() || null,
      languages: form.languages
        .split(',')
        .map(language => language.trim())
        .filter(Boolean),
      status: form.status,
      direction: form.direction,
      call_type: form.call_type,
      call_transfer_enabled: form.call_transfer_enabled,
      call_transfer_number: form.call_transfer_enabled
        ? form.call_transfer_number.trim()
        : null,
      system_prompt: form.system_prompt.trim() || null,
    }

    try {
      if (editingId) {
        await api.put(`/agents/${editingId}`, payload)
        showMessage('Agent updated successfully.')
      } else {
        await api.post('/agents', payload)
        showMessage('Agent created successfully.')
      }

      setModalOpen(false)
      setPage(1)

      if (page === 1) {
        await loadAgents()
      }
    } catch (err) {
      showMessage(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(agent: Agent) {
    if (!window.confirm(`Delete "${agent.name}"? This action cannot be undone.`)) {
      return
    }

    try {
      await api.delete(`/agents/${agent.id}`)
      showMessage('Agent deleted successfully.')

      if (agents.length === 1 && page > 1) {
        setPage(current => current - 1)
      } else {
        await loadAgents()
      }
    } catch (err) {
      showMessage(getErrorMessage(err))
    }
  }

  async function toggleStatus(agent: Agent) {
    const newStatus = agent.status === 'active' ? 'inactive' : 'active'

    try {
      await api.put(`/agents/${agent.id}`, { status: newStatus })
      showMessage(`Agent ${newStatus === 'active' ? 'activated' : 'deactivated'} successfully.`)
      await loadAgents()
    } catch (err) {
      showMessage(getErrorMessage(err))
    }
  }

  function resetFilters() {
    setSearchInput('')
    setSearch('')
    setOrganizationFilter('')
    setStatusFilter('')
    setDirectionFilter('')
    setCallTypeFilter('')
    setPage(1)
  }

  function updateForm<K extends keyof AgentForm>(key: K, value: AgentForm[K]) {
    setForm(current => ({ ...current, [key]: value }))
  }

  const isReadOnly = Boolean(viewingAgent)

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Bot size={22} className="text-[#6fa4ff]" />
            <h1 className="text-2xl font-bold text-white">Agents</h1>
          </div>
          <p className="mt-1 text-sm text-[#8291a7]">
            Manage AI voice agents and their calling configurations.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="flex items-center justify-center gap-2 rounded-lg bg-[#3479e8] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2867ce]"
        >
          <Plus size={18} />
          Add Agent
        </button>
      </div>

      {message && (
        <div className="rounded-lg border border-[#315b83] bg-[#172d47] px-4 py-3 text-sm text-[#b9d6ff]">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#243149] bg-[#111c2d] p-5">
          <p className="text-sm text-[#8291a7]">Total Agents</p>
          <p className="mt-2 text-2xl font-bold text-white">{pagination.total}</p>
        </div>
        <div className="rounded-xl border border-[#243149] bg-[#111c2d] p-5">
          <p className="text-sm text-[#8291a7]">Current Page</p>
          <p className="mt-2 text-2xl font-bold text-white">
            {pagination.current_page} / {pagination.last_page}
          </p>
        </div>
        <div className="rounded-xl border border-[#243149] bg-[#111c2d] p-5">
          <p className="text-sm text-[#8291a7]">Organizations</p>
          <p className="mt-2 text-2xl font-bold text-white">{organizations.length}</p>
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-[#243149] bg-[#111c2d] p-4">
        <form onSubmit={handleSearch} className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#71829b]"
            />
            <input
              value={searchInput}
              onChange={event => setSearchInput(event.target.value)}
              placeholder="Search agent name, phone or organization..."
              className="w-full rounded-lg border border-[#30415b] bg-[#0c1422] py-2.5 pl-10 pr-3 text-sm text-white outline-none placeholder:text-[#64748b] focus:border-[#5794f5]"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#285da8] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#3472c9]"
          >
            Search
          </button>
        </form>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
          <select
            value={organizationFilter}
            onChange={event => {
              setOrganizationFilter(event.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-2.5 text-sm text-white outline-none focus:border-[#5794f5]"
          >
            <option value="">All organizations</option>
            {organizations.map(organization => (
              <option key={organization.id} value={organization.id}>
                {organization.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={event => {
              setStatusFilter(event.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-2.5 text-sm text-white outline-none focus:border-[#5794f5]"
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          <select
            value={directionFilter}
            onChange={event => {
              setDirectionFilter(event.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-2.5 text-sm text-white outline-none focus:border-[#5794f5]"
          >
            <option value="">All directions</option>
            <option value="inbound">Inbound</option>
            <option value="outbound">Outbound</option>
          </select>

          <select
            value={callTypeFilter}
            onChange={event => {
              setCallTypeFilter(event.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-2.5 text-sm text-white outline-none focus:border-[#5794f5]"
          >
            <option value="">All call types</option>
            <option value="sip">SIP</option>
            <option value="web">Web</option>
          </select>
        </div>

        <div className="flex justify-end">
          <button
            onClick={resetFilters}
            className="flex items-center gap-2 rounded-lg border border-[#30415b] px-3 py-2 text-sm text-[#aab8cb] hover:bg-[#1b2a40]"
          >
            <RefreshCw size={15} />
            Reset filters
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#243149] bg-[#111c2d]">
        {error && (
          <div className="flex items-center justify-between border-b border-red-900/50 bg-red-950/30 px-5 py-3 text-sm text-red-300">
            {error}
            <button onClick={loadAgents} className="underline">
              Retry
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] text-left">
            <thead className="border-b border-[#243149] bg-[#152238]">
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-[#8291a7]">
                <th className="px-5 py-4">Agent</th>
                <th className="px-4 py-4">Organization</th>
                <th className="px-4 py-4">Phone</th>
                <th className="px-4 py-4">Direction / Type</th>
                <th className="px-4 py-4">Status</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#243149]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center text-sm text-[#8291a7]">
                    Loading agents...
                  </td>
                </tr>
              ) : agents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center">
                    <Bot size={30} className="mx-auto text-[#52647d]" />
                    <p className="mt-3 text-sm font-medium text-white">No agents found</p>
                    <p className="mt-1 text-xs text-[#8291a7]">
                      Try changing your filters or add a new agent.
                    </p>
                  </td>
                </tr>
              ) : (
                agents.map(agent => (
                  <tr key={agent.id} className="transition hover:bg-[#17263b]">
                    <td className="px-5 py-4">
                      <p className="text-sm font-semibold text-white">{agent.name}</p>
                      <p className="mt-1 text-xs text-[#71829b]">ID: #{agent.id}</p>
                    </td>

                    <td className="px-4 py-4 text-sm text-[#c1ccda]">
                      {agent.organization?.name || `Organization #${agent.organization_id}`}
                    </td>

                    <td className="px-4 py-4 text-sm text-[#c1ccda]">
                      <div className="flex items-center gap-2">
                        <Phone size={14} className="text-[#71829b]" />
                        {agent.phone}
                      </div>
                    </td>

                    <td className="px-4 py-4">
                      <p className="text-sm capitalize text-[#c1ccda]">{agent.direction}</p>
                      <p className="mt-1 text-xs uppercase text-[#71829b]">{agent.call_type}</p>
                    </td>

                    <td className="px-4 py-4">
                      <button
                        onClick={() => toggleStatus(agent)}
                        title="Toggle agent status"
                        className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          agent.status === 'active'
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-red-500/10 text-red-400'
                        }`}
                      >
                        {agent.status}
                      </button>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openViewModal(agent)}
                          title="View agent"
                          className="rounded-lg p-2 text-[#8faedb] hover:bg-[#243c5c] hover:text-white"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          onClick={() => openEditModal(agent)}
                          title="Edit agent"
                          className="rounded-lg p-2 text-[#8faedb] hover:bg-[#243c5c] hover:text-white"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => handleDelete(agent)}
                          title="Delete agent"
                          className="rounded-lg p-2 text-red-400 hover:bg-red-500/10 hover:text-red-300"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-3 border-t border-[#243149] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[#8291a7]">
            Showing {agents.length ? (page - 1) * 10 + 1 : 0}
            {' '}to {Math.min(page * 10, pagination.total)}
            {' '}of {pagination.total} agents
          </p>

          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1 || loading}
              onClick={() => setPage(current => current - 1)}
              className="rounded-lg border border-[#30415b] p-2 text-[#aab8cb] hover:bg-[#1b2a40] disabled:cursor-not-allowed disabled:opacity-30"
              aria-label="Previous page"
            >
              <ChevronLeft size={17} />
            </button>

            <span className="px-2 text-xs text-[#c1ccda]">
              Page {pagination.current_page} of {pagination.last_page}
            </span>

            <button
              disabled={page >= pagination.last_page || loading}
              onClick={() => setPage(current => current + 1)}
              className="rounded-lg border border-[#30415b] p-2 text-[#aab8cb] hover:bg-[#1b2a40] disabled:cursor-not-allowed disabled:opacity-30"
              aria-label="Next page"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4">
          <div className="my-auto w-full max-w-2xl rounded-2xl border border-[#30415b] bg-[#111c2d] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#243149] px-6 py-5">
              <div>
                <h2 className="text-lg font-bold text-white">
                  {viewingAgent ? 'Agent Details' : editingId ? 'Edit Agent' : 'Add Agent'}
                </h2>
                <p className="mt-1 text-xs text-[#8291a7]">
                  {viewingAgent
                    ? 'View the agent configuration.'
                    : 'Configure the AI agent and calling preferences.'}
                </p>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-2 text-[#8291a7] hover:bg-[#243149] hover:text-white"
                aria-label="Close modal"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSave} className="max-h-[75vh] space-y-4 overflow-y-auto p-6">
              <div>
                <label className="text-xs font-medium text-[#aab8cb]">Organization *</label>
                <select
                  required
                  disabled={isReadOnly}
                  value={viewingAgent ? String(viewingAgent.organization_id) : form.organization_id}
                  onChange={event => updateForm('organization_id', event.target.value)}
                  className={inputClass}
                >
                  <option value="">Select organization</option>
                  {organizations.map(organization => (
                    <option key={organization.id} value={organization.id}>
                      {organization.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium text-[#aab8cb]">Agent Name *</label>
                  <input
                    required
                    maxLength={255}
                    disabled={isReadOnly}
                    value={viewingAgent?.name ?? form.name}
                    onChange={event => updateForm('name', event.target.value)}
                    placeholder="Enter agent name"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-[#aab8cb]">Phone Number *</label>
                  <input
                    required
                    maxLength={30}
                    disabled={isReadOnly}
                    value={viewingAgent?.phone ?? form.phone}
                    onChange={event => updateForm('phone', event.target.value)}
                    placeholder="+91..."
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium text-[#aab8cb]">Voice</label>
                  <input
                    maxLength={100}
                    disabled={isReadOnly}
                    value={viewingAgent?.voice ?? form.voice}
                    onChange={event => updateForm('voice', event.target.value)}
                    placeholder="e.g. alloy"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-[#aab8cb]">Languages</label>
                  <input
                    disabled={isReadOnly}
                    value={viewingAgent ? (viewingAgent.languages || []).join(', ') : form.languages}
                    onChange={event => updateForm('languages', event.target.value)}
                    placeholder="English, Hindi"
                    className={inputClass}
                  />
                  <p className="mt-1 text-[11px] text-[#71829b]">
                    Separate multiple languages with commas.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-medium text-[#aab8cb]">Direction *</label>
                  <select
                    required
                    disabled={isReadOnly}
                    value={viewingAgent?.direction ?? form.direction}
                    onChange={event => updateForm('direction', event.target.value as AgentForm['direction'])}
                    className={inputClass}
                  >
                    <option value="inbound">Inbound</option>
                    <option value="outbound">Outbound</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-[#aab8cb]">Call Type *</label>
                  <select
                    required
                    disabled={isReadOnly}
                    value={viewingAgent?.call_type ?? form.call_type}
                    onChange={event => updateForm('call_type', event.target.value as AgentForm['call_type'])}
                    className={inputClass}
                  >
                    <option value="web">Web</option>
                    <option value="sip">SIP</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-[#aab8cb]">Status</label>
                  <select
                    disabled={isReadOnly}
                    value={viewingAgent?.status ?? form.status}
                    onChange={event => updateForm('status', event.target.value as AgentForm['status'])}
                    className={inputClass}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="rounded-lg border border-[#243149] p-4">
                <label className="flex items-center gap-3 text-sm text-[#c1ccda]">
                  <input
                    type="checkbox"
                    disabled={isReadOnly}
                    checked={viewingAgent?.call_transfer_enabled ?? form.call_transfer_enabled}
                    onChange={event => updateForm('call_transfer_enabled', event.target.checked)}
                    className="h-4 w-4 accent-[#4386ed]"
                  />
                  Enable call transfer
                </label>

                {(viewingAgent?.call_transfer_enabled ?? form.call_transfer_enabled) && (
                  <div className="mt-3">
                    <label className="text-xs font-medium text-[#aab8cb]">
                      Call Transfer Number
                    </label>
                    <input
                      required={!isReadOnly}
                      maxLength={30}
                      disabled={isReadOnly}
                      value={viewingAgent?.call_transfer_number ?? form.call_transfer_number ?? ''}
                      onChange={event => updateForm('call_transfer_number', event.target.value)}
                      placeholder="Enter transfer phone number"
                      className={inputClass}
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs font-medium text-[#aab8cb]">System Prompt</label>
                <textarea
                  rows={5}
                  disabled={isReadOnly}
                  value={viewingAgent?.system_prompt ?? form.system_prompt}
                  onChange={event => updateForm('system_prompt', event.target.value)}
                  placeholder="Define how the AI agent should behave..."
                  className={inputClass}
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-[#243149] pt-5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#30415b] px-4 py-2.5 text-sm text-[#c1ccda] hover:bg-[#243149]"
                >
                  {isReadOnly ? 'Close' : 'Cancel'}
                </button>

                {!isReadOnly && (
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-[#3479e8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2867ce] disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Agent'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}