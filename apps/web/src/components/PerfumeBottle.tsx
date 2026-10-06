interface PerfumeBottleProps {
  imageUrl?: string | null
  name?: string
}

export function PerfumeBottle({ imageUrl, name = 'PERFUMIA signature fragrance' }: PerfumeBottleProps) {
  if (imageUrl) {
    return (
      <div className="product-image-stage" aria-label={name}>
        <span className="product-image-glow" />
        <img className="hero-product-image" src={imageUrl} alt={name} />
      </div>
    )
  }

  return (
    <svg className="perfume-bottle-svg" viewBox="0 0 420 560" role="img" aria-label={name}>
      <defs>
        <linearGradient id="glass" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".92" />
          <stop offset=".35" stopColor="#f8dfe5" stopOpacity=".6" />
          <stop offset=".7" stopColor="#eeb7c6" stopOpacity=".7" />
          <stop offset="1" stopColor="#fff6f4" stopOpacity=".85" />
        </linearGradient>
        <linearGradient id="juice" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f4b6c4" stopOpacity=".45" />
          <stop offset="1" stopColor="#d87991" stopOpacity=".7" />
        </linearGradient>
        <linearGradient id="gold" x1="0" x2="1">
          <stop offset="0" stopColor="#a97842" />
          <stop offset=".48" stopColor="#efd39c" />
          <stop offset="1" stopColor="#8d6034" />
        </linearGradient>
        <linearGradient id="cap" x1="0" x2="1">
          <stop offset="0" stopColor="#161214" />
          <stop offset=".5" stopColor="#3b3034" />
          <stop offset="1" stopColor="#0c0a0b" />
        </linearGradient>
        <filter id="bottleShadow" x="-40%" y="-40%" width="180%" height="200%">
          <feDropShadow dx="0" dy="22" stdDeviation="22" floodColor="#6d2f42" floodOpacity=".22" />
        </filter>
      </defs>
      <g filter="url(#bottleShadow)">
        <ellipse cx="210" cy="506" rx="118" ry="17" fill="#8f4e60" opacity=".13" />
        <rect x="155" y="64" width="110" height="72" rx="12" fill="url(#cap)" />
        <rect x="166" y="132" width="88" height="26" rx="7" fill="url(#gold)" />
        <rect x="178" y="154" width="64" height="48" rx="12" fill="#f4d3d9" stroke="#fff" strokeOpacity=".7" />
        <path d="M115 210c8-18 23-26 44-26h102c21 0 36 8 44 26l28 68c7 17 10 36 10 54v116c0 36-24 61-61 61H138c-37 0-61-25-61-61V332c0-18 3-37 10-54l28-68Z" fill="url(#glass)" stroke="#fff" strokeWidth="3" strokeOpacity=".72" />
        <path d="M90 353h240v93c0 30-19 49-50 49H140c-31 0-50-19-50-49v-93Z" fill="url(#juice)" opacity=".78" />
        <path d="M122 224c18-18 34-21 55-21" stroke="#fff" strokeWidth="12" strokeLinecap="round" opacity=".52" />
        <rect x="122" y="289" width="176" height="118" rx="12" fill="#fff8f4" fillOpacity=".85" stroke="#bc8f78" strokeOpacity=".35" />
        <text x="210" y="326" textAnchor="middle" fill="#543a42" fontFamily="Georgia, serif" fontSize="18" letterSpacing="5">PERFUMIA</text>
        <text x="210" y="355" textAnchor="middle" fill="#8c6370" fontFamily="Georgia, serif" fontSize="13" fontStyle="italic">Maison de parfum</text>
        <path d="M166 376h88" stroke="#a87d72" opacity=".35" />
        <text x="210" y="392" textAnchor="middle" fill="#5e3e47" fontFamily="Arial, sans-serif" fontSize="8" letterSpacing="3">EAU DE PARFUM</text>
      </g>
    </svg>
  )
}
