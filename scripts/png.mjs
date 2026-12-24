import sharp from 'sharp'
import { readFileSync } from 'node:fs'

const jobs = [
  ['public/icons/icon-192.svg', 'public/icons/icon-192.png', 192],
  ['public/icons/icon-512.svg', 'public/icons/icon-512.png', 512],
  ['public/icons/apple-touch-icon.svg', 'public/icons/apple-touch-icon.png', 180],
]

for (const [src, out, size] of jobs) {
  await sharp(readFileSync(src), { density: 400 })
    .resize(size, size)
    .png()
    .toFile(out)
  console.log('✓', out)
}
