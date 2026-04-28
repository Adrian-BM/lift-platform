import { supabase } from './supabase'

export interface Profile {
  id: string
  email: string
  name?: string
  role: string
}

export async function getProfile() {
  const { data: userData } = await supabase.auth.getUser()

  if (!userData.user) {
    return { profile: null, error: 'No user' }
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userData.user.id)
    .single()

  return { profile: data, error }
}