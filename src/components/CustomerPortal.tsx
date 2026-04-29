import { useEffect, useState } from 'react'
import { getCustomerJobs, formatJobTitle } from '../lib/jobs'
import { getDocuments } from '../lib/documents'
import { getPhotos } from '../lib/photos'
import PhotoGrid from './PhotoGrid'
import type { Job } from '../lib/jobs'
import type { Document } from '../lib/documents'
import type { Photo } from '../lib/photos'

const STATUS_BORDER: Record<string, string> = {
  assigned:    'border-l-[3px] border-l-gray-300',
  in_progress: 'border-l-[3px] border-l-[#012169]',
  completed:   'border-l-[3px] border-l-emerald-500',
}

const STATUS_BADGE: Record<string, string> = {
  assigned:    'bg-gray-100 text-gray-600',
  in_progress: 'bg-[#e8edf7] text-[#012169]',
  completed:   'bg-emerald-50 text-emerald-700',
}

const STATUS_LABEL: Record<string, string> = {
  assigned:    'Assigned',
  in_progress: 'In Progress',
  completed:   'Completed',
}

const TYPE_LABEL: Record<string, string> = {
  callout: 'Callout',
  repair:  'Repair',
  service: 'Service',
}

const PREV_REPORT_LIMIT = 3

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

function documentLabel(doc: Document) {
  return `Service Report – ${formatDate(doc.created_at)}`
}

function Field({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div>
      <span className="text-[11px] font-medium text-gray-400 uppercase tracking-wide">{label}</span>
      <p className={`mt-0.5 text-sm ${muted ? 'text-gray-400 italic' : 'text-gray-700'}`}>{value}</p>
    </div>
  )
}

export default function CustomerPortal() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [documents, setDocuments] = useState<Record<string, Document[]>>({})
  const [photos, setPhotos] = useState<Record<string, Photo[]>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const { jobs: jobsData } = await getCustomerJobs()
      const loaded = jobsData ?? []
      setJobs(loaded)

      const docMap: Record<string, Document[]> = {}
      const photoMap: Record<string, Photo[]> = {}
      await Promise.all(loaded.map(async job => {
        const { documents: docs } = await getDocuments(job.id)
        if (docs) docMap[job.id] = docs
        const { photos: jobPhotos } = await getPhotos(job.id)
        if (jobPhotos) photoMap[job.id] = jobPhotos
      }))
      setDocuments(docMap)
      setPhotos(photoMap)
      setLoading(false)
    }
    load()
  }, [])

  if (loading) {
    return <p className="text-sm text-gray-400">Loading...</p>
  }

  return (
    <div className="space-y-4">

      {/* Page header */}
      <div>
        <h2 className="text-base font-semibold text-gray-900">Service History</h2>
        <p className="text-sm text-gray-500 mt-0.5">Your lift maintenance and service records</p>
      </div>

      {jobs.length === 0 && (
        <p className="text-sm text-gray-400">No service records found for this account.</p>
      )}

      {jobs.map(job => {
        const docs = documents[job.id] ?? []
        const [latest, ...allPrevious] = docs
        const previous = allPrevious.slice(0, PREV_REPORT_LIMIT)
        const overflow = allPrevious.length - previous.length
        const isSignedOff = job.status === 'completed' && !!latest
        const jobPhotos = photos[job.id] ?? []

        return (
          <div
            key={job.id}
            className={`bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6 ${STATUS_BORDER[job.status] ?? 'border-l-[3px] border-l-gray-200'}`}
          >
            {/* Title + status badge */}
            <div className="flex justify-between items-start gap-3">
              <p className="text-base font-semibold text-gray-800 leading-snug break-words">
                {formatJobTitle(job)}
              </p>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_BADGE[job.status] ?? 'bg-gray-100 text-gray-500'}`}>
                  {STATUS_LABEL[job.status] ?? job.status}
                </span>
                {jobPhotos.length > 0 && (
                  <span className="text-[11px] text-gray-400">{jobPhotos.length} photos</span>
                )}
              </div>
            </div>

            {/* Metadata row */}
            <div className="flex flex-wrap gap-x-6 gap-y-3 mt-4">
              <Field label="Type"     value={TYPE_LABEL[job.type] ?? job.type} />
              <Field label="Date"     value={formatDate(job.created_at)} />
              <Field
                label="Engineer"
                value={job.engineer?.name ?? job.engineer?.email ?? 'Not assigned'}
                muted={!job.engineer}
              />
            </div>

            {/* Work summary */}
            <div className="mt-4">
              <span className="text-[11px] font-medium text-gray-400 uppercase tracking-wide">Work Summary</span>
              <p className={`mt-1 text-sm ${job.notes ? 'text-gray-700' : 'text-gray-400 italic'}`}>
                {job.notes ?? 'Routine maintenance completed. No issues reported.'}
              </p>
            </div>

            {/* Completion indicator */}
            {isSignedOff && (
              <p className="mt-3 text-xs text-emerald-600 font-medium">
                Completed · Report available · Signed off
              </p>
            )}

            {/* Report section */}
            <div className="mt-6 pt-4 border-t border-gray-100">
              <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wide mb-3">Service Report</p>
              {!latest ? (
                <p className="text-xs text-gray-400">
                  No reports available yet. Reports will appear here once a service is completed.
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-700 truncate">{documentLabel(latest)}</p>
                      <p className="text-xs text-gray-400 mt-0.5">Latest Report</p>
                    </div>
                    <a
                      href={latest.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 text-sm border border-[#012169] text-[#012169] px-3 py-1.5 rounded-md hover:bg-[#eef1f9] transition-colors"
                    >
                      View Report
                    </a>
                  </div>

                  {previous.length > 0 && (
                    <div className="pt-2 border-t border-gray-50">
                      <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wide mb-2">Previous Reports</p>
                      <ul className="space-y-1.5">
                        {previous.map(doc => (
                          <li key={doc.id} className="flex items-center justify-between gap-3">
                            <p className="text-xs text-gray-500">{documentLabel(doc)}</p>
                            <a
                              href={doc.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="shrink-0 text-xs text-[#012169] hover:underline"
                            >
                              View
                            </a>
                          </li>
                        ))}
                      </ul>
                      {overflow > 0 && (
                        <p className="mt-2 text-xs text-gray-400">
                          +{overflow} older {overflow === 1 ? 'report' : 'reports'}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Photos */}
            <div className="mt-6 pt-4 border-t border-gray-100">
              <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wide mb-3">Photos from this service</p>
              <PhotoGrid photos={jobPhotos} />
            </div>
          </div>
        )
      })}
    </div>
  )
}