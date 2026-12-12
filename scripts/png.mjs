import sharp from 'sharp'
import { readFileSync } from 'node:fs'

const jobs = [
  ['icons/icon-192.svg', 'icons/icon-192.png', 192],
  ['icons/icon-512.svg', 'icons/icon-512.png', 512],
  ['icons/apple-touch-icon.svg', 'icons/apple-touch-icon.png', 180],
]

for (const [src, out, size] of jobs) {
  await sharp(readFileSync(src), { density: 400 })
    .resize(size, size)
    .png()
    .toFile(out)
  console.log('✓', out)
}
