'use client'

import { useEffect, useState, type ReactNode } from 'react'

/**
 * Pixieset-style masonry. Every photo keeps its own proportions (nothing is cropped)
 * and goes into the shortest column, so the order still reads left to right.
 * Tiles are positioned absolutely so they never remount when sizes change.
 */
export function MasonryGrid({
  ids,
  ratios,
  children,
}: {
  ids: string[]
  ratios: Record<string, number>
  children: (id: string, index: number) => ReactNode
}) {
  const [node, setNode] = useState<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    if (!node) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(node)
    return () => observer.disconnect()
  }, [node])

  const columns = width < 600 ? 2 : width < 1000 ? 3 : 4
  const gap = width < 600 ? 6 : 12
  const columnWidth = Math.max(0, (width - gap * (columns - 1)) / columns)
  const heights = Array<number>(columns).fill(0)
  const tiles = ids.map((id) => {
    const column = heights.indexOf(Math.min(...heights))
    const height = columnWidth / (ratios[id] || 0.75)
    const tile = { id, left: column * (columnWidth + gap), top: heights[column], height }
    heights[column] += height + gap
    return tile
  })

  return (
    <div ref={setNode} className="relative" style={{ height: Math.max(0, Math.max(...heights) - gap) }}>
      {width > 0 && tiles.map((tile, index) => (
        <div key={tile.id} className="absolute" style={{ left: tile.left, top: tile.top, width: columnWidth, height: tile.height }}>
          {children(tile.id, index)}
        </div>
      ))}
    </div>
  )
}
