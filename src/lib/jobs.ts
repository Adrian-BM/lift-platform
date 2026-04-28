import { supabase } from './supabase'

export type JobType = 'callout' | 'repair' | 'service'
export type JobStatus = 'created' | 'assigned' | 'in_progress' | 'completed'

// --- Shared display helpers ---

const TYPE_LABEL: Record<JobType, string> = {
  callout: 'Callout',
  repair:  'Repair',
  service: 'Service',
}

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

export function isValidTitle(title: string): boolean {
  const t = title?.trim()
  if (!t || t.length < 3) return false
  if (/^(test\d*|asdf|foo|bar|abc|xxx|aaa|zzz|lorem|temp\d*)$/i.test(t)) return false
  return true
}

export function formatJobTitle(job: { title: string; type: JobType; created_at: string }): string {
  if (isValidTitle(job.title)) return job.title.trim()
  return `${TYPE_LABEL[job.type] ?? job.type} – ${shortDate(job.created_at)}`
}

export interface Job {
  id: string
  title: string
  type: JobType
  status: JobStatus
  engineer_id: string | null
  customer_id: string | null
  created_by: string
  notes: string | null
  created_at: string
  assigned_at?: string
  started_at?: string
  completed_at?: string
  engineer?: { email: string; name?: string } | null
}

export async function getJobs() {
  const { data, error } = await supabase
    .from('jobs')
    .select('*, engineer:profiles!engineer_id(email, name)')
    .order('created_at', { ascending: false })

  return { jobs: data as Job[] | null, error }
}

export async function createJob(title: string, type: JobType, engineerId: string | null, customerId: string | null = null) {
  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) return { error: 'Not authenticated' }

  const { data, error } = await supabase
    .from('jobs')
    .insert({
      title,
      type,
      status: 'assigned',
      engineer_id: engineerId,
      customer_id: customerId,
      created_by: userData.user.id,
    })
    .select()
    .single()

  return { job: data as Job | null, error }
}

export async function updateJobStatus(jobId: string, status: JobStatus) {
  const payload: Record<string, unknown> = { status }
  if (status === 'in_progress') payload.started_at = new Date().toISOString()
  if (status === 'completed') payload.completed_at = new Date().toISOString()

  const { data, error } = await supabase
    .from('jobs')
    .update(payload)
    .eq('id', jobId)
    .select()
    .single()

  return { job: data as Job | null, error }
}

export async function reassignJob(jobId: string, engineerId: string) {
  const { data, error } = await supabase
    .from('jobs')
    .update({ engineer_id: engineerId })
    .eq('id', jobId)
    .select()
    .single()
  return { job: data as Job | null, error }
}

export async function getEngineers() {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, name, role')

  const known = new Set(['engineer', 'admin', 'customer'])
  const engineers = (data ?? []).filter(p => p.role?.toLowerCase().trim() === 'engineer')
  const unassigned = (data ?? []).filter(p => !known.has(p.role?.toLowerCase().trim() ?? ''))

  return { engineers, unassigned, error }
}

export async function assignRole(userId: string, role: string) {
  const { error } = await supabase
    .from('profiles')
    .update({ role })
    .eq('id', userId)
  return { error }
}

export async function getCustomers() {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, name, role')

  return {
    customers: (data ?? []).filter(p =>
      p.role?.toLowerCase().trim() === 'customer'
    ),
    error
  }
}

export async function updateJobNotes(jobId: string, notes: string) {
  const { data, error } = await supabase
    .from('jobs')
    .update({ notes })
    .eq('id', jobId)
    .select()
    .single()
  return { job: data as Job | null, error }
}

export async function getCustomerJobs() {
  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) return { jobs: null, error: 'Not authenticated' }

  const { data, error } = await supabase
    .from('jobs')
    .select('*, engineer:profiles!engineer_id(email, name)')
    .eq('customer_id', userData.user.id)
    .order('created_at', { ascending: false })

  return { jobs: data as Job[] | null, error }
}