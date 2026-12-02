import { useEffect, useState } from 'react'
import {
  Building2,
  Bot,
  PhoneCall,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  IndianRupee,
  RefreshCw,
} from 'lucide-react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import api from '../lib/api'

interface DashboardData {
  statistics: {
    organizations: { total: number; active: number }
    agents: { total: number; active: number }
    calls_this_month: number
    completed_calls_this_month: number
    revenue_this_month: number
    cost_this_month: number
    profit_this_month: number
  }
  monthly_finance: {
    month: string
    revenue: number
    cost: number
    profit: number
  }[]
}

const money = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value || 0)

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadDashboard() {
    setLoading(true)
    setError('')

    try {
      const response = await api.get('/dashboard')
      setData(response.data)
    } catch {
      setError('Unable to load dashboard data. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  if (loading) {
    return (
      <div className="grid min-h-[250px] place-items-center text-[13px] text-[#91a3bc]">
        Loading dashboard...
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-[#27364d] bg-[#131f31] p-9 text-center text-[#aab8cb]">
        <p>{error || 'Dashboard data unavailable.'}</p>

        <button
          className="mx-auto mt-4 flex items-center gap-2 rounded-lg border border-[#33445d] bg-[#172438] px-4 py-2.5 text-xs text-[#c3cede] transition hover:border-[#5489e7] hover:text-white"
          onClick={loadDashboard}
        >
          <RefreshCw size={16} />
          Retry
        </button>
      </div>
    )
  }

  const stats = data.statistics

  const cards = [
    {
      title: 'Organizations',
      value: stats.organizations.total,
      subtitle: `${stats.organizations.active} active organizations`,
      icon: Building2,
      color: 'blue',
    },
    {
      title: 'AI Agents',
      value: stats.agents.total,
      subtitle: `${stats.agents.active} active agents`,
      icon: Bot,
      color: 'purple',
    },
    {
      title: 'Calls This Month',
      value: stats.calls_this_month.toLocaleString('en-IN'),
      subtitle: `${stats.completed_calls_this_month} completed calls`,
      icon: PhoneCall,
      color: 'cyan',
    },
    {
      title: 'Completed Calls',
      value: stats.completed_calls_this_month.toLocaleString('en-IN'),
      subtitle: 'Successfully completed this month',
      icon: CheckCircle2,
      color: 'green',
    },
  ]

  const iconColors: Record<string, string> = {
    blue: 'bg-blue-500/10 text-[#68a1ff]',
    purple: 'bg-purple-500/10 text-[#b18aff]',
    cyan: 'bg-cyan-500/10 text-[#48c9e5]',
    green: 'bg-emerald-500/10 text-[#42d69a]',
  }

  const financeCards = [
    {
      title: 'Monthly Revenue',
      value: money(stats.revenue_this_month),
      note: 'Revenue generated this month',
      icon: TrendingUp,
      color: 'text-[#78a8ff]',
    },
    {
      title: 'Monthly Cost',
      value: money(stats.cost_this_month),
      note: 'Operational calling cost',
      icon: TrendingDown,
      color: 'text-[#f5ad68]',
    },
    {
      title: 'Monthly Profit',
      value: money(stats.profit_this_month),
      note: 'Revenue minus cost',
      icon: IndianRupee,
      color: 'text-[#43d69b]',
    },
  ]

  return (
    <div className="space-y-5">
      {/* Page heading */}
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span className="text-[10px] font-bold tracking-[1.5px] text-[#679cff]">
            OVERVIEW
          </span>

          <h1 className="my-2 text-[27px] font-bold tracking-[-0.7px] text-white">
            Dashboard
          </h1>

          <p className="text-[13px] text-[#8795aa]">
            Monitor your calling platform's performance.
          </p>
        </div>

        <button
          onClick={loadDashboard}
          className="flex items-center justify-center gap-2 rounded-lg border border-[#33445d] bg-[#172438] px-4 py-2.5 text-xs text-[#c3cede] transition hover:border-[#5489e7] hover:text-white"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Statistics */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4">
        {cards.map(card => {
          const Icon = card.icon

          return (
            <article
              key={card.title}
              className="min-w-0 rounded-xl border border-[#27364d] bg-[#131f31] p-5"
            >
              <div className={`mb-4 grid h-10 w-10 place-items-center rounded-lg ${iconColors[card.color]}`}>
                <Icon size={21} />
              </div>

              <p className="text-xs text-[#94a3b8]">
                {card.title}
              </p>

              <h2 className="my-2 text-[26px] font-bold tracking-[-0.7px] text-white">
                {card.value}
              </h2>

              <span className="text-[10px] text-[#71829a]">
                {card.subtitle}
              </span>
            </article>
          )
        })}
      </section>

      {/* Financial cards */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:gap-4">
        {financeCards.map(card => {
          const Icon = card.icon

          return (
            <article
              key={card.title}
              className="rounded-xl border border-[#27364d] bg-[#131f31] p-5"
            >
              <div className="flex items-center gap-3 text-xs text-[#9eacc0]">
                <div className="grid h-[34px] w-[34px] place-items-center rounded-lg bg-[#26364e]">
                  <Icon size={19} className={card.color} />
                </div>

                <span>{card.title}</span>
              </div>

              <h2 className="my-4 text-2xl font-bold text-white">
                {card.value}
              </h2>

              <span className="text-[10px] text-[#71829a]">
                {card.note}
              </span>
            </article>
          )
        })}
      </section>

      {/* Finance chart */}
      <section className="rounded-xl border border-[#27364d] bg-[#131f31] p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-[15px] font-bold text-white">
              Financial Performance
            </h3>

            <p className="mt-1 text-[11px] text-[#8190a5]">
              Revenue and cost over the last six months
            </p>
          </div>

          <span className="w-fit rounded-md bg-[#202f45] px-3 py-2 text-[9px] tracking-[0.8px] text-[#8da0ba]">
            LAST 6 MONTHS
          </span>
        </div>

        <div className="mt-6 h-[280px] w-full sm:h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.monthly_finance}>
              <defs>
                <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4f8cff" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#4f8cff" stopOpacity={0} />
                </linearGradient>

                <linearGradient id="costGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e55" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#f59e55" stopOpacity={0} />
                </linearGradient>
              </defs>

              <CartesianGrid strokeDasharray="3 3" stroke="#263246" />

              <XAxis
                dataKey="month"
                stroke="#8b98aa"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
              />

              <YAxis
                stroke="#8b98aa"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
                tickFormatter={value => `₹${value}`}
              />

              <Tooltip
                contentStyle={{
                  background: '#172235',
                  border: '1px solid #29374d',
                  borderRadius: 10,
                  color: '#fff',
                }}
                formatter={(value) => money(Number(value))}
              />

              <Legend />

              <Area
                type="monotone"
                dataKey="revenue"
                name="Revenue"
                stroke="#4f8cff"
                fill="url(#revenueGradient)"
                strokeWidth={2.5}
              />

              <Area
                type="monotone"
                dataKey="cost"
                name="Cost"
                stroke="#f59e55"
                fill="url(#costGradient)"
                strokeWidth={2.5}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  )
}