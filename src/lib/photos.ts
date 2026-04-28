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

  // Consulta para obtener fotos del job específico
  const { data, error } = await supabase
    .from('photos')
    .select('*')
    .eq('job_id', jobId)
    .order('created_at', { ascending: false })

  // Si hay un error al consultar las fotos, lo devolvemos
  if (error) return { photos: null, error }

  // Mapeo para añadir la URL pública de las fotos
  const photos = (data ?? []).map(photo => ({
    ...photo,
    url: supabase.storage.from('photos').getPublicUrl(photo.storage_path).data.publicUrl,
  }))

  // Devolvemos las fotos y null para el error si todo ha ido bien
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

export async function uploadPhoto(jobId: string, file: File) {
  const path = `${jobId}/${crypto.randomUUID()}.jpg`  // Generar un nombre único para el archivo

  // Subir la foto al bucket "photos"
  const { error: uploadError } = await supabase.storage
    .from('photos')
    .upload(path, file)

  // Si hubo un error al subir, lo devolvemos
  if (uploadError) return { photo: null, error: uploadError }

  // Insertar la foto en la base de datos, asociando con el job_id
  const { data, error: insertError } = await supabase
    .from('photos')
    .insert({ job_id: jobId, storage_path: path })
    .select()
    .single()

  // Si hubo un error al insertar en la base de datos, lo devolvemos
  if (insertError) return { photo: null, error: insertError }

  // Obtener la URL pública de la foto
  const url = supabase.storage.from('photos').getPublicUrl(path).data.publicUrl

  // Devolvemos el objeto de la foto con la URL pública
  return { photo: { ...data, url } as Photo, error: null }
}