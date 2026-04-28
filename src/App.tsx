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
  const [email, setEmail] = useState('adrianderey@gmail.com')
  const [password, setPassword] = useState('Test123!')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    init()
  }, [])

  async function init() {
    setLoading(true)

    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      console.log('No user logged in')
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

  async function handleSignUp() {
    setLoading(true)
    setMessage('')

    const { error } = await supabase.auth.signUp({ email, password })

    if (error) {
      console.error(error)
      setMessage(error.message)
    } else {
      setMessage('User created. Now sign in.')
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

    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      setMessage('Login failed unexpectedly')
      setLoading(false)
      return
    }

    const { profile, error: profileError } = await getProfile()

    if (profileError) {
      console.error('PROFILE ERROR:', profileError)
      setMessage('Error loading profile')
    } else {
      setProfile(profile)
      setMessage('Login successful')
    }

    setLoading(false)
  }

  async function handleLogout() {
    setLoading(true)
    await supabase.auth.signOut()
    setProfile(null)
    setMessage('Logged out')
    setLoading(false)
  }

  // Initial load
  if (loading && !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-sm text-gray-500">Loading...</p>
      </div>
    )
  }

  // Not logged in
  if (!profile) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="bg-white rounded-xl shadow-lg p-7 w-full max-w-sm space-y-5">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900 tracking-tight">Lift Service</h1>
            <p className="text-sm text-gray-500 mt-1">Sign in to your account</p>
          </div>
          <form
            onSubmit={e => { e.preventDefault(); handleSignIn() }}
            className="space-y-3"
          >
            <input
              className="w-full border border-gray-300 rounded-md px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#012169] focus:border-transparent"
              placeholder="Email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
            <input
              type="password"
              className="w-full border border-gray-300 rounded-md px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#012169] focus:border-transparent"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
            {message && <p className="text-red-500 text-sm">{message}</p>}
            <div className="flex gap-3">
              <button
                type="submit"
                className="flex-1 bg-[#012169] text-white px-4 py-2.5 rounded-md text-sm font-medium hover:bg-[#011550] disabled:opacity-50"
                disabled={loading}
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
              <button
                type="button"
                className="flex-1 border border-[#012169] text-[#012169] px-4 py-2.5 rounded-md text-sm font-medium hover:bg-[#eef1f9] disabled:opacity-50"
                onClick={handleSignUp}
                disabled={loading}
              >
                Sign Up
              </button>
            </div>
          </form>
        </div>
      </div>
    )
  }

  // Logged in
  return (
    <div className="min-h-screen bg-gray-50">
      <Toaster position="top-right" toastOptions={{ duration: 2000, style: { zIndex: 9999 } }} />
      <div className="sticky top-0 z-50 bg-white border-b border-gray-200 shadow-sm px-6 py-4 flex items-center justify-between">
        <span className="text-lg font-semibold text-gray-900 tracking-tight">Lift Service</span>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-[#012169] flex items-center justify-center text-white text-xs font-semibold shrink-0">
            {getInitials(profile.name, profile.email)}
          </div>
          <div className="hidden sm:block leading-tight">
            <p className="text-sm font-medium text-gray-800">{profile.name ?? profile.email}</p>
            {profile.name && (
              <p className="text-xs text-gray-400">{profile.email}</p>
            )}
          </div>
          <span className="text-[10px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded font-medium uppercase tracking-wide">{profile.role}</span>
          <button
            className="text-sm text-gray-400 hover:text-gray-600 disabled:opacity-50"
            onClick={handleLogout}
            disabled={loading}
          >
            Logout
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 sm:space-y-8">
        {message && (
          <p className={`text-sm ${message.toLowerCase().includes('error') || message.toLowerCase().includes('failed') ? 'text-red-500' : 'text-green-600'}`}>
            {message}
          </p>
        )}

        {profile.role === 'customer' ? (
          <CustomerPortal />
        ) : (
          <Jobs role={profile.role} userId={profile.id} />
        )}
      </div>
    </div>
  )
}
