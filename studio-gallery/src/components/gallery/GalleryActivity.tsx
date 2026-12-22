import type { Photo } from '@/types/database'

export type ActivityStats = {
  visitors: number
  visits: number
  favorites: number
  downloads: number
  downloaders: number
  top: { photo_id: string; favorites: number; downloads: number }[]
}

export function GalleryActivity({ stats, photos }: { stats: ActivityStats; photos: Photo[] }) {
  const cards = [
    ['Visitors', stats.visitors],
    ['Daily visits', stats.visits],
    ['Favourites', stats.favorites],
    ['Downloads', stats.downloads],
    ['People who downloaded', stats.downloaders],
  ] as const

  return (
    <section className="mb-10">
      <h2 className="text-sm font-medium text-neutral-900 mb-3">Activity</h2>
      <dl className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {cards.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-neutral-200 bg-white p-3">
            <dt className="text-xs text-neutral-500">{label}</dt>
            <dd className="text-xl font-semibold text-neutral-900">{value}</dd>
          </div>
        ))}
      </dl>
      {stats.top.length > 0 && (
        <>
          <h3 className="text-xs text-neutral-500 mt-4 mb-2">Most popular photos</h3>
          <ul className="flex flex-wrap gap-3">
            {stats.top.map((item) => (
              <li key={item.photo_id} className="w-24 text-xs text-neutral-600">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photos.find((p) => p.id === item.photo_id)?.preview_url || ''} alt="" className="h-24 w-24 rounded object-cover" />
                ♥ {item.favorites} · ↓ {item.downloads}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
