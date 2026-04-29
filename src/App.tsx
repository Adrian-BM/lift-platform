import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import { getProfile } from './lib/profile'
import Jobs from './components/Jobs'
import CustomerPortal from './components/CustomerPortal'
import { Toaster } from 'react-hot-toast'

function getInitials(name: string | null | undefined, email: string): string {
  if (name?.trim()) {
    const parts = name.trim().split(/\s+/)
    return parts.length >= 2
      ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
      : parts[0][0].toUpperCase()
  }
  return email[0].toUpperCase()
}

export default function App() {
  const [profile, setProfile] = useState<any>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

  useEffect(() => {
    init()

    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      init()
    })

    return () => {
      listener.subscription.unsubscribe()
    }
  }, [])

  async function init() {
    setLoading(true)

    const { data: { session } } = await supabase.auth.getSession()

    if (!session) {
      setProfile(null)
      setLoading(false)
      return
    }

    const { profile, error } = await getProfile()

    if (error) {
      console.error('PROFILE ERROR:', error)
      setMessage('Error loading profile')
    } else {
      setProfile(profile)
    }

    setLoading(false)
  }

  async function handleSignIn() {
    setLoading(true)
    setMessage('')

    const { error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      console.error(error)
      setMessage(error.message)
      setLoading(false)
      return
    }

    await init()
  }

  async function handleLogout() {
    setLoading(true)
    await supabase.auth.signOut()
    setProfile(null)
    setMessage('')
    setLoading(false)
  }

  // 🔴 LOCK UI UNTIL SESSION
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-sm text-gray-500">Loading...</p>
      </div>
    )
  }

  // 🔐 LOGIN
  if (!profile) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="bg-white rounded-xl shadow-lg p-7 w-full max-w-sm space-y-5">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900 tracking-tight">
              Lift Service
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Sign in to your account
            </p>
          </div>

          <form
            onSubmit={e => { e.preventDefault(); handleSignIn() }}
            className="space-y-3"
          >
            <input
              className="w-full border border-gray-300 rounded-md px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#012169]"
              placeholder="Email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                className="w-full border border-gray-300 rounded-md px-3 py-2.5 pr-10 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#012169]"
                placeholder="Password"
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPassword(v => !v)}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-gray-400 hover:text-gray-600"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
            </div>

            {message && (
              <p className="text-red-500 text-sm">{message}</p>
            )}

            <button
              type="submit"
              className="w-full bg-[#012169] text-white px-4 py-2.5 rounded-md text-sm font-medium hover:bg-[#011550] disabled:opacity-50"
              disabled={loading}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* 🔒 Controled access message */}
          <p className="text-xs text-gray-400 text-center pt-2 border-t border-gray-100">
            Access is restricted. Please contact the administrator to obtain credentials.
          </p>
        </div>
      </div>
    )
  }

  // 🔓 APP
  return (
    <div className="min-h-screen bg-gray-50">
      <Toaster position="top-right" toastOptions={{ duration: 2000 }} />

      <div className="sticky top-0 z-50 bg-white border-b border-gray-200 shadow-sm px-4 sm:px-6 py-4 flex items-center justify-between">
        <span className="text-lg font-semibold text-gray-900">
          Lift Service
        </span>

        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-[#012169] flex items-center justify-center text-white text-xs font-semibold">
            {getInitials(profile.name, profile.email)}
          </div>

          <div className="hidden sm:block">
            <p className="text-sm font-medium text-gray-800">
              {profile.name ?? profile.email}
            </p>
            {profile.name && (
              <p className="text-xs text-gray-400">
                {profile.email}
              </p>
            )}
          </div>

          <span className="text-[10px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded uppercase">
            {profile.role}
          </span>

          <button
            className="text-sm text-gray-400 hover:text-gray-600 py-1"
            onClick={handleLogout}
          >
            Logout
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {profile.role === 'customer' ? (
          <CustomerPortal />
        ) : (
          <Jobs role={profile.role} userId={profile.id} />
        )}
      </div>
    </div>
  )
}