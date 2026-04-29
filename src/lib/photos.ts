import { supabase } from './supabase'

export interface Photo {
  id: string
  job_id: string
  storage_path: string
  created_at: string
  url: string
}

export async function getPhotos(jobId: string) {
  if (!jobId) return { photos: null, error: new Error('Missing jobId') }

  const { data, error } = await supabase
    .from('photos')
    .select('*')
    .eq('job_id', jobId)
    .order('created_at', { ascending: false })

  if (error) return { photos: null, error }

  const photos = (data ?? []).map(photo => ({
    ...photo,
    url: supabase.storage.from('photos').getPublicUrl(photo.storage_path).data.publicUrl,
  }))

  console.log('Fetched photos:', photos.map(p => ({ id: p.id, storage_path: p.storage_path })))

  return { photos, error: null }
}

export async function getPhotoCounts(jobIds: string[]): Promise<Record<string, number>> {
  if (jobIds.length === 0) return {}

  const { data, error } = await supabase
    .from('photos')
    .select('job_id')
    .in('job_id', jobIds)

  if (error || !data) return {}

  return data.reduce<Record<string, number>>((acc, row) => {
    acc[row.job_id] = (acc[row.job_id] ?? 0) + 1
    return acc
  }, {})
}

export async function deletePhoto(photo: Photo) {
  console.log('Deleting exact photo object:', photo)

  const storageResult = await supabase.storage
    .from('photos')
    .remove([photo.storage_path])

  console.log('Storage delete result:', storageResult)

  const dbResult = await supabase
    .from('photos')
    .delete()
    .eq('id', photo.id)

  console.log('DB delete result:', dbResult)

  return { error: dbResult.error ?? null }
}

export async function uploadPhoto(jobId: string, file: File) {
  // 🔴 SESSION VALIDATION (KEY)
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return { photo: null, error: new Error('User not authenticated') }
  }

  const path = `${jobId}/${crypto.randomUUID()}.jpg`

  const { error: uploadError } = await supabase.storage
    .from('photos')
    .upload(path, file)

  if (uploadError) return { photo: null, error: uploadError }

  const { data, error: insertError } = await supabase
    .from('photos')
    .insert({ job_id: jobId, storage_path: path })
    .select()
    .single()

  if (insertError) return { photo: null, error: insertError }

  const url = supabase.storage.from('photos').getPublicUrl(path).data.publicUrl

  return { photo: { ...data, url } as Photo, error: null }
}