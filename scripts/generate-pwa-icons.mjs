
import sharp from 'sharp'
import { access } from 'node:fs/promises'

const input = 'public/app-icon.svg'

const icons = [
  { name: 'pwa-192x192.png', size: 192 },
  { name: 'pwa-512x512.png', size: 512 },
  { name: 'apple-touch-icon.png', size: 180 },
]

async function generateIcons() {
  try {
    await access(input)

    for (const icon of icons) {
      await sharp(input)
        .resize(icon.size, icon.size)
        .png()
        .toFile(`public/${icon.name}`)

      console.log(`Created: public/${icon.name}`)
    }

    console.log('\nAll PWA icons generated successfully.')
  } catch (error) {
    console.error('Icon generation failed:', error.message)
    process.exitCode = 1
  }
}

generateIcons()
