import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Activity,
  LayoutDashboard,
  Building2,
  Bot,
  Package,
  Wallet,
  Receipt,
  Megaphone,
  LogOut,
  Menu,
  X,
  PhoneCall,
  CreditCard
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const navigation = [
  { label: 'Dashboard', path: '/', icon: LayoutDashboard, roles: ['super_admin', 'finance', 'support'] },
  { label: 'Organizations', path: '/organizations', icon: Building2, roles: ['super_admin', 'support'] },
  { label: 'Agents', path: '/agents', icon: Bot, roles: ['super_admin', 'support'] },
  { label: 'Packages', path: '/packages', icon: Package, roles: ['super_admin', 'support'] },
  { label: 'Purchases', path: '/purchases', icon: Receipt, roles: ['super_admin', 'finance', 'support'] },
  { label: 'Finance', path: '/finance', icon: Wallet, roles: ['super_admin', 'finance'] },
  { label: 'Campaigns', path: '/campaigns', icon: Megaphone, roles: ['super_admin', 'support'] },
  { label: 'Buy Credits', path: '/checkout', icon: CreditCard, roles: ['super_admin'],
},
]

export default function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const visibleNavigation = navigation.filter(
    item => user && item.roles.includes(user.role)
  )

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-[#0c1422]">
      {/* Mobile overlay */}
      {mobileOpen && (
        <button
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col border-r border-[#243149] bg-[#111c2d] transition-transform duration-300 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0`}
      >
        <div className="flex h-[83px] shrink-0 items-center gap-3 border-b border-[#243149] px-[22px]">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#397ef6] to-[#7257d9] text-white">
            <Activity size={22} />
          </div>

          <div>
            <strong className="block text-[17px] font-bold text-white">
              Call Force AI
            </strong>
            <span className="mt-1 block text-[10px] tracking-[1px] text-[#8190a8]">
              ADMIN CONSOLE
            </span>
          </div>

          <button
            className="ml-auto text-[#9aabc2] hover:text-white md:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={21} />
          </button>
        </div>

        <div className="px-[23px] pb-3 pt-7 text-[10px] font-bold tracking-[1.5px] text-[#62738c]">
          WORKSPACE
        </div>

        <nav className="space-y-1 px-3">
          {visibleNavigation.map(item => {
            const Icon = item.icon

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `mb-1 flex items-center gap-3 rounded-lg px-[13px] py-3 text-[13px] transition ${
                    isActive
                      ? 'bg-gradient-to-r from-[#2858a5] to-[#294a7d] text-white shadow-[inset_3px_0_#69a1ff]'
                      : 'text-[#9aa9bd] hover:bg-[#1b2a40] hover:text-white'
                  }`
                }
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        {/* Sidebar bottom */}
        <div className="mt-auto border-t border-[#243149] p-[17px]">
          <div className="flex items-center gap-2 px-2 py-2 text-[11px] text-[#a4b1c3]">
            <span className="h-[7px] w-[7px] rounded-full bg-[#32c78a] shadow-[0_0_10px_#32c78a88]" />
            Platform operational
          </div>

          <button
            onClick={handleLogout}
            className="mt-2 flex w-full items-center gap-3 rounded-lg px-2 py-3 text-[13px] text-[#9aa9bd] transition hover:bg-[#273449] hover:text-white"
          >
            <LogOut size={18} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="min-h-screen md:ml-[248px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-[#243149] bg-[#111c2d] px-4 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              className="text-[#c6d2e2] md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={23} />
            </button>

            <div className="flex items-center gap-2 text-xs text-[#aab8cb]">
              <PhoneCall size={17} className="text-[#6498f5]" />
              <span>Calling Platform</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-[#315c9a] text-sm font-bold text-white">
              {user?.name?.charAt(0).toUpperCase()}
            </div>

            <div className="hidden sm:block">
              <strong className="block text-xs text-white">
                {user?.name}
              </strong>
              <span className="mt-1 block text-[10px] capitalize text-[#8291a7]">
                {user?.role?.replace('_', ' ')}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-8 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}