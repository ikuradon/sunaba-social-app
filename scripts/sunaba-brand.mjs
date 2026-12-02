#!/usr/bin/env node
/**
 * Regenerates the sunaba brand artwork from the geometry below: the SVG
 * masters in `assets/sunaba/`, the raster icons and social cards, and the
 * wordmark paths in `src/view/icons/sunabaWordmark.ts`.
 *
 *   pnpm exec node scripts/sunaba-brand.mjs
 *
 * The mark is a bucket with a shovel stood in it (logo d3). The geometry here must
 * match `src/view/icons/SunabaMark.tsx`. The wordmark is "sunaba" in Inter Bold
 * (assets/fonts/inter, SIL OFL), converted to paths so no font is needed at
 * runtime.
 */
import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(path.join(root, 'package.json'))
const sharp = require('sharp')
const {Font} = require('fonteditor-core')

const COLORS = {
  light: {
    accent: '#D9822B',
    ink: '#3B2A1A',
    sand: '#F2C879',
    bg: '#FBF6EC',
    bgEdge: '#F3E7D0',
  },
  dark: {
    accent: '#F0A04B',
    ink: '#F3E9DA',
    sand: '#FFD596',
    bg: '#1E1913',
    bgEdge: '#2A231B',
  },
  /** On the amber ground of the app icon and favicons. */
  icon: {
    accent: '#FFF7EA',
    ink: '#3B2A1A',
    sand: '#F7CF92',
    bg: '#D9822B',
    bgEdge: '#D9822B',
  },
  /** For the Android splash, one image that sits on both cream and dark. */
  splash: {accent: '#D9822B', ink: '#A8611A', sand: '#F0BE6B'},
}

const BUCKET =
  'M14 32.5h36l-3.8 19.5a3.6 3.6 0 0 1-3.6 3H21.4a3.6 3.6 0 0 1-3.6-3z'

/**
 * Mark d3: a bucket seen from the front with its handle, a shovel stood nearly
 * upright in it (the blade is inside, out of sight), a little sand showing at
 * the rim, and an arc of sand as the ground. `simple` is the 16 and 32px
 * version: no handle or grains, thicker strokes.
 */
function markInner({accent, ink, sand = accent}, simple = false) {
  if (simple) {
    return (
      `<path d="M2 60.5q30-6 60 0" fill="none" stroke="${accent}" stroke-width="5.5" stroke-linecap="round"/>` +
      `<path d="${BUCKET}" transform="translate(0 -1)" fill="${accent}"/>` +
      `<path d="M14 26C19 17 27 17 32 20C37 17 45 17 50 26z" fill="${sand}"/>` +
      `<g transform="translate(35 1) rotate(7)"><rect x="-3.2" width="6.4" height="30" rx="3.2" fill="${ink}"/><rect x="-8" y="-1" width="16" height="7" rx="3.5" fill="${ink}"/></g>` +
      `<rect x="10" y="25" width="44" height="7" rx="3.5" fill="${ink}"/>`
    )
  }
  return (
    `<path d="M3 61q29-6 58 0" fill="none" stroke="${accent}" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M15 26C15 6 49 6 49 26" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="${BUCKET}" fill="${accent}"/>` +
    `<path d="M16 26C20 19 26 18 31 20C35 21.5 38 18.5 42 20C45 21.5 47 23.5 48 26z" fill="${sand}"/>` +
    `<g transform="translate(35 2) rotate(7)"><rect x="-2.4" width="4.8" height="29" rx="2.4" fill="${ink}"/><rect x="-6.5" y="-1.5" width="13" height="5" rx="2.5" fill="${ink}"/></g>` +
    `<rect x="12" y="25.5" width="40" height="5.5" rx="2.75" fill="${ink}"/>`
  )
}

function markSvg(scheme, {size = 64, bg = false, simple = false} = {}) {
  const c = COLORS[scheme]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">${
    bg ? `<rect width="64" height="64" fill="${c.bg}"/>` : ''
  }${markInner(c, simple)}</svg>`
}

// ---------------------------------------------------------------------------
// Wordmark
// ---------------------------------------------------------------------------

function wordmark(text, fontFile, height) {
  const font = Font.create(
    fs.readFileSync(path.join(root, 'assets/fonts/inter', fontFile)),
    {
      type: 'otf',
    },
  )
  const o = font.get()
  let x = 0
  const glyphs = []
  let minY = Infinity
  let maxY = -Infinity
  for (const ch of text) {
    const g = o.glyf[o.cmap[ch.codePointAt(0)]]
    for (const contour of g.contours ?? []) {
      for (const p of contour) {
        minY = Math.min(minY, p.y)
        maxY = Math.max(maxY, p.y)
      }
    }
    glyphs.push({g, x})
    x += g.advanceWidth
  }
  const scale = height / (maxY - minY)
  const num = n => Number(n.toFixed(2))
  const tx = px => num(px * scale)
  const ty = py => num((maxY - py) * scale)
  let d = ''
  for (const {g, x: gx} of glyphs) {
    for (const contour of g.contours ?? []) {
      d += contourPath(contour, gx, tx, ty)
    }
  }
  return {d, width: num(x * scale), height}
}

/** TrueType contour (quadratic, implied on-curve midpoints) to an SVG path. */
function contourPath(pts, dx, tx, ty) {
  const n = pts.length
  const P = i => {
    const p = pts[((i % n) + n) % n]
    return {x: p.x + dx, y: p.y, on: p.onCurve === true}
  }
  const mid = (a, b) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: true})
  let start = pts.findIndex(p => p.onCurve === true)
  let first
  if (start === -1) {
    first = mid(P(0), P(1))
    start = 0
  } else {
    first = P(start)
    start += 1
  }
  let d = `M${tx(first.x)} ${ty(first.y)}`
  let i = start
  let count = 0
  const total = start === 0 ? n : n
  while (count < total) {
    const p = P(i)
    if (p.on) {
      d += `L${tx(p.x)} ${ty(p.y)}`
      i += 1
      count += 1
    } else {
      const next = P(i + 1)
      const end = next.on ? next : mid(p, next)
      d += `Q${tx(p.x)} ${ty(p.y)} ${tx(end.x)} ${ty(end.y)}`
      i += next.on ? 2 : 1
      count += next.on ? 2 : 1
    }
  }
  return d + 'Z'
}

// ---------------------------------------------------------------------------
// Outputs
// ---------------------------------------------------------------------------

const write = (rel, data) => {
  const file = path.join(root, rel)
  fs.mkdirSync(path.dirname(file), {recursive: true})
  fs.writeFileSync(file, data)
  console.log('wrote', rel)
}

async function png(rel, svg, size) {
  const buf = await sharp(Buffer.from(svg), {density: 384})
    .resize(size.w ?? size, size.h ?? size)
    .png()
    .toBuffer()
  write(rel, buf)
}

/**
 * The mark centred on a square with padding, optionally on a solid colour
 * and/or with rounded corners (favicons). `mono` draws everything in one
 * colour.
 */
function iconSvg(
  scheme,
  {pad = 0.1, bg = true, mono, simple = false, radius = 0} = {},
) {
  const c = COLORS[scheme]
  const colors = mono ? {accent: mono, ink: mono, sand: mono} : c
  const s = 64 * (1 + pad * 2)
  const off = -64 * pad
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${off} ${off} ${s} ${s}">${
    bg
      ? `<rect x="${off}" y="${off}" width="${s}" height="${s}" rx="${radius * s}" fill="${c.bg}"/>`
      : ''
  }${markInner(colors, simple)}</svg>`
}

function cardSvg(scheme, gradient) {
  const c = COLORS[scheme]
  const wm = wordmark('sunaba', 'Inter-Bold.otf', 150)
  const markSize = 300
  const gap = 56
  const total = markSize + gap + wm.width
  const x0 = (1200 - total) / 2
  const y0 = (630 - markSize) / 2 - 20
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.bg}"/><stop offset="1" stop-color="${c.bgEdge}"/></linearGradient></defs>
<rect width="1200" height="630" fill="${gradient ? 'url(#g)' : c.bg}"/>
<g transform="translate(${x0} ${y0}) scale(${markSize / 64})">${markInner(c)}</g>
<g transform="translate(${x0 + markSize + gap} ${y0 + (markSize - wm.height) / 2 + 20})"><path d="${wm.d}" fill="${c.ink}"/></g>
</svg>`
}

/** Soft dunes under a warm sky, for the welcome modal. */
function dunesSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1432 1025" width="1432" height="1025">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FDF3E1"/><stop offset="0.6" stop-color="#FBF6EC"/><stop offset="1" stop-color="#F6E7CC"/></linearGradient>
<linearGradient id="d1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3DDB7"/><stop offset="1" stop-color="#EBCB98"/></linearGradient>
<linearGradient id="d2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EAC48C"/><stop offset="1" stop-color="#DDA866"/></linearGradient>
</defs>
<rect width="1432" height="1025" fill="url(#sky)"/>
<circle cx="1120" cy="220" r="120" fill="#F7D9A0" opacity="0.55"/>
<path d="M0 760 C220 640 420 700 640 740 C860 780 1100 650 1432 720 L1432 1025 L0 1025 Z" fill="url(#d1)"/>
<path d="M0 860 C260 790 480 880 740 880 C1000 880 1200 800 1432 850 L1432 1025 L0 1025 Z" fill="url(#d2)"/>
</svg>`
}

async function main() {
  // SVG masters
  write('assets/sunaba/mark-light.svg', markSvg('light') + '\n')
  write('assets/sunaba/mark-dark.svg', markSvg('dark') + '\n')
  write(
    'assets/sunaba/mark-light-simple.svg',
    markSvg('light', {simple: true}) + '\n',
  )
  write(
    'assets/sunaba/app-icon.svg',
    iconSvg('icon', {pad: 0.16}).replace(
      '<svg ',
      '<svg width="512" height="512" ',
    ) + '\n',
  )

  // The wordmark, as paths for react-native-svg.
  const small = wordmark('sunaba', 'Inter-Bold.otf', 17)
  const wide = wordmark('sunaba', 'Inter-Bold.otf', 20)
  write(
    'src/view/icons/sunabaWordmark.ts',
    `/*
 * Generated by scripts/sunaba-brand.mjs - do not edit. "sunaba" in Inter Bold,
 * as paths.
 */

/** Height 17, for the standalone logotype. */
export const WORDMARK_17 = {
  width: ${small.width},
  height: ${small.height},
  d: '${small.d}',
}

/** Height 20, set beside the mark in the logomark-with-type lockup. */
export const WORDMARK_20 = {
  width: ${wide.width},
  height: ${wide.height},
  d: '${wide.d}',
}
`,
  )

  // Web: favicons, touch icon, social cards, pinned-tab glyph.
  const fav = {pad: 0.06, radius: 0.22}
  await png('bskyweb/static/favicon.png', iconSvg('icon', fav), 64)
  await png(
    'bskyweb/static/favicon-32x32.png',
    iconSvg('icon', {...fav, simple: true}),
    32,
  )
  await png(
    'bskyweb/static/favicon-16x16.png',
    iconSvg('icon', {...fav, pad: 0.02, simple: true}),
    16,
  )
  await png(
    'bskyweb/static/apple-touch-icon.png',
    iconSvg('icon', {pad: 0.12}),
    180,
  )
  /*
   * Web app manifest. Served as .json because Go's file server has no
   * MIME type for .webmanifest.
   */
  await png('bskyweb/static/icon-192.png', iconSvg('icon', {pad: 0.12}), 192)
  await png('bskyweb/static/icon-512.png', iconSvg('icon', {pad: 0.12}), 512)
  write(
    'bskyweb/static/manifest.json',
    JSON.stringify(
      {
        name: 'sunaba',
        short_name: 'sunaba',
        description: 'sunaba.network',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#FBF6EC',
        theme_color: '#D9822B',
        icons: [
          {src: '/static/icon-192.png', sizes: '192x192', type: 'image/png'},
          {src: '/static/icon-512.png', sizes: '512x512', type: 'image/png'},
        ],
      },
      null,
      2,
    ) + '\n',
  )
  await png('bskyweb/static/social-card-default.png', cardSvg('light', false), {
    w: 1200,
    h: 630,
  })
  await png(
    'bskyweb/static/social-card-default-gradient.png',
    cardSvg('light', true),
    {w: 1200, h: 630},
  )
  write(
    'bskyweb/static/safari-pinned-tab.svg',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${markInner({accent: '#000', ink: '#000'})}</svg>\n`,
  )

  // The welcome modal's background, in place of Bluesky's sky.
  write(
    'assets/images/welcome-modal-bg.jpg',
    await sharp(Buffer.from(dunesSvg())).jpeg({quality: 88}).toBuffer(),
  )

  // Expo: web favicon, app icons, adaptive icon layers, splash, notification icon.
  await png('assets/favicon.png', iconSvg('icon', fav), 64)
  await png('assets/logo.png', iconSvg('light', {pad: 0.02, bg: false}), 500)
  await png(
    'assets/app-icons/ios_icon_default_next.png',
    iconSvg('icon', {pad: 0.16}),
    1024,
  )
  await png(
    'assets/app-icons/android_icon_default_next.png',
    iconSvg('icon', {pad: 0.16}),
    1024,
  )
  await png(
    'assets/icon-android-foreground.png',
    iconSvg('icon', {pad: 0.4, bg: false}),
    1024,
  )
  await png(
    'assets/icon-android-monochrome.png',
    iconSvg('light', {pad: 0.4, bg: false, mono: '#000'}),
    1024,
  )
  await png(
    'assets/icon-android-notification.png',
    iconSvg('light', {pad: 0.04, bg: false, mono: '#fff', simple: true}),
    96,
  )
  await png(
    'assets/splash/android-splash-logo-white.png',
    iconSvg('splash', {pad: 0.02, bg: false}),
    306,
  )
  for (const [file, scheme] of [
    ['assets/splash/splash.png', 'light'],
    ['assets/splash/splash-dark.png', 'dark'],
  ]) {
    const c = COLORS[scheme]
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1170 2529"><rect width="1170" height="2529" fill="${c.bg}"/><g transform="translate(374 1053) scale(6.6)">${markInner(c)}</g></svg>`
    await png(file, svg, {w: 1170, h: 2529})
  }
}

await main()
