import { useState } from 'react'
import { Camera } from './Icons'

interface Props {
  imageUrl?: string | null
  name: string
  className?: string
  eager?: boolean
}

export function PerfumeMedia({ imageUrl, name, className = '', eager = false }: Props) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)
  const showImage = Boolean(imageUrl) && brokenUrl !== imageUrl
  return (
    <div className={`perfume-media ${className}`.trim()}>
      {showImage ? (
        <img src={imageUrl || ''} alt={name} loading={eager ? 'eager' : 'lazy'} onError={() => setBrokenUrl(imageUrl || '')} />
      ) : (
        <div className="perfume-photo-placeholder" aria-label={`${name} image not available`}>
          <Camera />
          <span>Image added by admin</span>
        </div>
      )}
    </div>
  )
}
