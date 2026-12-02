import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function LoginPage() {
  const { user, login } = useAuth()

  const [email, setEmail] = useState('admin@callforceai.test')
  const [password, setPassword] = useState('Admin@123456')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to="/" replace />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      await login(email, password)
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.errors?.email?.[0] ||
        'Unable to sign in. Please check your credentials.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0c1422] px-5 py-10">
      {/* Background decoration */}
      <div className="pointer-events-none absolute -left-40 -top-56 h-[430px] w-[430px] rounded-full border border-blue-400/10" />
      <div className="pointer-events-none absolute -bottom-80 -right-40 h-[570px] w-[570px] rounded-full border border-blue-400/10" />

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,#172c4d_0%,#0c1422_65%)]" />

      <section className="relative z-10 w-full max-w-[440px] rounded-[18px] border border-[#263750] bg-[#131e30] p-7 shadow-[0_25px_80px_#0006] sm:p-10">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#397ef6] to-[#7257d9] text-white">
            <Activity size={23} />
          </div>

          <div>
            <strong className="block text-[17px] font-bold text-white">
              Call Force AI
            </strong>
            <span className="mt-1 block text-[10px] tracking-[1px] text-[#8190a8]">
              INTELLIGENT CALLING PLATFORM
            </span>
          </div>
        </div>

        {/* Heading */}
        <div className="mb-7 mt-10">
          <span className="text-[10px] font-bold tracking-[1.5px] text-[#679cff]">
            ADMIN PORTAL
          </span>

          <h1 className="mb-2 mt-2 text-[30px] font-bold tracking-[-1px] text-white">
            Welcome back
          </h1>

          <p className="text-[13px] text-[#8795aa]">
            Sign in to manage your calling platform.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <label
            htmlFor="email"
            className="mb-2 mt-5 block text-xs font-semibold text-[#c4cede]"
          >
            Email address
          </label>

          <div className="flex h-12 items-center gap-3 rounded-lg border border-[#304057] bg-[#0e1828] px-3 text-[#8193ac] transition focus-within:border-[#4d8cf8] focus-within:ring-2 focus-within:ring-blue-500/10">
            <Mail size={18} />

            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              required
              className="min-w-0 w-full bg-transparent text-[13px] text-white outline-none placeholder:text-[#617087]"
            />
          </div>

          <label
            htmlFor="password"
            className="mb-2 mt-5 block text-xs font-semibold text-[#c4cede]"
          >
            Password
          </label>

          <div className="flex h-12 items-center gap-3 rounded-lg border border-[#304057] bg-[#0e1828] px-3 text-[#8193ac] transition focus-within:border-[#4d8cf8] focus-within:ring-2 focus-within:ring-blue-500/10">
            <Lock size={18} />

            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
              className="min-w-0 w-full bg-transparent text-[13px] text-white outline-none placeholder:text-[#617087]"
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label="Toggle password visibility"
              className="grid place-items-center text-[#8193ac] hover:text-white"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-7 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#397ef6] to-[#5b6ee8] text-[13px] font-bold text-white transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Sign in to dashboard'}
            {!submitting && <ArrowRight size={18} />}
          </button>
        </form>

        <div className="mt-7 flex items-center justify-center gap-2 text-[10px] text-[#65748a]">
          <ShieldCheck size={13} />
          Secure administrator access · Call Force AI
        </div>
      </section>
    </main>
  )
}