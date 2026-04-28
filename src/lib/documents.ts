import { supabase } from './supabase'

export interface Document {
  id: string
  job_id: string
  file_name: string
  storage_path: string
  created_at: string
  url: string
}

export async function uploadPdf(
  jobId: string,
  file: Blob,
  fileName: string
): Promise<string> {
  if (!jobId) throw new Error('Missing jobId')
  if (!file) throw new Error('No file provided')
  if (!fileName) throw new Error('Missing fileName')

  // 1. Remove existing documents for this job (enforce one report per job)
  const { data: existing } = await supabase
    .from('documents')
    .select('storage_path')
    .eq('job_id', jobId)

  if (existing && existing.length > 0) {
    const paths = existing.map(d => d.storage_path)
    await supabase.storage.from('documents').remove(paths)
    const { error: deleteError } = await supabase
      .from('documents')
      .delete()
      .eq('job_id', jobId)
    if (deleteError) throw deleteError
  }

  // 2. Upload new file to storage
  const uniqueName = `${crypto.randomUUID()}-${fileName}`
  const path = `${jobId}/${uniqueName}`

  const { error: uploadError } = await supabase.storage
    .from('documents')
    .upload(path, file, { contentType: 'application/pdf' })

  if (uploadError) {
    console.error('UPLOAD ERROR:', uploadError)
    throw uploadError
  }

  // 3. Insert new document record
  const { error: insertError } = await supabase
    .from('documents')
    .insert({ job_id: jobId, file_name: fileName, storage_path: path })

  if (insertError) {
    console.error('DB INSERT ERROR:', insertError)
    throw insertError
  }

  const { data } = supabase.storage.from('documents').getPublicUrl(path)
  if (!data?.publicUrl) throw new Error('Failed to generate public URL')

  return data.publicUrl
}

export async function getDocuments(jobId: string) {
  if (!jobId) return { documents: null, error: new Error('Missing jobId') }

  const { data, error } = await supabase
    .from('documents')
    .select('*')
    .eq('job_id', jobId)
    .order('created_at', { ascending: false })

  if (error) return { documents: null, error }

  const documents: Document[] = (data ?? []).map(doc => ({
    ...doc,
    url: supabase.storage.from('documents').getPublicUrl(doc.storage_path).data.publicUrl,
  }))

  return { documents, error: null }
}
