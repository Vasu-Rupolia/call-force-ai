import { useCallback, useEffect, useState } from 'react'
import {
  Package,
  Plus,
  Search,
  RefreshCw,
  Eye,
  Pencil,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  AlertCircle,
  Layers,
  Coins,
} from 'lucide-react'
import api from '../lib/api'

interface PackageItem {
  id: number
  name: string
  description: string | null
  price: string | number
  credits: number
  status: 'active' | 'inactive'
  created_at?: string
}

interface PackageForm {
  name: string
  description: string
  price: string
  credits: string
  status: 'active' | 'inactive'
}

interface Pagination {
  current_page: number
  last_page: number
  total: number
  per_page: number
}

const emptyForm: PackageForm = {
  name: '',
  description: '',
  price: '',
  credits: '',
  status: 'active',
}

const inputClass =
  'w-full rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-[#62738c] focus:border-[#5088e8]'

const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50'

export default function PackagesPage() {
  const [packages, setPackages] = useState<PackageItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const [pagination, setPagination] = useState<Pagination>({
    current_page: 1,
    last_page: 1,
    total: 0,
    per_page: 10,
  })

  const [modal, setModal] = useState<'create' | 'edit' | 'view' | null>(null)
  const [selectedPackage, setSelectedPackage] = useState<PackageItem | null>(null)
  const [form, setForm] = useState<PackageForm>(emptyForm)
  const [saving, setSaving] = useState(false)

  const fetchPackages = useCallback(async (page = 1) => {
    setLoading(true)
    setError('')

    try {
      const response = await api.get('/packages', {
        params: {
          page,
          per_page: 10,
          search: search || undefined,
          status: statusFilter || undefined,
        },
      })

      setPackages(response.data.data)
      setPagination({
        current_page: response.data.current_page,
        last_page: response.data.last_page,
        total: response.data.total,
        per_page: response.data.per_page,
      })
    } catch (err: any) {
      setError(err.response?.data?.message || 'Unable to load packages.')
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter])

  useEffect(() => {
    fetchPackages(1)
  }, [fetchPackages])

  function openCreateModal() {
    setSelectedPackage(null)
    setForm(emptyForm)
    setModal('create')
    setError('')
  }

  async function openPackageModal(item: PackageItem, mode: 'view' | 'edit') {
    setError('')

    try {
      const response = await api.get(`/packages/${item.id}`)
      const selected = response.data.data as PackageItem

      setSelectedPackage(selected)
      setForm({
        name: selected.name,
        description: selected.description || '',
        price: String(selected.price),
        credits: String(selected.credits),
        status: selected.status,
      })
      setModal(mode)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Unable to load package details.')
    }
  }

  function closeModal() {
    setModal(null)
    setSelectedPackage(null)
    setForm(emptyForm)
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      price: Number(form.price),
      credits: Number(form.credits),
      status: form.status,
    }

    try {
      if (modal === 'edit' && selectedPackage) {
        await api.put(`/packages/${selectedPackage.id}`, payload)
        setMessage('Package updated successfully.')
      } else {
        await api.post('/packages', payload)
        setMessage('Package created successfully.')
      }

      closeModal()
      await fetchPackages(1)
    } catch (err: any) {
      const validationErrors = err.response?.data?.errors
      const firstError = validationErrors
        ? Object.values(validationErrors).flat()[0]
        : null

      setError(
        String(firstError || err.response?.data?.message || 'Unable to save package.')
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(item: PackageItem) {
    if (!window.confirm(`Delete package "${item.name}"?`)) return

    setError('')
    setMessage('')

    try {
      await api.delete(`/packages/${item.id}`)
      setMessage('Package deleted successfully.')

      const nextPage =
        packages.length === 1 && pagination.current_page > 1
          ? pagination.current_page - 1
          : pagination.current_page

      await fetchPackages(nextPage)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Unable to delete package.')
    }
  }

  async function toggleStatus(item: PackageItem) {
    const newStatus = item.status === 'active' ? 'inactive' : 'active'

    setError('')
    setMessage('')

    try {
      await api.put(`/packages/${item.id}`, { status: newStatus })
      setMessage(`Package marked ${newStatus}.`)
      await fetchPackages(pagination.current_page)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Unable to update package status.')
    }
  }

  function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(searchInput.trim())
  }

  function resetFilters() {
    setSearchInput('')
    setSearch('')
    setStatusFilter('')
  }

  const activeCount = packages.filter(item => item.status === 'active').length
  const inactiveCount = packages.filter(item => item.status === 'inactive').length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#1d3d6d] text-[#80adff]">
              <Package size={22} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">Packages</h1>
              <p className="mt-1 text-sm text-[#8291a7]">
                Manage subscription packages and calling credits
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={openCreateModal}
          className={`${buttonClass} bg-[#3479e8] text-white hover:bg-[#2868d0]`}
        >
          <Plus size={17} />
          Add Package
        </button>
      </div>

      {/* Notifications */}
      {message && (
        <div className="flex items-center gap-2 rounded-lg border border-[#23634d] bg-[#12382d] px-4 py-3 text-sm text-[#72ddb1]">
          <CheckCircle size={17} />
          {message}
          <button className="ml-auto" onClick={() => setMessage('')}>
            <X size={16} />
          </button>
        </div>
      )}

      {error && !modal && (
        <div className="flex items-center gap-2 rounded-lg border border-[#713c46] bg-[#3a2029] px-4 py-3 text-sm text-[#ff9aa8]">
          <AlertCircle size={17} />
          {error}
          <button className="ml-auto" onClick={() => setError('')}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard
          icon={<Layers size={20} />}
          label="Total Packages"
          value={pagination.total}
          color="blue"
        />
        <SummaryCard
          icon={<CheckCircle size={20} />}
          label="Active on This Page"
          value={activeCount}
          color="green"
        />
        <SummaryCard
          icon={<Package size={20} />}
          label="Inactive on This Page"
          value={inactiveCount}
          color="orange"
        />
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-[#243149] bg-[#111c2d] p-4">
        <form onSubmit={handleSearch} className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#71839d]"
            />
            <input
              value={searchInput}
              onChange={event => setSearchInput(event.target.value)}
              placeholder="Search package name or description..."
              className={`${inputClass} pl-10`}
            />
          </div>

          <select
            value={statusFilter}
            onChange={event => setStatusFilter(event.target.value)}
            className={`${inputClass} lg:w-48`}
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          <button
            type="submit"
            className={`${buttonClass} bg-[#3479e8] text-white hover:bg-[#2868d0]`}
          >
            <Search size={16} />
            Search
          </button>

          <button
            type="button"
            onClick={resetFilters}
            className={`${buttonClass} border border-[#30415b] text-[#b6c4d7] hover:bg-[#1b2a40]`}
          >
            <RefreshCw size={16} />
            Reset
          </button>
        </form>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#243149] bg-[#111c2d]">
        <div className="flex items-center justify-between border-b border-[#243149] px-5 py-4">
          <div>
            <h2 className="font-semibold text-white">All Packages</h2>
            <p className="mt-1 text-xs text-[#8291a7]">
              {pagination.total} package(s) found
            </p>
          </div>
          <span className="rounded-md bg-[#1b2a40] px-3 py-1.5 text-xs text-[#9aabc2]">
            Page {pagination.current_page} of {pagination.last_page}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-[#162338] text-xs uppercase tracking-wide text-[#8291a7]">
              <tr>
                <th className="px-5 py-4 font-semibold">Package</th>
                <th className="px-5 py-4 font-semibold">Price</th>
                <th className="px-5 py-4 font-semibold">Credits</th>
                <th className="px-5 py-4 font-semibold">Status</th>
                <th className="px-5 py-4 text-right font-semibold">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#243149]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-[#8291a7]">
                    Loading packages...
                  </td>
                </tr>
              ) : packages.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-[#8291a7]">
                    <Package size={30} className="mx-auto mb-3 opacity-40" />
                    No packages found.
                  </td>
                </tr>
              ) : (
                packages.map(item => (
                  <tr key={item.id} className="transition hover:bg-[#17253a]">
                    <td className="px-5 py-4">
                      <div className="font-medium text-white">{item.name}</div>
                      <div className="mt-1 max-w-xs truncate text-xs text-[#8291a7]">
                        {item.description || 'No description'}
                      </div>
                    </td>

                    <td className="px-5 py-4 font-semibold text-white">
                      ₹{Number(item.price).toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>

                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-2 text-[#b6c4d7]">
                        <Coins size={15} className="text-[#e5b75b]" />
                        {item.credits.toLocaleString('en-IN')}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <button
                        onClick={() => toggleStatus(item)}
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          item.status === 'active'
                            ? 'bg-[#153d32] text-[#62d6a5]'
                            : 'bg-[#3c3030] text-[#e7a078]'
                        }`}
                        title="Click to change status"
                      >
                        {item.status === 'active' ? 'Active' : 'Inactive'}
                      </button>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        <ActionButton
                          title="View"
                          onClick={() => openPackageModal(item, 'view')}
                        >
                          <Eye size={16} />
                        </ActionButton>
                        <ActionButton
                          title="Edit"
                          onClick={() => openPackageModal(item, 'edit')}
                        >
                          <Pencil size={16} />
                        </ActionButton>
                        <ActionButton
                          title="Delete"
                          danger
                          onClick={() => handleDelete(item)}
                        >
                          <Trash2 size={16} />
                        </ActionButton>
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
            Showing {packages.length ? (pagination.current_page - 1) * pagination.per_page + 1 : 0}
            {' '}to {(pagination.current_page - 1) * pagination.per_page + packages.length}
            {' '}of {pagination.total} packages
          </p>

          <div className="flex items-center gap-2">
            <button
              disabled={loading || pagination.current_page <= 1}
              onClick={() => fetchPackages(pagination.current_page - 1)}
              className="rounded-lg border border-[#30415b] p-2 text-[#b6c4d7] hover:bg-[#1b2a40] disabled:opacity-40"
            >
              <ChevronLeft size={17} />
            </button>

            <span className="px-2 text-xs text-[#aab8cb]">
              {pagination.current_page} / {pagination.last_page}
            </span>

            <button
              disabled={loading || pagination.current_page >= pagination.last_page}
              onClick={() => fetchPackages(pagination.current_page + 1)}
              className="rounded-lg border border-[#30415b] p-2 text-[#b6c4d7] hover:bg-[#1b2a40] disabled:opacity-40"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </div>

      {/* Create / Edit / View Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4">
          <div className="my-auto w-full max-w-lg rounded-xl border border-[#30415b] bg-[#111c2d] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#243149] px-5 py-4">
              <div>
                <h2 className="font-semibold text-white">
                  {modal === 'create'
                    ? 'Create Package'
                    : modal === 'edit'
                      ? 'Edit Package'
                      : 'Package Details'}
                </h2>
                <p className="mt-1 text-xs text-[#8291a7]">
                  {modal === 'view'
                    ? 'Package information'
                    : 'Enter the package details below'}
                </p>
              </div>

              <button
                onClick={closeModal}
                className="rounded-lg p-2 text-[#8291a7] hover:bg-[#243149] hover:text-white"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              {error && (
                <div className="rounded-lg border border-[#713c46] bg-[#3a2029] px-3 py-2 text-sm text-[#ff9aa8]">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-2 block text-xs font-medium text-[#b6c4d7]">
                  Package Name *
                </label>
                <input
                  required
                  maxLength={255}
                  disabled={modal === 'view'}
                  value={form.name}
                  onChange={event => setForm({ ...form, name: event.target.value })}
                  placeholder="e.g. Starter Package"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-[#b6c4d7]">
                  Description
                </label>
                <textarea
                  rows={3}
                  disabled={modal === 'view'}
                  value={form.description}
                  onChange={event => setForm({ ...form, description: event.target.value })}
                  placeholder="Describe this package..."
                  className={inputClass}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-medium text-[#b6c4d7]">
                    Price (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    disabled={modal === 'view'}
                    value={form.price}
                    onChange={event => setForm({ ...form, price: event.target.value })}
                    placeholder="999.00"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-[#b6c4d7]">
                    Calling Credits *
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    step="1"
                    disabled={modal === 'view'}
                    value={form.credits}
                    onChange={event => setForm({ ...form, credits: event.target.value })}
                    placeholder="1000"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-[#b6c4d7]">
                  Status
                </label>
                <select
                  disabled={modal === 'view'}
                  value={form.status}
                  onChange={event =>
                    setForm({ ...form, status: event.target.value as PackageForm['status'] })
                  }
                  className={inputClass}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 border-t border-[#243149] pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className={`${buttonClass} border border-[#30415b] text-[#b6c4d7] hover:bg-[#1b2a40]`}
                >
                  {modal === 'view' ? 'Close' : 'Cancel'}
                </button>

                {modal !== 'view' && (
                  <button
                    type="submit"
                    disabled={saving}
                    className={`${buttonClass} bg-[#3479e8] text-white hover:bg-[#2868d0]`}
                  >
                    {saving ? 'Saving...' : modal === 'create' ? 'Create Package' : 'Save Changes'}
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

function SummaryCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode
  label: string
  value: number
  color: 'blue' | 'green' | 'orange'
}) {
  const colors = {
    blue: 'bg-[#1d3d6d] text-[#80adff]',
    green: 'bg-[#153d32] text-[#62d6a5]',
    orange: 'bg-[#443522] text-[#e5b75b]',
  }

  return (
    <div className="rounded-xl border border-[#243149] bg-[#111c2d] p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-[#8291a7]">{label}</span>
        <div className={`grid h-10 w-10 place-items-center rounded-lg ${colors[color]}`}>
          {icon}
        </div>
      </div>
      <div className="mt-3 text-2xl font-bold text-white">{value}</div>
    </div>
  )
}

function ActionButton({
  children,
  title,
  onClick,
  danger = false,
}: {
  children: React.ReactNode
  title: string
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`rounded-lg p-2 transition ${
        danger
          ? 'text-[#d98791] hover:bg-[#492932] hover:text-[#ff9aa8]'
          : 'text-[#8fa3bf] hover:bg-[#243149] hover:text-white'
      }`}
    >
      {children}
    </button>
  )
}