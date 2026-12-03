import { useCallback, useEffect, useState } from 'react'
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Download,
  Filter,
  RefreshCw,
  Search,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import api from '../lib/api'

interface Organization {
  id: number
  name: string
}

interface FinanceTotals {
  total_calls: number
  revenue: number
  cost: number
  profit: number
  margin_percentage: number
}

interface OrganizationSummary {
  id: number
  name: string
  total_calls: number
  revenue: number
  cost: number
  profit: number
  margin_percentage: number
}

interface MonthlySummary {
  month: string
  revenue: number
  cost: number
  profit: number
}

interface CallRecord {
  id: number
  organization_id: number
  agent_id: number | null
  phone_number: string
  direction: string
  status: string
  duration_seconds: number
  credits_used: number
  cost: string | number
  revenue: string | number
  started_at: string | null
  organization?: Organization
  agent?: { id: number; name: string }
}

interface Pagination {
  current_page: number
  last_page: number
  total: number
  per_page: number
}

interface Filters {
  organization_id: string
  from: string
  to: string
  status: string
  direction: string
  search: string
}

const initialFilters: Filters = {
  organization_id: '',
  from: '',
  to: '',
  status: '',
  direction: '',
  search: '',
}

const currency = (value: number | string) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)

const number = (value: number | string) =>
  new Intl.NumberFormat('en-IN').format(Number(value) || 0)

const formatDate = (value: string | null) => {
  if (!value) return '—'

  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const monthLabel = (value: string) => {
  const [year, month] = value.split('-').map(Number)
  return new Date(year, month - 1).toLocaleDateString('en-IN', {
    month: 'short',
    year: '2-digit',
  })
}

function SummaryCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
}: {
  title: string
  value: string
  subtitle: string
  icon: typeof Activity
  color: string
}) {
  return (
    <div className="rounded-xl border border-[#243149] bg-[#111c2d] p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-[#8291a7]">{title}</p>
        <div className={`rounded-lg p-2 ${color}`}>
          <Icon size={19} />
        </div>
      </div>
      <p className="mt-4 text-2xl font-bold text-white">{value}</p>
      <p className="mt-1 text-xs text-[#8291a7]">{subtitle}</p>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    completed: 'bg-emerald-500/10 text-emerald-400',
    failed: 'bg-red-500/10 text-red-400',
    no_answer: 'bg-amber-500/10 text-amber-400',
    busy: 'bg-orange-500/10 text-orange-400',
  }

  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
        styles[status] || 'bg-slate-500/10 text-slate-400'
      }`}
    >
      {status.replace('_', ' ')}
    </span>
  )
}

export default function FinancePage() {
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [draftFilters, setDraftFilters] = useState<Filters>(initialFilters)
  const [filters, setFilters] = useState<Filters>(initialFilters)

  const [totals, setTotals] = useState<FinanceTotals>({
    total_calls: 0,
    revenue: 0,
    cost: 0,
    profit: 0,
    margin_percentage: 0,
  })
  const [organizationSummary, setOrganizationSummary] = useState<OrganizationSummary[]>([])
  const [monthlySummary, setMonthlySummary] = useState<MonthlySummary[]>([])

  const [calls, setCalls] = useState<CallRecord[]>([])
  const [pagination, setPagination] = useState<Pagination>({
    current_page: 1,
    last_page: 1,
    total: 0,
    per_page: 15,
  })

  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')

  const summaryParams = {
    organization_id: filters.organization_id || undefined,
    from: filters.from || undefined,
    to: filters.to || undefined,
  }

  const ledgerParams = {
    ...summaryParams,
    status: filters.status || undefined,
    direction: filters.direction || undefined,
    search: filters.search.trim() || undefined,
    page,
    per_page: 15,
  }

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

  const loadFinance = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const [summaryResponse, ledgerResponse] = await Promise.all([
        api.get('/finance/summary', { params: summaryParams }),
        api.get('/finance/ledger', { params: ledgerParams }),
      ])

      const summary = summaryResponse.data

      setTotals(summary.totals || {
        total_calls: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
        margin_percentage: 0,
      })
      setOrganizationSummary(summary.organizations || [])
      setMonthlySummary(summary.monthly_profit_loss || [])

      setCalls(ledgerResponse.data.data || [])
      setPagination({
        current_page: ledgerResponse.data.current_page || 1,
        last_page: ledgerResponse.data.last_page || 1,
        total: ledgerResponse.data.total || 0,
        per_page: ledgerResponse.data.per_page || 15,
      })
    } catch (err) {
      const message =
        (err as { response?: { data?: { message?: string } } }).response?.data?.message
      setError(message || 'Unable to load finance data. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [
    filters.organization_id,
    filters.from,
    filters.to,
    filters.status,
    filters.direction,
    filters.search,
    page,
  ])

  useEffect(() => {
    loadOrganizations()
  }, [loadOrganizations])

  useEffect(() => {
    loadFinance()
  }, [loadFinance])

  const updateDraft = (field: keyof Filters, value: string) => {
    setDraftFilters((current) => ({ ...current, [field]: value }))
  }

  const applyFilters = (event: React.FormEvent) => {
    event.preventDefault()
    setPage(1)
    setFilters({ ...draftFilters })
  }

  const resetFilters = () => {
    setDraftFilters(initialFilters)
    setFilters(initialFilters)
    setPage(1)
  }

  const exportLedger = async () => {
    setExporting(true)

    try {
      const response = await api.get('/finance/export', {
        params: {
          organization_id: filters.organization_id || undefined,
          from: filters.from || undefined,
          to: filters.to || undefined,
          status: filters.status || undefined,
          direction: filters.direction || undefined,
          search: filters.search.trim() || undefined,
        },
        responseType: 'blob',
      })

      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      link.download = 'finance-ledger.csv'
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch {
      setError('Unable to export finance ledger.')
    } finally {
      setExporting(false)
    }
  }

  const chartData = monthlySummary.map((item) => ({
    ...item,
    label: monthLabel(item.month),
  }))

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Finance</h1>
          <p className="mt-1 text-sm text-[#8291a7]">
            Revenue, expenses, profit and call transaction ledger
          </p>
        </div>

        <button
          onClick={loadFinance}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg border border-[#30415b] px-4 py-2.5 text-sm text-white transition hover:bg-[#1a2940] disabled:opacity-50"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <SummaryCard
          title="Total Calls"
          value={number(totals.total_calls)}
          subtitle="Calls matching date and organization filters"
          icon={Activity}
          color="bg-blue-500/10 text-blue-400"
        />
        <SummaryCard
          title="Revenue"
          value={currency(totals.revenue)}
          subtitle="Total call revenue"
          icon={TrendingUp}
          color="bg-emerald-500/10 text-emerald-400"
        />
        <SummaryCard
          title="Total Cost"
          value={currency(totals.cost)}
          subtitle="Total call cost"
          icon={TrendingDown}
          color="bg-orange-500/10 text-orange-400"
        />
        <SummaryCard
          title="Net Profit"
          value={currency(totals.profit)}
          subtitle="Revenue minus cost"
          icon={Wallet}
          color="bg-violet-500/10 text-violet-400"
        />
        <SummaryCard
          title="Profit Margin"
          value={`${Number(totals.margin_percentage).toFixed(2)}%`}
          subtitle="Profit as a percentage of revenue"
          icon={CircleDollarSign}
          color="bg-cyan-500/10 text-cyan-400"
        />
      </div>

      <form
        onSubmit={applyFilters}
        className="rounded-xl border border-[#243149] bg-[#111c2d] p-5"
      >
        <div className="mb-4 flex items-center gap-2">
          <Filter size={17} className="text-blue-400" />
          <h2 className="font-semibold text-white">Finance Filters</h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <select
            value={draftFilters.organization_id}
            onChange={(e) => updateDraft('organization_id', e.target.value)}
            className="rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500"
          >
            <option value="">All Organizations</option>
            {organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {organization.name}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={draftFilters.from}
            onChange={(e) => updateDraft('from', e.target.value)}
            className="rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500"
            aria-label="From date"
          />

          <input
            type="date"
            value={draftFilters.to}
            onChange={(e) => updateDraft('to', e.target.value)}
            className="rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500"
            aria-label="To date"
          />

          <select
            value={draftFilters.status}
            onChange={(e) => updateDraft('status', e.target.value)}
            className="rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500"
          >
            <option value="">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
            <option value="no_answer">No Answer</option>
            <option value="busy">Busy</option>
          </select>

          <select
            value={draftFilters.direction}
            onChange={(e) => updateDraft('direction', e.target.value)}
            className="rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500"
          >
            <option value="">All Directions</option>
            <option value="inbound">Inbound</option>
            <option value="outbound">Outbound</option>
          </select>

          <input
            type="text"
            value={draftFilters.search}
            onChange={(e) => updateDraft('search', e.target.value)}
            placeholder="Phone or organization"
            className="min-w-0 rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-2.5 text-sm text-white outline-none placeholder:text-[#65758c] focus:border-blue-500"
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="submit"
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-500"
          >
            <Search size={16} />
            Apply Filters
          </button>
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-lg border border-[#30415b] px-4 py-2.5 text-sm text-[#b4c0d0] transition hover:bg-[#1a2940]"
          >
            Reset
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <section className="rounded-xl border border-[#243149] bg-[#111c2d] p-5">
          <div className="mb-5">
            <h2 className="font-semibold text-white">Monthly Profit & Loss</h2>
            <p className="mt-1 text-xs text-[#8291a7]">
              Revenue and cost by month
            </p>
          </div>

          {chartData.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid stroke="#243149" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="label"
                    stroke="#8291a7"
                    tick={{ fontSize: 12 }}
                  />
                  <YAxis
                    stroke="#8291a7"
                    tick={{ fontSize: 11 }}
                    tickFormatter={(value) => `₹${number(value)}`}
                  />
                  <Tooltip
                    contentStyle={{
                      background: '#111c2d',
                      border: '1px solid #30415b',
                      borderRadius: 8,
                      color: '#fff',
                    }}
                    formatter={(value) => currency(Number(value ?? 0))}
                  />
                  <Legend />
                  <Bar dataKey="revenue" name="Revenue" fill="#22c55e" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="cost" name="Cost" fill="#f97316" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-72 items-center justify-center text-sm text-[#8291a7]">
              No monthly finance data available
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#243149] bg-[#111c2d] p-5">
          <div className="mb-5">
            <h2 className="font-semibold text-white">Organization Performance</h2>
            <p className="mt-1 text-xs text-[#8291a7]">
              Revenue, cost and profit by organization
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#243149] text-xs uppercase text-[#8291a7]">
                  <th className="pb-3 pr-3 font-medium">Organization</th>
                  <th className="pb-3 pr-3 font-medium">Calls</th>
                  <th className="pb-3 pr-3 font-medium">Revenue</th>
                  <th className="pb-3 font-medium">Profit</th>
                </tr>
              </thead>
              <tbody>
                {organizationSummary.map((organization) => (
                  <tr key={organization.id} className="border-b border-[#243149]/70 last:border-0">
                    <td className="py-3 pr-3 font-medium text-white">
                      {organization.name}
                    </td>
                    <td className="py-3 pr-3 text-[#b4c0d0]">
                      {number(organization.total_calls)}
                    </td>
                    <td className="py-3 pr-3 text-emerald-400">
                      {currency(organization.revenue)}
                    </td>
                    <td className={`py-3 ${Number(organization.profit) >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {currency(organization.profit)}
                    </td>
                  </tr>
                ))}
                {organizationSummary.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-[#8291a7]">
                      No organization data available
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-xl border border-[#243149] bg-[#111c2d]">
        <div className="flex flex-col justify-between gap-3 border-b border-[#243149] p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-white">Call Finance Ledger</h2>
            <p className="mt-1 text-xs text-[#8291a7]">
              {number(pagination.total)} records found
            </p>
          </div>

          <button
            onClick={exportLedger}
            disabled={exporting || calls.length === 0}
            className="flex items-center justify-center gap-2 rounded-lg border border-[#30415b] px-4 py-2.5 text-sm text-white transition hover:bg-[#1a2940] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={16} />
            {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="bg-[#0c1422]/60">
              <tr className="text-xs uppercase text-[#8291a7]">
                <th className="px-5 py-3 font-medium">Call</th>
                <th className="px-5 py-3 font-medium">Organization</th>
                <th className="px-5 py-3 font-medium">Agent</th>
                <th className="px-5 py-3 font-medium">Direction</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Duration</th>
                <th className="px-5 py-3 font-medium">Credits</th>
                <th className="px-5 py-3 font-medium">Cost</th>
                <th className="px-5 py-3 font-medium">Revenue</th>
                <th className="px-5 py-3 font-medium">Profit</th>
                <th className="px-5 py-3 font-medium">Date</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={11} className="px-5 py-14 text-center text-[#8291a7]">
                    Loading finance ledger...
                  </td>
                </tr>
              ) : calls.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-5 py-14 text-center text-[#8291a7]">
                    No call records found
                  </td>
                </tr>
              ) : (
                calls.map((call) => {
                  const profit = Number(call.revenue) - Number(call.cost)

                  return (
                    <tr key={call.id} className="border-t border-[#243149]/70 transition hover:bg-[#1a2940]/40">
                      <td className="px-5 py-3 font-medium text-white">
                        #{call.id}
                        <p className="mt-1 text-xs text-[#8291a7]">
                          {call.phone_number}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-[#d1d9e5]">
                        {call.organization?.name || '—'}
                      </td>
                      <td className="px-5 py-3 text-[#b4c0d0]">
                        {call.agent?.name || '—'}
                      </td>
                      <td className="px-5 py-3 capitalize text-[#b4c0d0]">
                        {call.direction}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge status={call.status} />
                      </td>
                      <td className="px-5 py-3 text-[#b4c0d0]">
                        {number(call.duration_seconds)} sec
                      </td>
                      <td className="px-5 py-3 text-[#b4c0d0]">
                        {number(call.credits_used)}
                      </td>
                      <td className="px-5 py-3 text-orange-400">
                        {currency(call.cost)}
                      </td>
                      <td className="px-5 py-3 text-emerald-400">
                        {currency(call.revenue)}
                      </td>
                      <td className={`px-5 py-3 font-medium ${profit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {currency(profit)}
                      </td>
                      <td className="px-5 py-3 text-xs text-[#8291a7]">
                        {formatDate(call.started_at)}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col justify-between gap-3 border-t border-[#243149] px-5 py-4 sm:flex-row sm:items-center">
          <p className="text-xs text-[#8291a7]">
            Page {pagination.current_page} of {pagination.last_page} · {number(pagination.total)} total records
          </p>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1 || loading}
              className="rounded-lg border border-[#30415b] p-2 text-white transition hover:bg-[#1a2940] disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft size={17} />
            </button>
            <button
              onClick={() => setPage((current) => Math.min(pagination.last_page, current + 1))}
              disabled={page >= pagination.last_page || loading}
              className="rounded-lg border border-[#30415b] p-2 text-white transition hover:bg-[#1a2940] disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}