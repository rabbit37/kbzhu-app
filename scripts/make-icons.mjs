import { writeFileSync } from 'node:fs'

// run: node scripts/make-icons.mjs
// Простая детерминированная иконка: скруглённый квадрат + кольцо + тарелка.
const sizes = [192, 512, 180]

function svg(size) {
  const s = size
  const r = s * 0.22
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#B4552B"/>
      <stop offset="1" stop-color="#E08A4F"/>
    </linearGradient>
  </defs>
  <rect width="${s}" height="${s}" rx="${r}" fill="url(#g)"/>
  <circle cx="${s / 2}" cy="${s / 2}" r="${s * 0.30}" fill="none" stroke="#FFF7F0" stroke-width="${s * 0.055}" opacity=".92"/>
  <circle cx="${s / 2}" cy="${s / 2}" r="${s * 0.135}" fill="#FFF7F0" opacity=".92"/>
</svg>`
}

for (const size of sizes) {
  const name = size === 180 ? 'apple-touch-icon.png' : `icon-${size}.png`
  // Пишем SVG рядом; PNG генерируется отдельно (см. README иконок)
  if (size !== 180) writeFileSync(`public/icons/${name.replace('.png', '.svg')}`, svg(size))
}
writeFileSync('public/icons/apple-touch-icon.svg', svg(180))
console.log('SVG иконки записаны')
