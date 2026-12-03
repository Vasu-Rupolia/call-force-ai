import { useCallback, useEffect, useState } from 'react'
import {
  Receipt,
  Search,
  RefreshCw,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  AlertCircle,
  Clock,
  CreditCard,
  Wallet,
  Building2,
  Package,
  CalendarDays,
} from 'lucide-react'
import api from '../lib/api'

interface Purchase {
  id: number
  organization_id: number
  package_id: number | null
  package_name: string
  amount: string | number
  credits: number
  status: string
  razorpay_order_id: string | null
  razorpay_payment_id: string | null
  paid_at: string | null
  created_at: string
  organization?: {
    id: number
    name: string
    email?: string
  } | null
  package?: {
    id: number
    name: string
  } | null
  wallet_transaction?: {
    id: number
    type: string
    credits: number
    balance_before: number
    balance_after: number
    description: string | null
    wallet?: {
      id: number
      balance: number
    } | null
  } | null
}

interface Pagination {
  current_page: number
  last_page: number
  total: number
  per_page: number
}

const inputClass =
  'w-full rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-[#62738c] focus:border-[#5088e8]'

const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50'

function formatCurrency(value: string | number) {
  return `₹${Number(value).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function formatDate(value: string | null) {
  if (!value) return '—'

  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    paid: 'bg-[#153d32] text-[#62d6a5]',
    pending: 'bg-[#443522] text-[#e5b75b]',
    failed: 'bg-[#492932] text-[#ff9aa8]',
    refunded: 'bg-[#1d3d6d] text-[#80adff]',
  }

  const normalized = status.toLowerCase()

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
        styles[normalized] || 'bg-[#243149] text-[#b6c4d7]'
      }`}
    >
      {status.replaceAll('_', ' ')}
    </span>
  )
}

export default function PurchasesPage() {
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const [pagination, setPagination] = useState<Pagination>({
    current_page: 1,
    last_page: 1,
    total: 0,
    per_page: 15,
  })

  const [selectedPurchase, setSelectedPurchase] = useState<Purchase | null>(null)
  const [detailsLoading, setDetailsLoading] = useState(false)

  const fetchPurchases = useCallback(async (page = 1) => {
    setLoading(true)
    setError('')

    try {
      const response = await api.get('/package-purchases', {
        params: {
          page,
          per_page: 15,
          search: search || undefined,
          status: statusFilter || undefined,
          from_date: fromDate || undefined,
          to_date: toDate || undefined,
        },
      })

      setPurchases(response.data.data || [])
      setPagination({
        current_page: response.data.current_page,
        last_page: response.data.last_page,
        total: response.data.total,
        per_page: response.data.per_page,
      })
    } catch (err: any) {
      setError(err.response?.data?.message || 'Unable to load purchases.')
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, fromDate, toDate])

  useEffect(() => {
    fetchPurchases(1)
  }, [fetchPurchases])

  async function openDetails(item: Purchase) {
    setDetailsLoading(true)
    setError('')

    try {
      const response = await api.get(`/package-purchases/${item.id}`)
      setSelectedPurchase(response.data.purchase)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Unable to load purchase details.')
    } finally {
      setDetailsLoading(false)
    }
  }

  function resetFilters() {
    setSearchInput('')
    setSearch('')
    setStatusFilter('')
    setFromDate('')
    setToDate('')
  }

  function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(searchInput.trim())
  }

  const paidCount = purchases.filter(item => item.status === 'paid').length
  const pendingCount = purchases.filter(item => item.status === 'pending').length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#1d3d6d] text-[#80adff]">
            <Receipt size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Purchases</h1>
            <p className="mt-1 text-sm text-[#8291a7]">
              View package purchases and payment transactions
            </p>
          </div>
        </div>

        <button
          onClick={() => fetchPurchases(pagination.current_page)}
          disabled={loading}
          className={`${buttonClass} border border-[#30415b] text-[#b6c4d7] hover:bg-[#1b2a40]`}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Error */}
      {error && (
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
          icon={<Receipt size={20} />}
          label="Total Purchases"
          value={pagination.total.toLocaleString('en-IN')}
          color="blue"
        />
        <SummaryCard
          icon={<CheckCircle size={20} />}
          label="Paid on This Page"
          value={paidCount.toString()}
          color="green"
        />
        <SummaryCard
          icon={<Clock size={20} />}
          label="Pending on This Page"
          value={pendingCount.toString()}
          color="orange"
        />
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-[#243149] bg-[#111c2d] p-4">
        <form onSubmit={handleSearch} className="space-y-3">
          <div className="flex flex-col gap-3 lg:flex-row">
            <div className="relative flex-1">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#71839d]"
              />
              <input
                value={searchInput}
                onChange={event => setSearchInput(event.target.value)}
                placeholder="Search organization or package..."
                className={`${inputClass} pl-10`}
              />
            </div>

            <select
              value={statusFilter}
              onChange={event => setStatusFilter(event.target.value)}
              className={`${inputClass} lg:w-48`}
            >
              <option value="">All Statuses</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>

            <button
              type="submit"
              className={`${buttonClass} bg-[#3479e8] text-white hover:bg-[#2868d0]`}
            >
              <Search size={16} />
              Search
            </button>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-2">
              <CalendarDays size={16} className="shrink-0 text-[#8291a7]" />
              <input
                type="date"
                value={fromDate}
                onChange={event => setFromDate(event.target.value)}
                className={inputClass}
                aria-label="From date"
              />
              <span className="text-xs text-[#8291a7]">to</span>
              <input
                type="date"
                value={toDate}
                min={fromDate || undefined}
                onChange={event => setToDate(event.target.value)}
                className={inputClass}
                aria-label="To date"
              />
            </div>

            <button
              type="button"
              onClick={resetFilters}
              className={`${buttonClass} border border-[#30415b] text-[#b6c4d7] hover:bg-[#1b2a40]`}
            >
              <RefreshCw size={16} />
              Reset Filters
            </button>
          </div>
        </form>
      </div>

      {/* Purchase table */}
      <div className="overflow-hidden rounded-xl border border-[#243149] bg-[#111c2d]">
        <div className="flex flex-col justify-between gap-2 border-b border-[#243149] px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-white">Purchase History</h2>
            <p className="mt-1 text-xs text-[#8291a7]">
              {pagination.total} purchase(s) found
            </p>
          </div>
          <span className="w-fit rounded-md bg-[#1b2a40] px-3 py-1.5 text-xs text-[#9aabc2]">
            Page {pagination.current_page} of {pagination.last_page}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-[#162338] text-xs uppercase tracking-wide text-[#8291a7]">
              <tr>
                <th className="px-5 py-4 font-semibold">Purchase</th>
                <th className="px-5 py-4 font-semibold">Organization</th>
                <th className="px-5 py-4 font-semibold">Amount</th>
                <th className="px-5 py-4 font-semibold">Credits</th>
                <th className="px-5 py-4 font-semibold">Status</th>
                <th className="px-5 py-4 font-semibold">Date</th>
                <th className="px-5 py-4 text-right font-semibold">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#243149]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-[#8291a7]">
                    Loading purchases...
                  </td>
                </tr>
              ) : purchases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-[#8291a7]">
                    <Receipt size={30} className="mx-auto mb-3 opacity-40" />
                    No purchases found.
                  </td>
                </tr>
              ) : (
                purchases.map(item => (
                  <tr key={item.id} className="transition hover:bg-[#17253a]">
                    <td className="px-5 py-4">
                      <div className="font-medium text-white">
                        {item.package_name}
                      </div>
                      <div className="mt-1 text-xs text-[#8291a7]">
                        Purchase #{item.id}
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <div className="font-medium text-[#dce5f2]">
                        {item.organization?.name || `Organization #${item.organization_id}`}
                      </div>
                      <div className="mt-1 text-xs text-[#8291a7]">
                        {item.organization?.email || '—'}
                      </div>
                    </td>

                    <td className="px-5 py-4 font-semibold text-white">
                      {formatCurrency(item.amount)}
                    </td>

                    <td className="px-5 py-4 text-[#b6c4d7]">
                      {Number(item.credits).toLocaleString('en-IN')}
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={item.status} />
                    </td>

                    <td className="px-5 py-4 text-xs text-[#aab8cb]">
                      {formatDate(item.created_at)}
                    </td>

                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => openDetails(item)}
                        disabled={detailsLoading}
                        title="View purchase details"
                        className="rounded-lg p-2 text-[#8fa3bf] transition hover:bg-[#243149] hover:text-white"
                      >
                        <Eye size={17} />
                      </button>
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
            Showing {purchases.length
              ? (pagination.current_page - 1) * pagination.per_page + 1
              : 0}
            {' '}to {(pagination.current_page - 1) * pagination.per_page + purchases.length}
            {' '}of {pagination.total} purchases
          </p>

          <div className="flex items-center gap-2">
            <button
              disabled={loading || pagination.current_page <= 1}
              onClick={() => fetchPurchases(pagination.current_page - 1)}
              className="rounded-lg border border-[#30415b] p-2 text-[#b6c4d7] hover:bg-[#1b2a40] disabled:opacity-40"
            >
              <ChevronLeft size={17} />
            </button>

            <span className="px-2 text-xs text-[#aab8cb]">
              {pagination.current_page} / {pagination.last_page}
            </span>

            <button
              disabled={loading || pagination.current_page >= pagination.last_page}
              onClick={() => fetchPurchases(pagination.current_page + 1)}
              className="rounded-lg border border-[#30415b] p-2 text-[#b6c4d7] hover:bg-[#1b2a40] disabled:opacity-40"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </div>

      {/* Purchase details modal */}
      {selectedPurchase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4">
          <div className="my-auto w-full max-w-2xl rounded-xl border border-[#30415b] bg-[#111c2d] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#243149] px-5 py-4">
              <div>
                <h2 className="font-semibold text-white">Purchase Details</h2>
                <p className="mt-1 text-xs text-[#8291a7]">
                  Purchase #{selectedPurchase.id}
                </p>
              </div>
              <button
                onClick={() => setSelectedPurchase(null)}
                className="rounded-lg p-2 text-[#8291a7] hover:bg-[#243149] hover:text-white"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-[#8291a7]">Purchase Amount</p>
                  <p className="mt-1 text-2xl font-bold text-white">
                    {formatCurrency(selectedPurchase.amount)}
                  </p>
                </div>
                <StatusBadge status={selectedPurchase.status} />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <DetailCard
                  icon={<Package size={17} />}
                  label="Package"
                  value={selectedPurchase.package_name}
                />
                <DetailCard
                  icon={<CreditCard size={17} />}
                  label="Credits"
                  value={Number(selectedPurchase.credits).toLocaleString('en-IN')}
                />
                <DetailCard
                  icon={<Building2 size={17} />}
                  label="Organization"
                  value={selectedPurchase.organization?.name || `#${selectedPurchase.organization_id}`}
                />
                <DetailCard
                  icon={<CalendarDays size={17} />}
                  label="Created At"
                  value={formatDate(selectedPurchase.created_at)}
                />
                <DetailCard
                  icon={<CheckCircle size={17} />}
                  label="Paid At"
                  value={formatDate(selectedPurchase.paid_at)}
                />
                <DetailCard
                  icon={<Receipt size={17} />}
                  label="Package ID"
                  value={selectedPurchase.package_id?.toString() || '—'}
                />
              </div>

              <div className="rounded-xl border border-[#243149] bg-[#0c1422] p-4">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                  <CreditCard size={17} className="text-[#80adff]" />
                  Razorpay Information
                </h3>

                <InfoRow
                  label="Order ID"
                  value={selectedPurchase.razorpay_order_id}
                />
                <InfoRow
                  label="Payment ID"
                  value={selectedPurchase.razorpay_payment_id}
                />
              </div>

              {selectedPurchase.wallet_transaction && (
                <div className="rounded-xl border border-[#23634d] bg-[#102b25] p-4">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#72ddb1]">
                    <Wallet size={17} />
                    Wallet Credit Transaction
                  </h3>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <DetailCard
                      icon={<CreditCard size={16} />}
                      label="Credits Added"
                      value={Number(selectedPurchase.wallet_transaction.credits).toLocaleString('en-IN')}
                    />
                    <DetailCard
                      icon={<Wallet size={16} />}
                      label="Balance Before"
                      value={Number(selectedPurchase.wallet_transaction.balance_before).toLocaleString('en-IN')}
                    />
                    <DetailCard
                      icon={<Wallet size={16} />}
                      label="Balance After"
                      value={Number(selectedPurchase.wallet_transaction.balance_after).toLocaleString('en-IN')}
                    />
                  </div>

                  {selectedPurchase.wallet_transaction.description && (
                    <p className="mt-3 text-xs text-[#a5cdbd]">
                      {selectedPurchase.wallet_transaction.description}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end border-t border-[#243149] px-5 py-4">
              <button
                onClick={() => setSelectedPurchase(null)}
                className={`${buttonClass} border border-[#30415b] text-[#b6c4d7] hover:bg-[#1b2a40]`}
              >
                Close
              </button>
            </div>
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
  value: string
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

function DetailCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className="rounded-lg border border-[#243149] bg-[#162338] p-3">
      <div className="flex items-center gap-2 text-xs text-[#8291a7]">
        {icon}
        {label}
      </div>
      <p className="mt-2 break-words text-sm font-medium text-white">{value}</p>
    </div>
  )
}

function InfoRow({
  label,
  value,
}: {
  label: string
  value: string | null
}) {
  return (
    <div className="flex flex-col gap-1 border-b border-[#243149] py-2 last:border-0 sm:flex-row sm:justify-between">
      <span className="text-xs text-[#8291a7]">{label}</span>
      <span className="break-all text-xs text-[#dce5f2]">{value || '—'}</span>
    </div>
  )
}