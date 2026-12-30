import QRCode from 'qrcode'
import { taggoUrl } from '../../lib/publicUrl'
import { MONOGRAM_PATHS } from './monogramPaths'

const qrOptions = {
  // Niveau H : jusqu'à 30 % du code peut être masqué, ce qui laisse la place au logo.
  errorCorrectionLevel: 'H' as const,
  margin: 4,
  width: 640,
  color: {
    dark: '#000000',
    light: '#ffffff',
  },
}

export function buildQrTargetUrl(publicId: string): string {
  return taggoUrl(publicId)
}

/** Pose le monogramme TAGGO au centre, sur un fond blanc (environ 22 % de la largeur). */
function withLogo(svg: string): string {
  const size = Number(/viewBox="0 0 (\d+(?:\.\d+)?)/.exec(svg)?.[1])
  if (!size) return svg
  const box = size * 0.22
  const at = (size - box) / 2
  const inner = box * 0.86
  const offset = (size - inner) / 2
  const logo =
    `<rect x="${at}" y="${at}" width="${box}" height="${box}" rx="${box * 0.14}" fill="#ffffff"/>` +
    `<svg x="${offset}" y="${offset}" width="${inner}" height="${inner}" viewBox="124 124 130 130">${MONOGRAM_PATHS}</svg>`
  return svg.replace('</svg>', `${logo}</svg>`)
}

export async function generateQrSvg(publicId: string): Promise<string> {
  return withLogo(await QRCode.toString(buildQrTargetUrl(publicId), { ...qrOptions, type: 'svg' }))
}

export async function generateQrPng(publicId: string): Promise<string> {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  // Sans dessin possible (environnement de test), le QR reste valide, sans logo.
  if (!context) return QRCode.toDataURL(buildQrTargetUrl(publicId), qrOptions)

  const svg = (await generateQrSvg(publicId)).replace('<svg ', `<svg width="${qrOptions.width}" height="${qrOptions.width}" `)
  const image = new Image()
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve()
    image.onerror = () => reject(new Error('qr_render_failed'))
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })
  canvas.width = canvas.height = qrOptions.width
  context.drawImage(image, 0, 0)
  return canvas.toDataURL('image/png')
}
