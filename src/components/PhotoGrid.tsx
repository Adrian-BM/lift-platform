import type { Photo } from '../lib/photos'

interface Props {
  photos: Photo[]
  emptyText?: string
}

export default function PhotoGrid({
  photos,
  emptyText = 'No photos uploaded for this service.',
}: Props) {
  if (photos.length === 0) {
    return <p className="text-xs text-gray-400">{emptyText}</p>
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {photos.map(photo => (
        <a
          key={photo.id}
          href={photo.url}
          target="_blank"
          rel="noopener noreferrer"
          className="block overflow-hidden rounded-md"
        >
          <img
            src={photo.url}
            alt=""
            className="w-full h-24 object-cover rounded-md cursor-pointer hover:opacity-90 hover:scale-[1.02] transition-all duration-150"
          />
        </a>
      ))}
    </div>
  )
}
