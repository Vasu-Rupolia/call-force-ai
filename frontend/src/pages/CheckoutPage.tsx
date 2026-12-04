import { useEffect, useState } from 'react'
import {
  CreditCard,
  Building2,
  Coins,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  Loader2,
} from 'lucide-react'
import api from '../lib/api'

interface Organization {
  id: number
  name: string
  status: 'active' | 'suspended'
}

interface PackageItem {
  id: number
  name: string
  description: string | null
  price: string | number
  credits: number
}

interface RazorpayOptions {
  key: string
  amount: number
  currency: string
  name: string
  description: string
  order_id: string
  handler: (response: {
    razorpay_order_id: string
    razorpay_payment_id: string
    razorpay_signature: string
  }) => void
  modal: {
    ondismiss: () => void
  }
  theme: {
    color: string
  }
}

interface RazorpayInstance {
  open: () => void
}

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise(resolve => {
    if (window.Razorpay) {
      resolve(true)
      return
    }

    const existingScript = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    )

    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(true), { once: true })
      existingScript.addEventListener('error', () => resolve(false), { once: true })
      return
    }

    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

const inputClass =
  'mt-2 w-full rounded-lg border border-[#30415b] bg-[#0c1422] px-3 py-3 text-sm text-white outline-none focus:border-[#5088e8]'

export default function CheckoutPage() {
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [packages, setPackages] = useState<PackageItem[]>([])

  const [organizationId, setOrganizationId] = useState('')
  const [packageId, setPackageId] = useState('')

  const [loading, setLoading] = useState(true)
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    async function loadData() {
      setLoading(true)
      setError('')

      try {
        const [organizationResponse, packageResponse] = await Promise.all([
          api.get('/organizations', {
            params: { status: 'active', per_page: 100 },
          }),
          api.get('/packages', {
            params: { status: 'active', per_page: 100 },
          }),
        ])

        const organizationData = organizationResponse.data.data || []
        const packageData = packageResponse.data.data || []

        setOrganizations(organizationData)
        setPackages(packageData)

        if (organizationData.length > 0) {
          setOrganizationId(String(organizationData[0].id))
        }

        if (packageData.length > 0) {
          setPackageId(String(packageData[0].id))
        }
      } catch (err: any) {
        setError(
          err.response?.data?.message || 'Unable to load checkout information.'
        )
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  const selectedPackage = packages.find(
    item => item.id === Number(packageId)
  )

  async function handlePayment() {
    if (!organizationId || !packageId) {
      setError('Please select an organization and package.')
      return
    }

    setPaying(true)
    setError('')
    setMessage('')

    try {
      const scriptLoaded = await loadRazorpayScript()

      if (!scriptLoaded || !window.Razorpay) {
        throw new Error('Unable to load Razorpay Checkout. Please try again.')
      }

      const orderResponse = await api.post('/checkout', {
        organization_id: Number(organizationId),
        package_id: Number(packageId),
      })

      const razorpay = orderResponse.data.razorpay

      const options: RazorpayOptions = {
        key: razorpay.key,
        amount: razorpay.amount,
        currency: razorpay.currency,
        name: razorpay.name,
        description: razorpay.description,
        order_id: razorpay.order_id,

        handler: async response => {
          try {
            const verifyResponse = await api.post('/checkout/verify', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            })

            setMessage(
              verifyResponse.data.message ||
              'Payment successful. Wallet credits have been added.'
            )
          } catch (err: any) {
            setError(
              err.response?.data?.message ||
              'Payment received. Verification is pending; check Purchase History shortly.'
            )
          } finally {
            setPaying(false)
          }
        },

        modal: {
          ondismiss: () => {
            setPaying(false)
          },
        },

        theme: {
          color: '#3479e8',
        },
      }

      const checkout = new window.Razorpay(options)
      checkout.open()
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        err.message ||
        'Unable to start payment.'
      )
      setPaying(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#1d3d6d] text-[#80adff]">
          <CreditCard size={22} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Buy Credits</h1>
          <p className="mt-1 text-sm text-[#8291a7]">
            Purchase calling credits for an organization
          </p>
        </div>
      </div>

      {message && (
        <div className="flex items-center gap-2 rounded-lg border border-[#23634d] bg-[#12382d] px-4 py-3 text-sm text-[#72ddb1]">
          <CheckCircle size={18} />
          {message}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-[#713c46] bg-[#3a2029] px-4 py-3 text-sm text-[#ff9aa8]">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-[#243149] bg-[#111c2d] p-12 text-center text-[#8291a7]">
          <Loader2 className="mx-auto mb-3 animate-spin" size={25} />
          Loading checkout...
        </div>
      ) : organizations.length === 0 || packages.length === 0 ? (
        <div className="rounded-xl border border-[#243149] bg-[#111c2d] p-8 text-center">
          <AlertCircle className="mx-auto mb-3 text-[#e5b75b]" size={30} />
          <h2 className="font-semibold text-white">
            Checkout is not available
          </h2>
          <p className="mt-2 text-sm text-[#8291a7]">
            {organizations.length === 0
              ? 'Create an active organization first.'
              : 'Create an active package first.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-5 rounded-xl border border-[#243149] bg-[#111c2d] p-5 sm:p-6">
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-[#b6c4d7]">
                <Building2 size={17} />
                Select Organization
              </label>
              <select
                value={organizationId}
                onChange={event => setOrganizationId(event.target.value)}
                className={inputClass}
                disabled={paying}
              >
                {organizations.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-[#b6c4d7]">
                <Coins size={17} />
                Select Package
              </label>
              <select
                value={packageId}
                onChange={event => setPackageId(event.target.value)}
                className={inputClass}
                disabled={paying}
              >
                {packages.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.name} — ₹{Number(item.price).toLocaleString('en-IN')}
                  </option>
                ))}
              </select>
            </div>

            {selectedPackage && (
              <div className="rounded-lg border border-[#30415b] bg-[#0c1422] p-4">
                <h3 className="font-semibold text-white">
                  {selectedPackage.name}
                </h3>
                <p className="mt-2 text-sm text-[#8291a7]">
                  {selectedPackage.description || 'Calling credits package'}
                </p>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-sm text-[#8291a7]">
                    Credits included
                  </span>
                  <span className="font-semibold text-[#e5b75b]">
                    {selectedPackage.credits.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="h-fit rounded-xl border border-[#243149] bg-[#111c2d] p-5 sm:p-6">
            <h2 className="font-semibold text-white">Order Summary</h2>

            {selectedPackage && (
              <>
                <div className="mt-5 flex justify-between gap-3 text-sm">
                  <span className="text-[#8291a7]">Package</span>
                  <span className="text-right text-white">
                    {selectedPackage.name}
                  </span>
                </div>

                <div className="mt-4 flex justify-between text-sm">
                  <span className="text-[#8291a7]">Calling Credits</span>
                  <span className="text-white">
                    {selectedPackage.credits.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="my-5 border-t border-[#30415b]" />

                <div className="flex items-center justify-between">
                  <span className="font-medium text-[#b6c4d7]">
                    Total Amount
                  </span>
                  <span className="text-2xl font-bold text-white">
                    ₹{Number(selectedPackage.price).toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>

                <button
                  onClick={handlePayment}
                  disabled={paying || !organizationId || !packageId}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-[#3479e8] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#2868d0] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {paying ? (
                    <>
                      <RefreshCw size={17} className="animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <CreditCard size={17} />
                      Pay with Razorpay
                    </>
                  )}
                </button>

                <p className="mt-3 text-center text-xs text-[#8291a7]">
                  Secure payment powered by Razorpay
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}