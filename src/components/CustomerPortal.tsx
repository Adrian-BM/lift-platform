import { useEffect, useState } from 'react'
import { getCustomerJobs, formatJobTitle } from '../lib/jobs'
import { getDocuments } from '../lib/documents'
import { getPhotos } from '../lib/photos'
import PhotoGrid from './PhotoGrid'
import type { Job } from '../lib/jobs'
import type { Document } from '../lib/documents'
import type { Photo } from '../lib/photos'

const STATUS_CARD: Record<string, string> = {
  assigned:    'border-gray-200 border-l-4 border-l-gray-300',
  in_progress: 'border-gray-200 border-l-4 border-l-blue-500',
  completed:   'border-gray-200 border-l-4 border-l-green-500',
}

const STATUS_BADGE: Record<string, string> = {
  assigned:    'bg-gray-100 text-gray-600',
  in_progress: 'bg-blue-100 text-blue-700',
  completed:   'bg-emerald-100 text-emerald-700',
}

const STATUS_LABEL: Record<string, string> = {
  assigned:    'Scheduled',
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

function DocIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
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
    return (
      <div className="py-12 flex items-center justify-center">
        <p className="text-sm text-gray-400">Loading your service records...</p>
      </div>
    )
  }

  return (
    <div className="space-y-5">

      {/* Page header */}
      <div>
        <h2 className="text-base font-semibold text-gray-900">Service History</h2>
        <p className="text-sm text-gray-500 mt-0.5">Your lift maintenance and service records</p>
      </div>

      {/* Empty state */}
      {jobs.length === 0 && (
        <div className="py-16 text-center bg-white rounded-xl border border-gray-200 shadow-sm">
          <p className="text-base font-medium text-gray-500">No service records available yet</p>
          <p className="text-sm text-gray-400 mt-1">Your service history will appear here once work has been completed.</p>
        </div>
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
            className={`bg-white rounded-xl shadow-sm border p-5 transition-all duration-200 ${STATUS_CARD[job.status] ?? 'border-gray-200'}`}
          >

            {/* ── Header: title + status ── */}
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-[17px] font-bold text-gray-900 leading-tight tracking-tight break-words">
                {formatJobTitle(job)}
              </h3>
              <span className={`shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wide ${STATUS_BADGE[job.status] ?? 'bg-gray-100 text-gray-600'}`}>
                {STATUS_LABEL[job.status] ?? job.status}
              </span>
            </div>

            {/* ── Date · type · engineer ── */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 text-sm text-gray-500">
              <span className="font-medium text-gray-700">{formatDate(job.created_at)}</span>
              <span className="text-gray-300">·</span>
              <span>{TYPE_LABEL[job.type] ?? job.type}</span>
              {job.engineer && (
                <>
                  <span className="text-gray-300">·</span>
                  <span>{job.engineer.name ?? job.engineer.email}</span>
                </>
              )}
            </div>

            {/* ── Work summary ── */}
            {job.notes && (
              <div className="mt-4 pl-3 border-l-2 border-gray-200">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-1">Work Summary</p>
                <p className="text-sm text-gray-600 leading-relaxed">{job.notes}</p>
              </div>
            )}

            {/* ── Signed-off indicator ── */}
            {isSignedOff && (
              <div className="mt-4 flex items-center gap-1.5">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 text-emerald-500" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span className="text-xs font-semibold text-emerald-600">Completed · Signed off</span>
              </div>
            )}

            {/* ── Service report ── */}
            <div className="mt-5 pt-4 border-t border-gray-100">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-3">Service Report</p>

              {!latest ? (
                <p className="text-xs text-gray-400 italic">
                  No report available yet — will appear here once the service is completed.
                </p>
              ) : (
                <div className="space-y-3">

                  {/* Latest report row */}
                  <div className="flex items-center gap-3 bg-gray-50 rounded-lg p-3">
                    <div className="shrink-0 w-9 h-9 rounded-md bg-blue-50 flex items-center justify-center">
                      <DocIcon />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-gray-800">Service Report</p>
                      <p className="text-xs text-gray-400 truncate mt-0.5">{latest.file_name}</p>
                    </div>
                    <a
                      href={latest.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 text-sm bg-blue-600 text-white px-3 py-1.5 rounded-md font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
                    >
                      View Service Report
                    </a>
                  </div>

                  {/* Previous reports */}
                  {previous.length > 0 && (
                    <div className="pt-1">
                      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-2">Previous Reports</p>
                      <ul className="space-y-1.5">
                        {previous.map(doc => (
                          <li key={doc.id} className="flex items-center justify-between gap-3">
                            <p className="text-xs text-gray-500 min-w-0 truncate">{documentLabel(doc)}</p>
                            <a
                              href={doc.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="shrink-0 text-xs text-blue-600 font-medium hover:underline"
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

            {/* ── Photos ── */}
            {jobPhotos.length > 0 && (
              <div className="mt-5 pt-4 border-t border-gray-100">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-3">
                  Photos · {jobPhotos.length}
                </p>
                <PhotoGrid photos={jobPhotos} />
              </div>
            )}

          </div>
        )
      })}
    </div>
  )
}
