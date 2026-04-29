import { useEffect, useState, lazy, Suspense } from 'react'
import {
  getJobs, createJob, updateJobStatus, updateJobNotes,
  reassignJob, getEngineers, getCustomers, assignRole,
  formatJobTitle, isValidTitle,
} from '../lib/jobs'
import { getPhotoCounts } from '../lib/photos'
const PdfEditor = lazy(() => import('./PdfEditor'))
import toast from 'react-hot-toast'
import type { Job, JobType, JobStatus } from '../lib/jobs'

interface Props {
  role: 'admin' | 'engineer'
  userId: string
}

const STATUS_NEXT: Partial<Record<JobStatus, JobStatus>> = {
  assigned:    'in_progress',
  in_progress: 'completed',
}

const STATUS_LABEL: Record<string, string> = {
  created:     'Created',
  assigned:    'Assigned',
  in_progress: 'In Progress',
  completed:   'Completed',
}

const STATUS_BADGE: Record<string, string> = {
  created:     'bg-gray-100 text-gray-600',
  assigned:    'bg-gray-100 text-gray-600',
  in_progress: 'bg-blue-100 text-blue-700',
  completed:   'bg-emerald-100 text-emerald-700',
}

const STATUS_CARD: Record<string, string> = {
  created:     'bg-white border-gray-200 border-l-4 border-l-gray-300',
  assigned:    'bg-white border-gray-200 border-l-4 border-l-gray-300',
  in_progress: 'bg-white border-gray-200 border-l-4 border-l-blue-500',
  completed:   'bg-white border-gray-200 border-l-4 border-l-green-500',
}

const STATUS_NOTES_BORDER: Record<string, string> = {
  created:     'border-gray-200',
  assigned:    'border-gray-200',
  in_progress: 'border-blue-300',
  completed:   'border-emerald-300',
}

const STATUS_PRIORITY: Record<string, number> = {
  created: 0, assigned: 0, in_progress: 1, completed: 2,
}

const TYPE_LABEL: Record<JobType, string> = {
  callout: 'Callout',
  repair:  'Repair',
  service: 'Service',
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

function engineerLabel(p: { email: string; name?: string }) {
  return p.name ? `${p.name} (${p.email})` : p.email
}

function customerLabel(p: { email: string; name?: string }) {
  return p.name ?? p.email
}

function isWorksheetComplete(jobId: string): boolean {
  try {
    const saved = localStorage.getItem(`worksheet-${jobId}`)
    if (!saved) return false
    const fields: { id: string; text: string }[] = JSON.parse(saved)
    const site = fields.find(f => f.id === 'site')?.text?.trim()
    const work = fields.find(f => f.id === 'workDescription')?.text?.trim()
    return !!(site && work)
  } catch {
    return false
  }
}

function Field({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest">{label}</p>
      <p className={`mt-0.5 text-sm font-medium ${muted ? 'text-gray-400 italic font-normal' : 'text-gray-800'}`}>{value}</p>
    </div>
  )
}

export default function Jobs({ role, userId }: Props) {
  const [jobs, setJobs] = useState<Job[]>([])
  const [engineers, setEngineers] = useState<{ id: string; email: string; name?: string }[]>([])
  const [unassigned, setUnassigned] = useState<{ id: string; email: string; name?: string }[]>([])
  const [customers, setCustomers] = useState<{ id: string; email: string; name?: string }[]>([])
  const [title, setTitle] = useState('')
  const [type, setType] = useState<JobType>('callout')
  const [selectedEngineer, setSelectedEngineer] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState('')
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [busyJobs, setBusyJobs] = useState<Set<string>>(new Set())
  const [pendingAssignments, setPendingAssignments] = useState<Record<string, string>>({})
  const [completionNotes, setCompletionNotes] = useState<Record<string, string>>({})
  const [photoCounts, setPhotoCounts] = useState<Record<string, number>>({})
  const [activeJobId, setActiveJobId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | JobStatus>('all')
  const [worksheetComplete, setWorksheetComplete] = useState<Record<string, boolean>>({})

  async function loadAll() {
    const { jobs: jobsData } = await getJobs()
    setJobs(jobsData ?? [])
    const { engineers: engData, unassigned: uData } = await getEngineers()
    setEngineers(engData ?? [])
    setUnassigned(uData ?? [])
    const { customers: custData } = await getCustomers()
    setCustomers(custData ?? [])
    const counts = await getPhotoCounts((jobsData ?? []).map(j => j.id))
    setPhotoCounts(counts)
  }

  useEffect(() => { loadAll() }, [])

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault()
    if (!isValidTitle(title)) {
      setFormError('Please enter a meaningful job title.')
      return
    }
    if (!selectedEngineer) {
      setFormError('Please select an engineer.')
      return
    }
    setFormError('')
    setBusy(true)
    if (unassigned.some(u => u.id === selectedEngineer)) {
      await assignRole(selectedEngineer, 'engineer')
    }
    const { error } = await createJob(title.trim(), type, selectedEngineer, selectedCustomer || null)
    if (error) { console.error(error); setBusy(false); return }
    toast.success('Job created')
    setTitle('')
    setType('callout')
    setSelectedEngineer('')
    setSelectedCustomer('')
    await loadAll()
    setBusy(false)
  }

  async function handleAdvanceStatus(job: Job) {
    const next = STATUS_NEXT[job.status]
    if (!next) return
    if (next === 'completed' && !job.notes?.trim()) {
      setCompletionNotes(prev => ({ ...prev, [job.id]: prev[job.id] ?? '' }))
      return
    }
    setBusyJobs(prev => new Set(prev).add(job.id))
    const { error } = await updateJobStatus(job.id, next)
    if (error) {
      toast.error('Failed to update job status')
    } else {
      await loadAll()
      toast.success(next === 'completed' ? 'Job marked as completed' : 'Status updated')
    }
    setBusyJobs(prev => { const s = new Set(prev); s.delete(job.id); return s })
  }

  async function handleConfirmCompletion(job: Job) {
    const notes = completionNotes[job.id]?.trim()
    if (!notes) return
    setBusyJobs(prev => new Set(prev).add(job.id))
    const { error: notesError } = await updateJobNotes(job.id, notes)
    if (notesError) {
      console.error('updateJobNotes error:', notesError)
      toast.error('Failed to update job status')
      setBusyJobs(prev => { const s = new Set(prev); s.delete(job.id); return s })
      return
    }
    const { error: statusError } = await updateJobStatus(job.id, 'completed')
    if (statusError) {
      toast.error('Failed to update job status')
    } else {
      setCompletionNotes(prev => { const n = { ...prev }; delete n[job.id]; return n })
      await loadAll()
      toast.success('Job marked as completed')
    }
    setBusyJobs(prev => { const s = new Set(prev); s.delete(job.id); return s })
  }

  function cancelCompletion(jobId: string) {
    setCompletionNotes(prev => { const n = { ...prev }; delete n[jobId]; return n })
  }

  async function handleReassign(jobId: string, engineerId: string) {
    if (unassigned.some(u => u.id === engineerId)) {
      await assignRole(engineerId, 'engineer')
    }
    setBusyJobs(prev => new Set(prev).add(jobId))
    await reassignJob(jobId, engineerId)
    await loadAll()
    toast.success('Engineer reassigned')
    setBusyJobs(prev => { const s = new Set(prev); s.delete(jobId); return s })
  }

  async function handleReturnToEngineer(jobId: string) {
    setBusyJobs(prev => new Set(prev).add(jobId))
    await updateJobStatus(jobId, 'in_progress')
    await loadAll()
    setBusyJobs(prev => { const s = new Set(prev); s.delete(jobId); return s })
  }

  const customerMap = Object.fromEntries(customers.map(c => [c.id, c]))

  const displayedJobs = role === 'engineer'
    ? jobs.filter(j => j.engineer_id === userId)
    : jobs

  const sortedJobs = [...displayedJobs].sort(
    (a, b) => (STATUS_PRIORITY[a.status] ?? 0) - (STATUS_PRIORITY[b.status] ?? 0)
  )

  const filteredJobs = sortedJobs
    .filter(j => j.id === activeJobId || statusFilter === 'all' || j.status === statusFilter)
    .filter(j => {
      if (j.id === activeJobId) return true
      if (!search.trim()) return true
      const q = search.toLowerCase()
      const cust = customerMap[j.customer_id ?? '']
      return (
        formatJobTitle(j).toLowerCase().includes(q) ||
        (j.engineer?.email ?? '').toLowerCase().includes(q) ||
        (j.engineer?.name ?? '').toLowerCase().includes(q) ||
        j.type.toLowerCase().includes(q) ||
        (cust?.email ?? '').toLowerCase().includes(q) ||
        (cust?.name ?? '').toLowerCase().includes(q)
      )
    })

  return (
    <div className="space-y-6">

      {/* New Job form */}
      {role === 'admin' && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
          <h2 className="text-base font-semibold text-gray-900 mb-4">New Job</h2>
          <form onSubmit={handleCreateJob} className="space-y-3">
            <input
              className="w-full border border-gray-300 rounded-md px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#012169] focus:border-transparent"
              placeholder="e.g. Lift 2 – Monthly Service"
              value={title}
              onChange={e => { setTitle(e.target.value); setFormError('') }}
            />
            <select
              className="w-full border border-gray-300 rounded-md px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#012169]"
              value={type}
              onChange={e => setType(e.target.value as JobType)}
            >
              <option value="callout">Callout</option>
              <option value="repair">Repair</option>
              <option value="service">Service</option>
            </select>
            {engineers.length === 0 && unassigned.length === 0 ? (
              <p className="text-sm text-gray-400">No engineers available</p>
            ) : (
              <div className="space-y-1">
                <select
                  className="w-full border border-gray-300 rounded-md px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#012169]"
                  value={selectedEngineer}
                  onChange={e => setSelectedEngineer(e.target.value)}
                >
                  <option value="">Select engineer...</option>
                  {engineers.map(eng => (
                    <option key={eng.id} value={eng.id}>{engineerLabel(eng)}</option>
                  ))}
                  {unassigned.length > 0 && (
                    <optgroup label="Unassigned users">
                      {unassigned.map(u => (
                        <option key={u.id} value={u.id}>{engineerLabel(u)}</option>
                      ))}
                    </optgroup>
                  )}
                </select>
                <p className="text-xs text-gray-400">Select the engineer responsible for this job</p>
              </div>
            )}
            {customers.length === 0 ? (
              <p className="text-sm text-gray-400">No customers available</p>
            ) : (
              <div className="space-y-1">
                <select
                  className="w-full border border-gray-300 rounded-md px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#012169]"
                  value={selectedCustomer}
                  onChange={e => setSelectedCustomer(e.target.value)}
                >
                  <option value="">Assign customer (optional)</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>{customerLabel(c)}</option>
                  ))}
                </select>
                <p className="text-xs text-gray-400">Select the customer or building for this job</p>
              </div>
            )}
            {formError && <p className="text-xs text-red-500">{formError}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full bg-[#012169] text-white py-2.5 rounded-md text-sm font-medium hover:bg-[#011550] disabled:opacity-50 transition-colors"
            >
              {busy ? 'Saving...' : 'Create Job'}
            </button>
          </form>
        </div>
      )}

      {/* Job list */}
      <div className="space-y-4">

        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-gray-900">
            Jobs <span className="text-gray-400 font-normal text-sm">({filteredJobs.length})</span>
          </h2>
        </div>

        {/* Filter bar */}
        <div className="space-y-2">
          <input
            type="text"
            className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#012169] focus:border-transparent"
            placeholder="Search jobs, engineers, customers…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <div className="flex gap-2 flex-wrap">
            {(['all', 'assigned', 'in_progress', 'completed'] as const).map(s => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors ${
                  statusFilter === s
                    ? 'bg-[#012169] text-white'
                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                }`}
              >
                {s === 'all' ? 'All' : STATUS_LABEL[s]}
              </button>
            ))}
          </div>
        </div>

        {filteredJobs.length === 0 && (
          <p className="text-sm text-gray-400">
            {search || statusFilter !== 'all' ? 'No jobs match your search.' : 'No service records found.'}
          </p>
        )}

        {filteredJobs.map(job => (
          <div
            key={job.id}
            className={`rounded-xl shadow-sm border p-5 sm:p-6 transition-all duration-200 ${STATUS_CARD[job.status] ?? 'bg-white border-gray-200'}`}
          >

            {/* ── Header ── */}
            <div className="flex items-start justify-between gap-4">
              <h3 className={`text-[17px] font-bold leading-tight tracking-tight break-words ${job.status === 'completed' ? 'text-gray-600' : 'text-gray-900'}`}>
                {formatJobTitle(job)}
              </h3>
              <span className={`shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wide ${STATUS_BADGE[job.status] ?? 'bg-gray-100 text-gray-600'}`}>
                {STATUS_LABEL[job.status] ?? job.status}
              </span>
            </div>

            {/* ── Metadata ── */}
            <div className={`flex flex-wrap gap-x-8 gap-y-3 mt-4 pt-4 border-t border-black/5 ${job.status === 'completed' ? 'opacity-70' : ''}`}>
              <Field label="Type"     value={TYPE_LABEL[job.type] ?? job.type} />
              <Field label="Date"     value={formatDate(job.created_at)} />
              <Field
                label="Engineer"
                value={job.engineer?.name ?? job.engineer?.email ?? 'Unassigned'}
                muted={!job.engineer}
              />
              {(photoCounts[job.id] ?? 0) > 0 && (
                <Field label="Photos" value={String(photoCounts[job.id])} />
              )}
            </div>

            {/* ── Work summary ── */}
            {job.notes && (
              <div className={`mt-4 pl-3 border-l-2 ${STATUS_NOTES_BORDER[job.status] ?? 'border-gray-200'} ${job.status === 'completed' ? 'opacity-70' : ''}`}>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-1">Work Carried Out</p>
                <p className="text-sm text-gray-600 leading-relaxed">{job.notes}</p>
              </div>
            )}

            {/* ── Actions ── */}
            <div className="mt-5 pt-4 border-t border-black/5 flex flex-wrap items-center gap-3">

              {/* Admin: reassign */}
              {role === 'admin' && (
                <div className="flex gap-2 items-center w-full">
                  <select
                    className="flex-1 bg-white border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-1 focus:ring-[#012169] disabled:opacity-50"
                    value={pendingAssignments[job.id] ?? job.engineer_id ?? ''}
                    disabled={busyJobs.has(job.id) || job.status === 'completed'}
                    onChange={e => setPendingAssignments(prev => ({ ...prev, [job.id]: e.target.value }))}
                  >
                    <option value="" disabled>Reassign engineer...</option>
                    {engineers.map(eng => (
                      <option key={eng.id} value={eng.id}>{engineerLabel(eng)}</option>
                    ))}
                    {unassigned.length > 0 && (
                      <optgroup label="Unassigned users">
                        {unassigned.map(u => (
                          <option key={u.id} value={u.id}>{engineerLabel(u)}</option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                  {pendingAssignments[job.id] && pendingAssignments[job.id] !== job.engineer_id && (
                    <button
                      disabled={busyJobs.has(job.id)}
                      className="text-sm bg-[#012169] text-white px-4 py-2 rounded-md font-medium hover:bg-[#011550] disabled:opacity-50 transition-colors"
                      onClick={() => {
                        const eng = pendingAssignments[job.id]
                        setPendingAssignments(prev => { const n = { ...prev }; delete n[job.id]; return n })
                        handleReassign(job.id, eng)
                      }}
                    >
                      Save
                    </button>
                  )}
                </div>
              )}

              {/* Worksheet toggle */}
              {(role === 'admin' || (role === 'engineer' && job.engineer_id === userId)) && (
                <button
                  className={`text-sm px-5 py-2.5 rounded-md font-semibold shadow-sm transition-colors ${
                    activeJobId === job.id
                      ? 'bg-blue-700 text-white hover:bg-blue-800'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                  onClick={() => setActiveJobId(activeJobId === job.id ? null : job.id)}
                >
                  {activeJobId === job.id ? 'Close Worksheet ✕' : 'Worksheet →'}
                </button>
              )}

              {/* Admin: return to engineer */}
              {role === 'admin' && job.status === 'completed' && (
                <button
                  disabled={busyJobs.has(job.id)}
                  className="text-sm bg-amber-50 border border-amber-300 text-amber-700 px-4 py-2.5 rounded-md font-medium hover:bg-amber-100 disabled:opacity-50 transition-colors"
                  onClick={() => handleReturnToEngineer(job.id)}
                >
                  {busyJobs.has(job.id) ? 'Saving...' : 'Return to Engineer →'}
                </button>
              )}

              {/* Engineer: advance status or completion notes */}
              {role === 'engineer' && STATUS_NEXT[job.status] && (
                job.status === 'in_progress' && completionNotes[job.id] !== undefined ? (
                  <div className="w-full space-y-2">
                    <p className="text-xs text-amber-600 font-medium">
                      Please describe the work carried out before completing this job.
                    </p>
                    <textarea
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#012169] resize-none"
                      placeholder="e.g. Annual service completed. All safety systems tested and signed off."
                      rows={3}
                      value={completionNotes[job.id]}
                      onChange={e => setCompletionNotes(prev => ({ ...prev, [job.id]: e.target.value }))}
                    />
                    <div className="flex gap-2">
                      <button
                        disabled={busyJobs.has(job.id) || !completionNotes[job.id]?.trim()}
                        className="text-sm bg-[#012169] text-white px-4 py-2 rounded-md font-medium hover:bg-[#011550] disabled:opacity-50 transition-colors"
                        onClick={() => handleConfirmCompletion(job)}
                      >
                        {busyJobs.has(job.id) ? 'Saving...' : 'Confirm Completion →'}
                      </button>
                      <button
                        disabled={busyJobs.has(job.id)}
                        className="text-sm border border-gray-300 text-gray-600 px-4 py-2 rounded-md font-medium hover:bg-gray-50 disabled:opacity-50 transition-colors"
                        onClick={() => cancelCompletion(job.id)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <button
                      disabled={busyJobs.has(job.id)}
                      title={STATUS_NEXT[job.status] === 'completed' && !(worksheetComplete[job.id] ?? isWorksheetComplete(job.id)) ? 'You can complete the job, but the report may be incomplete' : undefined}
                      className={`text-sm border border-[#012169] text-[#012169] px-4 py-2.5 rounded-md font-medium hover:bg-[#eef1f9] disabled:opacity-50 transition-colors ${STATUS_NEXT[job.status] === 'completed' && !(worksheetComplete[job.id] ?? isWorksheetComplete(job.id)) ? 'ring-1 ring-amber-400' : ''}`}
                      onClick={() => handleAdvanceStatus(job)}
                    >
                      {busyJobs.has(job.id) ? 'Saving...' : `Mark as ${STATUS_LABEL[STATUS_NEXT[job.status]!]} →`}
                    </button>
                    {STATUS_NEXT[job.status] === 'completed' && !(worksheetComplete[job.id] ?? isWorksheetComplete(job.id)) && (
                      <p className="text-xs text-amber-600 mt-1">Worksheet incomplete</p>
                    )}
                  </div>
                )
              )}

            </div>

            {/* Inline worksheet */}
            {activeJobId === job.id && (
              <div className="mt-4 pt-4 border-t border-black/5">
                <div className="bg-white/60 rounded-lg p-2 sm:p-4">
                  <Suspense fallback={<p className="text-sm text-gray-400 py-4 text-center">Loading worksheet...</p>}>
                    <PdfEditor
                      jobId={job.id}
                      jobType={job.type}
                      jobStatus={job.status}
                      jobTitle={job.title}
                      engineerEmail={job.engineer?.email ?? null}
                      onCompleteChange={v => setWorksheetComplete(prev => ({ ...prev, [job.id]: v }))}
                    />
                  </Suspense>
                </div>
              </div>
            )}

          </div>
        ))}
      </div>
    </div>
  )
}
