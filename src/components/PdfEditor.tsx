import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { uploadPdf } from '../lib/documents'
import { getPhotos, uploadPhoto } from '../lib/photos'
import type { Photo } from '../lib/photos'
import PhotoGrid from './PhotoGrid'

interface Field {
  id: string
  x: number
  y: number
  text: string
}

function makeInitialFields(jobTitle: string, engineerEmail: string | null): Field[] {
  return [
    { id: 'engineerName',    x: 60, y: 80,  text: engineerEmail ?? '' },
    { id: 'site',            x: 60, y: 140, text: '' },
    { id: 'jobReference',    x: 60, y: 200, text: jobTitle },
    { id: 'workDescription', x: 60, y: 260, text: '' },
  ]
}

interface Props {
  jobId: string
  jobType: string
  jobStatus: string
  jobTitle: string
  engineerEmail: string | null
}

const inputClass =
  'border border-gray-300 rounded-md px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-[#4285F4] text-gray-800'
const readonlyClass =
  'border border-gray-200 rounded-md px-3 py-2 text-sm w-full bg-gray-50 text-gray-500 cursor-default'
const labelClass =
  'block text-[11px] font-medium text-gray-400 uppercase tracking-wide mb-1'

export default function PdfEditor({ jobId, jobType, jobStatus, jobTitle, engineerEmail }: Props) {
  const [fields, setFields] = useState<Field[]>(() => makeInitialFields(jobTitle, engineerEmail))
  const [generating, setGenerating] = useState(false)
  const [generated, setGenerated] = useState(false)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const fieldsRef = useRef(fields)
  const lastLoadedJobId = useRef<string | null>(null)

  useEffect(() => { fieldsRef.current = fields }, [fields])

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`worksheet_${jobId}`)
      if (saved) {
        setFields(JSON.parse(saved))
        if (lastLoadedJobId.current !== jobId) {
          toast('Worksheet loaded')
          lastLoadedJobId.current = jobId
        }
      } else {
        setFields(makeInitialFields(jobTitle, engineerEmail))
      }
    } catch {
      setFields(makeInitialFields(jobTitle, engineerEmail))
    }
  }, [jobId])

  useEffect(() => {
    getPhotos(jobId).then(({ photos: loaded }) => setPhotos(loaded ?? []))
  }, [jobId])

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    const { photo, error } = await uploadPhoto(jobId, file)
    if (error) {
      console.error(error)
      toast.error('Upload failed')
    } else if (photo) {
      setPhotos(prev => [photo, ...prev])
    }
    setUploading(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function getValue(id: string) {
    return fields.find(f => f.id === id)?.text ?? ''
  }

  function handleChange(id: string, value: string) {
    setFields(prev => prev.map(f => f.id === id ? { ...f, text: value } : f))
  }

  function handleSave() {
    localStorage.setItem(`worksheet_${jobId}`, JSON.stringify(fieldsRef.current))
    toast.success('Worksheet saved')
  }

  async function handleExport() {
    setGenerating(true)
    setGenerated(false)
    try {
    const pdfDoc = await PDFDocument.create()
    const font     = await pdfDoc.embedFont(StandardFonts.Helvetica)
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

    const page = pdfDoc.addPage([595, 842])
    const ML   = 50
    const MR   = 545
    const COL2 = 320

    const f = Object.fromEntries(fieldsRef.current.map(f => [f.id, f.text]))
    const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

    function t(str: string, x: number, y: number, size: number, bold = false) {
      page.drawText(str || '—', { x, y, size, font: bold ? fontBold : font })
    }

    function wrap(str: string, x: number, startY: number, size: number, maxWidth: number, lineHeight: number) {
      const words = (str || '—').split(' ')
      let currentLine = ''
      let y = startY
      for (const word of words) {
        const test = currentLine ? `${currentLine} ${word}` : word
        if (font.widthOfTextAtSize(test, size) > maxWidth && currentLine) {
          page.drawText(currentLine, { x, y, size, font })
          y -= lineHeight
          currentLine = word
        } else {
          currentLine = test
        }
      }
      if (currentLine) page.drawText(currentLine, { x, y, size, font })
    }

    const siteText = f['site']            || 'Not specified'
    const workText = f['workDescription'] || 'No work description provided'

    // Header
    t('LIFT SERVICE REPORT', ML, 792, 20, true)
    page.drawLine({ start: { x: ML, y: 767 }, end: { x: MR, y: 767 }, thickness: 0.5 })

    // Metadata — two columns (compact)
    t('JOB REFERENCE', ML,   737, 9, true)
    t('DATE',          COL2, 737, 9, true)
    t(f['jobReference'], ML,   723, 11)
    t(today,             COL2, 723, 11)

    t('ENGINEER', ML,   705, 9, true)
    t('JOB TYPE', COL2, 705, 9, true)
    t(f['engineerName'], ML,   691, 11)
    t(jobType,           COL2, 691, 11)

    // Site
    t('SITE', ML, 665, 12, true)
    t(siteText, ML, 649, 11)

    // Work carried out
    t('WORK CARRIED OUT', ML, 623, 12, true)
    wrap(workText, ML, 607, 11, 495, 16)

    // Footer
    page.drawLine({ start: { x: ML, y: 110 }, end: { x: MR, y: 110 }, thickness: 0.5 })
    const statusLabel = `Status: ${jobStatus}`
    t(statusLabel, MR - fontBold.widthOfTextAtSize(statusLabel, 9), 94, 9, true)
    t('Photos available in the customer portal for this job', ML, 78, 8)

    const fileName = `report-${jobId}.pdf`
    const bytes = await pdfDoc.save()

    // Trigger download first — upload failure must not block the user
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.click()
    URL.revokeObjectURL(url)

      try {
        await uploadPdf(jobId, blob, fileName)
        toast.success('PDF saved and downloaded')
      } catch (err) {
        console.error(err)
        toast.error('PDF downloaded (upload failed)')
      }
      setGenerated(true)
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto bg-white border border-gray-200 rounded-lg p-6 shadow-sm">

      {/* Header */}
      <div className="mb-6 pb-5 border-b border-gray-100">
        <h2 className="text-base font-semibold text-gray-800">Service Report</h2>
        <p className="text-sm text-gray-500 mt-0.5">{jobTitle}</p>
        {engineerEmail && (
          <p className="text-xs text-gray-400 mt-0.5">{engineerEmail}</p>
        )}
      </div>

      {/* Section 1: Job details (read-only) */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Job Reference</label>
          <input className={readonlyClass} value={getValue('jobReference')} readOnly />
        </div>
        <div>
          <label className={labelClass}>Engineer</label>
          <input className={readonlyClass} value={getValue('engineerName')} readOnly />
        </div>
      </div>

      {/* Section 2: Site */}
      <div className="mt-5">
        <label className={labelClass}>Site</label>
        <input
          className={inputClass}
          value={getValue('site')}
          placeholder="e.g. Building A, Floor 3"
          onChange={e => handleChange('site', e.target.value)}
        />
      </div>

      {/* Section 3: Work description */}
      <div className="mt-5">
        <label className={labelClass}>Work Description</label>
        <textarea
          className={`${inputClass} min-h-[140px] resize-none`}
          value={getValue('workDescription')}
          placeholder="Describe the work carried out..."
          onChange={e => handleChange('workDescription', e.target.value)}
        />
      </div>

      {/* Photos */}
      <div className="mt-6 pt-5 border-t border-gray-100">
        <p className={labelClass}>Photos</p>
        <p className="text-xs text-gray-400 mt-1 mb-3">
          Upload photos as evidence of the work carried out.
        </p>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handlePhotoUpload}
        />
        <button
          type="button"
          disabled={uploading}
          className="text-sm border border-gray-300 text-gray-600 px-3 py-1.5 rounded-md hover:bg-gray-50 disabled:opacity-50 transition-colors"
          onClick={() => fileInputRef.current?.click()}
        >
          {uploading ? 'Uploading...' : 'Upload photo'}
        </button>
        {photos.length > 0 && (
          <div className="mt-3">
            <PhotoGrid photos={photos} />
          </div>
        )}
      </div>

      {/* Action bar */}
      <div className="flex justify-between items-center mt-6 pt-5 border-t border-gray-100">
        <button
          className="text-sm border border-gray-300 text-gray-600 px-4 py-2 rounded-md hover:bg-gray-50 transition-colors"
          onClick={handleSave}
        >
          Save
        </button>
        <button
          disabled={generating}
          className="text-sm bg-[#4285F4] text-white px-4 py-2 rounded-md hover:bg-[#357AE8] disabled:opacity-60 transition-colors"
          onClick={handleExport}
        >
          {generating ? 'Generating...' : 'Generate PDF'}
        </button>
      </div>

      {generated && (
        <p className="mt-3 text-xs text-green-600 font-medium text-right">
          Report generated successfully
        </p>
      )}
    </div>
  )
}
