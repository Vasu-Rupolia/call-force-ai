import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  Building2,
  Plus,
  Search,
  Download,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  X,
  RefreshCw,
  CheckSquare,
  Square,
} from 'lucide-react'
import api from '../lib/api'

interface Organization {
  id: number
  name: string
  contact_person: string | null
  email: string | null
  phone: string | null
  status: 'active' | 'suspended'
  address: string | null
  created_at: string
}

interface OrganizationForm {
  name: string
  contact_person: string
  email: string
  phone: string
  status: 'active' | 'suspended'
  address: string
}

interface Pagination {
  current_page: number
  last_page: number
  per_page: number
  total: number
}

const emptyForm: OrganizationForm = {
  name: '',
  contact_person: '',
  email: '',
  phone: '',
  status: 'active',
  address: '',
}

function getErrorMessage(error: any) {
  return (
    error.response?.data?.message ||
    'Something went wrong. Please try again.'
  )
}

const inputClass =
  'mt-1.5 w-full rounded-lg border border-[#30415b] bg-[#111c2d] px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-[#64748b] focus:border-[#5794f5]'

export default function OrganizationsPage() {
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [pagination, setPagination] = useState<Pagination>({
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
  })

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)

  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<OrganizationForm>(emptyForm)
  const [saving, setSaving] = useState(false)

  const [bulkStatus, setBulkStatus] = useState<'active' | 'suspended'>('active')
  const [bulkLoading, setBulkLoading] = useState(false)

  const loadOrganizations = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const response = await api.get('/organizations', {
        params: {
          page,
          per_page: 10,
          search: search || undefined,
          status: statusFilter || undefined,
        },
      })

      setOrganizations(response.data.data)
      setPagination({
        current_page: response.data.current_page,
        last_page: response.data.last_page,
        per_page: response.data.per_page,
        total: response.data.total,
      })
      setSelectedIds([])
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [page, search, statusFilter])

  useEffect(() => {
    loadOrganizations()
  }, [loadOrganizations])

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
    setForm(emptyForm)
    setModalOpen(true)
  }

  function openEditModal(organization: Organization) {
    setEditingId(organization.id)
    setForm({
      name: organization.name,
      contact_person: organization.contact_person || '',
      email: organization.email || '',
      phone: organization.phone || '',
      status: organization.status,
      address: organization.address || '',
    })
    setModalOpen(true)
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)

    const payload = {
      ...form,
      contact_person: form.contact_person || null,
      email: form.email || null,
      phone: form.phone || null,
      address: form.address || null,
    }

    try {
      if (editingId) {
        await api.put(`/organizations/${editingId}`, payload)
        showMessage('Organization updated successfully.')
      } else {
        await api.post('/organizations', payload)
        showMessage('Organization created successfully.')
      }

      setModalOpen(false)
      setPage(1)

      if (page === 1) {
        await loadOrganizations()
      }
    } catch (err) {
      showMessage(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(organization: Organization) {
    if (!window.confirm(`Delete "${organization.name}"? This action cannot be undone.`)) {
      return
    }

    try {
      await api.delete(`/organizations/${organization.id}`)
      showMessage('Organization deleted successfully.')

      if (organizations.length === 1 && page > 1) {
        setPage(current => current - 1)
      } else {
        await loadOrganizations()
      }
    } catch (err) {
      showMessage(getErrorMessage(err))
    }
  }

  function toggleSelection(id: number) {
    setSelectedIds(current =>
      current.includes(id)
        ? current.filter(item => item !== id)
        : [...current, id],
    )
  }

  function toggleAll() {
    const allSelected = organizations.every(item => selectedIds.includes(item.id))

    setSelectedIds(current =>
      allSelected
        ? current.filter(id => !organizations.some(item => item.id === id))
        : [...new Set([...current, ...organizations.map(item => item.id)])],
    )
  }

  async function handleBulkUpdate() {
    if (!selectedIds.length) return

    setBulkLoading(true)

    try {
      const response = await api.post('/organizations/bulk-status', {
        ids: selectedIds,
        status: bulkStatus,
      })

      showMessage(response.data.message || 'Organizations updated successfully.')
      await loadOrganizations()
    } catch (err) {
      showMessage(getErrorMessage(err))
    } finally {
      setBulkLoading(false)
    }
  }

  async function handleExport() {
    try {
      const response = await api.get('/organizations-export', {
        responseType: 'blob',
      })

      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      link.download = 'organizations.csv'
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      showMessage(getErrorMessage(err))
    }
  }

  const allSelected =
    organizations.length > 0 &&
    organizations.every(item => selectedIds.includes(item.id))

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Building2 size={22} className="text-[#6fa4ff]" />
            <h1 className="text-2xl font-bold text-white">Organizations</h1>
          </div>
          <p className="mt-1 text-sm text-[#8291a7]">
            Manage organizations registered on your platform.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExport}
            className="flex items-center gap-2 rounded-lg border border-[#30415b] px-4 py-2.5 text-sm text-[#c4d0e0] transition hover:bg-[#1b2a40]"
          >
            <Download size={17} />
            Export CSV
          </button>

          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 rounded-lg bg-[#3479e8] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2867ce]"
          >
            <Plus size={18} />
            Add Organization
          </button>
        </div>
      </div>

      {/* Feedback */}
      {message && (
        <div className="rounded-lg border border-[#315b83] bg-[#172d47] px-4 py-3 text-sm text-[#b9d6ff]">
          {message}
        </div>
      )}

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#243149] bg-[#111c2d] p-5">
          <p className="text-sm text-[#8291a7]">Total Organizations</p>
          <p className="mt-2 text-2xl font-bold text-white">{pagination.total}</p>
        </div>
        <div className="rounded-xl border border-[#243149] bg-[#111c2d] p-5">
          <p className="text-sm text-[#8291a7]">Current Page</p>
          <p className="mt-2 text-2xl font-bold text-white">
            {pagination.current_page} / {pagination.last_page}
          </p>
        </div>
        <div className="rounded-xl border border-[#243149] bg-[#111c2d] p-5">
          <p className="text-sm text-[#8291a7]">Selected</p>
          <p className="mt-2 text-2xl font-bold text-white">{selectedIds.length}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#243149] bg-[#111c2d] p-4 sm:flex-row">
        <form onSubmit={handleSearch} className="flex flex-1 gap-2">
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#71829b]"
            />
            <input
              value={searchInput}
              onChange={event => setSearchInput(event.target.value)}
              placeholder="Search name, email, contact or phone..."
              className="w-full rounded-lg border border-[#30415b] bg-[#0c1422] py-2.5 pl-10 pr-3 text-sm text-white outline-none placeholder:text-[#64748b] focus:border-[#5794f5]"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#285da8] px-4 text-sm font-medium text-white hover:bg-[#3472c9]"
          >
            Search
          </button>
        </form>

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
          <option value="suspended">Suspended</option>
        </select>

        <button
          onClick={() => {
            setSearchInput('')
            setSearch('')
            setStatusFilter('')
            setPage(1)
          }}
          className="flex items-center justify-center gap-2 rounded-lg border border-[#30415b] px-3 py-2.5 text-sm text-[#aab8cb] hover:bg-[#1b2a40]"
        >
          <RefreshCw size={15} />
          Reset
        </button>
      </div>

      {/* Bulk actions */}
      {selectedIds.length > 0 && (
        <div className="flex flex-col gap-3 rounded-lg border border-[#315b83] bg-[#172d47] p-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm text-[#c7dcf8]">
            {selectedIds.length} organization(s) selected
          </span>

          <div className="flex flex-wrap gap-2">
            <select
              value={bulkStatus}
              onChange={event =>
                setBulkStatus(event.target.value as 'active' | 'suspended')
              }
              className="rounded-lg border border-[#456487] bg-[#111c2d] px-3 py-2 text-sm text-white"
            >
              <option value="active">Set Active</option>
              <option value="suspended">Set Suspended</option>
            </select>

            <button
              onClick={handleBulkUpdate}
              disabled={bulkLoading}
              className="rounded-lg bg-[#3479e8] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {bulkLoading ? 'Updating...' : 'Apply to selected'}
            </button>

            <button
              onClick={() => setSelectedIds([])}
              className="rounded-lg border border-[#456487] px-3 py-2 text-sm text-[#c7dcf8]"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#243149] bg-[#111c2d]">
        {error && (
          <div className="flex items-center justify-between border-b border-red-900/50 bg-red-950/30 px-5 py-3 text-sm text-red-300">
            {error}
            <button onClick={loadOrganizations} className="underline">
              Retry
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left">
            <thead className="border-b border-[#243149] bg-[#152238]">
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-[#8291a7]">
                <th className="w-12 px-5 py-4">
                  <button onClick={toggleAll} aria-label="Select all">
                    {allSelected
                      ? <CheckSquare size={17} className="text-[#6fa4ff]" />
                      : <Square size={17} />}
                  </button>
                </th>
                <th className="px-4 py-4">Organization</th>
                <th className="px-4 py-4">Contact Person</th>
                <th className="px-4 py-4">Email / Phone</th>
                <th className="px-4 py-4">Status</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#243149]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center text-sm text-[#8291a7]">
                    Loading organizations...
                  </td>
                </tr>
              ) : organizations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center">
                    <Building2 size={30} className="mx-auto text-[#52647d]" />
                    <p className="mt-3 text-sm font-medium text-white">
                      No organizations found
                    </p>
                    <p className="mt-1 text-xs text-[#8291a7]">
                      Try changing your search or add a new organization.
                    </p>
                  </td>
                </tr>
              ) : (
                organizations.map(organization => (
                  <tr key={organization.id} className="transition hover:bg-[#17263b]">
                    <td className="px-5 py-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(organization.id)}
                        onChange={() => toggleSelection(organization.id)}
                        className="h-4 w-4 accent-[#4386ed]"
                        aria-label={`Select ${organization.name}`}
                      />
                    </td>

                    <td className="px-4 py-4">
                      <p className="text-sm font-semibold text-white">
                        {organization.name}
                      </p>
                      <p className="mt-1 text-xs text-[#71829b]">
                        ID: #{organization.id}
                      </p>
                    </td>

                    <td className="px-4 py-4 text-sm text-[#c1ccda]">
                      {organization.contact_person || '—'}
                    </td>

                    <td className="px-4 py-4">
                      <p className="text-sm text-[#c1ccda]">
                        {organization.email || '—'}
                      </p>
                      <p className="mt-1 text-xs text-[#71829b]">
                        {organization.phone || '—'}
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          organization.status === 'active'
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-red-500/10 text-red-400'
                        }`}
                      >
                        {organization.status}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openEditModal(organization)}
                          title="Edit organization"
                          className="rounded-lg p-2 text-[#8faedb] hover:bg-[#243c5c] hover:text-white"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => handleDelete(organization)}
                          title="Delete organization"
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

        {/* Pagination */}
        <div className="flex flex-col gap-3 border-t border-[#243149] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[#8291a7]">
            Showing {organizations.length ? (page - 1) * 10 + 1 : 0}
            {' '}to {Math.min(page * 10, pagination.total)}
            {' '}of {pagination.total} organizations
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

      {/* Create / Edit modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4">
          <div className="my-auto w-full max-w-xl rounded-2xl border border-[#30415b] bg-[#111c2d] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#243149] px-6 py-5">
              <div>
                <h2 className="text-lg font-bold text-white">
                  {editingId ? 'Edit Organization' : 'Add Organization'}
                </h2>
                <p className="mt-1 text-xs text-[#8291a7]">
                  Enter the organization details below.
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

            <form onSubmit={handleSave} className="space-y-4 p-6">
              <div>
                <label className="text-xs font-medium text-[#aab8cb]">
                  Organization Name *
                </label>
                <input
                  required
                  maxLength={255}
                  value={form.name}
                  onChange={event =>
                    setForm(current => ({ ...current, name: event.target.value }))
                  }
                  placeholder="Enter organization name"
                  className={inputClass}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium text-[#aab8cb]">
                    Contact Person
                  </label>
                  <input
                    value={form.contact_person}
                    onChange={event =>
                      setForm(current => ({ ...current, contact_person: event.target.value }))
                    }
                    placeholder="Contact person"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-[#aab8cb]">
                    Phone
                  </label>
                  <input
                    value={form.phone}
                    onChange={event =>
                      setForm(current => ({ ...current, phone: event.target.value }))
                    }
                    placeholder="Phone number"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-[#aab8cb]">
                  Email
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={event =>
                    setForm(current => ({ ...current, email: event.target.value }))
                  }
                  placeholder="email@example.com"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="text-xs font-medium text-[#aab8cb]">
                  Address
                </label>
                <textarea
                  rows={3}
                  value={form.address}
                  onChange={event =>
                    setForm(current => ({ ...current, address: event.target.value }))
                  }
                  placeholder="Organization address"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="text-xs font-medium text-[#aab8cb]">
                  Status
                </label>
                <select
                  value={form.status}
                  onChange={event =>
                    setForm(current => ({
                      ...current,
                      status: event.target.value as 'active' | 'suspended',
                    }))
                  }
                  className={inputClass}
                >
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 border-t border-[#243149] pt-5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-[#30415b] px-4 py-2.5 text-sm text-[#c1ccda] hover:bg-[#243149]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#3479e8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2867ce] disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Organization'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}