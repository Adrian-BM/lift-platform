import { useState } from 'react'
import type { Photo } from '../lib/photos'

interface Props {
  photos: Photo[]
  emptyText?: string
  onDelete?: (photo: Photo) => void
  onReorder?: (photos: Photo[]) => void
}

export default function PhotoGrid({
  photos,
  emptyText = 'No photos uploaded for this service.',
  onDelete,
  onReorder,
}: Props) {
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)

  if (photos.length === 0) {
    return <p className="text-xs text-gray-400">{emptyText}</p>
  }

  function handleDragStart(index: number) {
    setDragIndex(index)
  }

  function handleDragEnter(index: number) {
    if (dragIndex === null || dragIndex === index) return
    setDragOverIndex(index)
  }

  function handleDragEnd() {
    if (dragIndex !== null && dragOverIndex !== null && dragIndex !== dragOverIndex) {
      const reordered = [...photos]
      const [moved] = reordered.splice(dragIndex, 1)
      reordered.splice(dragOverIndex, 0, moved)
      onReorder?.(reordered)
    }
    setDragIndex(null)
    setDragOverIndex(null)
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault()
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {photos.map((photo, index) => {
        const isDragging = dragIndex === index
        const isTarget = dragOverIndex === index && dragIndex !== index

        return (
          <div
            key={photo.id}
            className={`relative group rounded-md overflow-hidden ${
              onReorder ? 'cursor-grab active:cursor-grabbing' : ''
            } ${isDragging ? 'opacity-40' : ''} ${
              isTarget ? 'ring-2 ring-[#012169]' : ''
            }`}
            draggable={!!onReorder}
            onDragStart={() => handleDragStart(index)}
            onDragEnter={() => handleDragEnter(index)}
            onDragEnd={handleDragEnd}
            onDragOver={handleDragOver}
          >
            <a
              href={photo.url}
              target="_blank"
              rel="noopener noreferrer"
              draggable={false}
              onClick={e => { if (dragIndex !== null) e.preventDefault() }}
            >
              <img
                src={photo.url}
                alt=""
                draggable={false}
                className="w-full h-28 object-cover hover:opacity-90 hover:scale-[1.02] transition-all duration-150"
              />
            </a>

            {onDelete && (
              <button
                type="button"
                onClick={e => { e.stopPropagation(); onDelete(photo) }}
                className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 transition-opacity bg-black/60 hover:bg-black/80 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs leading-none"
                aria-label="Delete photo"
              >
                ✕
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
