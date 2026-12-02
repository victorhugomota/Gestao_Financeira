// Gera os ícones PNG do PWA a partir de public/favicon.svg
import sharp from 'sharp'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const svg = await readFile(new URL('../public/favicon.svg', import.meta.url))
const out = (n) => fileURLToPath(new URL(`../public/${n}`, import.meta.url))

await sharp(svg).resize(192, 192).png().toFile(out('pwa-192.png'))
await sharp(svg).resize(512, 512).png().toFile(out('pwa-512.png'))
await sharp(svg).resize(180, 180).png().toFile(out('apple-touch-icon.png'))
// Maskable: ícone com margem de segurança sobre fundo sólido
const inner = await sharp(svg).resize(400, 400).png().toBuffer()
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#0f766e' } })
  .composite([{ input: inner, gravity: 'center' }]).png().toFile(out('pwa-maskable-512.png'))
console.log('Ícones gerados em public/')
