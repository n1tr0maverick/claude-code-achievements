// A badge as SVG: a flat tile and a picture. Common ones are a quiet tint and
// rare ones solid, so the eye goes to what was hard to get.

import { BY_ID } from './catalog.mjs'

// Pictures on a 24 by 24 grid, stroked, and filled with a little of the same.
const ICONS = {
  prompt: 'M5 7l5 5-5 5M12.5 17H19',
  pencil: 'M4.5 19.5l1-4.5L16 4.5l3.5 3.5L9 18.5zM13.5 7l3.5 3.5',
  check: 'M4.5 12.5l5 5L19.5 7',
  commit: 'M12 8.2a3.8 3.8 0 100 7.6 3.8 3.8 0 000-7.6zM2.5 12h5.7M15.8 12h5.7',
  ruler: 'M3.5 15.5l12-12 5 5-12 12zM7 12l2 2M10 9l2.5 2.5M13 6l2 2',
  agent: 'M7 8.5h10a2 2 0 012 2V17a2 2 0 01-2 2H7a2 2 0 01-2-2v-6.5a2 2 0 012-2zM12 8.5V5M9.5 13v1.5M14.5 13v1.5M2.5 12.5v3M21.5 12.5v3',
  scroll: 'M7 4h10a2 2 0 012 2v14H9a2 2 0 01-2-2zM7 4a2 2 0 00-2 2v2h2M10.5 9h5M10.5 12.5h5M10.5 16h3',
  image: 'M4 5.5h16v13H4zM4.5 16.5l4.5-5 3.5 4 2.5-2.5 4.5 4M15.5 9.2v.1',
  flame: 'M12 3c.8 3.5 5.5 5.5 5.5 11a5.5 5.5 0 01-11 0c0-2.5 1.3-3.8 2.2-5 .4 1.5 1 2.2 1.8 2.5C10.3 8.5 10.5 5.5 12 3z',
  branch: 'M7 8.5v7M7 4a2.2 2.2 0 100 4.5A2.2 2.2 0 007 4zM7 15.5A2.2 2.2 0 107 20a2.2 2.2 0 000-4.5zM17 4a2.2 2.2 0 100 4.5A2.2 2.2 0 0017 4zM17 8.5c0 4.5-10 2.5-10 7',
  rocket: 'M12 3c3.5 2.5 4.5 6 4.5 8.5L15 16H9l-1.5-4.5C7.5 9 8.5 5.5 12 3zM12 8.5v.1M7.7 12L5 15v3l4-2M16.3 12L19 15v3l-4-2M12 18.5V21',
  bolt: 'M13.5 3L5.5 13.5H11L10 21l8.5-11H13z',
  heart: 'M3 12h4l2-4.5 3.5 9 2.5-6 1.2 1.5H21',
  love: 'M12 20C7 16.5 3.5 13 3.5 9.2A4.4 4.4 0 0112 7.500a4.4 4.400 0 018.500 1.700C20.500 13 17 16.500 12 20z',
  lens: 'M10.5 4.5a6 6 0 100 12 6 6 0 000-12zM15 15l5 5',
  baton: 'M5 19L17.5 6.5M18.5 5.5a1 1 0 10.1.1M5 8c2-3 5-3.5 7-3M19 13c.5 3-1 5.5-4 7',
  hive: 'M12 3l4 2.3v4.6L12 12.2 8 9.9V5.3zM8 9.9v4.6l-4 2.3M16 9.9v4.6l4 2.3M12 12.2v4.6M8 14.5l4 2.3 4-2.3M12 16.8V21',
  spark: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z',
  plug: 'M9 3v5M15 3v5M6.5 8h11v3.5a5.5 5.5 0 01-11 0zM12 17v4',
  book: 'M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13',
  window: 'M3.5 5h17v14h-17zM3.5 9h17M6 7v.1M8.5 7v.1M12 12l6 2.5-2.5 1-1 2.5z',
  layers: 'M12 4l8.5 4.5L12 13 3.5 8.5zM3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5',
  fork: 'M12 21v-6M12 15c0-4-6-4-6-10M12 15c0-4 6-4 6-10M3.5 7.5L6 5l2.5 2.5M15.5 7.5L18 5l2.5 2.5',
  clock: 'M12 3.5a8.5 8.5 0 100 17 8.5 8.5 0 000-17zM12 7.5V12l3.5 2.5',
  globe: 'M12 3.5a8.5 8.5 0 100 17 8.5 8.5 0 000-17zM3.5 12h17M12 3.5c-5 5-5 12 0 17M12 3.5c5 5 5 12 0 17',
  map: 'M3.5 6.5L9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20zM9 4v13.5M15 6.5V20',
  calendar: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4M8 14.5l2.5 2.5 5-4',
  chain: 'M10 13.5a4 4 0 006 .4l2.5-2.5a4 4 0 00-5.7-5.7L11.5 7M14 10.5a4 4 0 00-6-.4l-2.5 2.5a4 4 0 005.7 5.7l1.3-1.3',
  ship: 'M3.5 15h17l-2.5 5H6zM12 15V3.5M12 4.5c4 1.5 6 4.5 6.5 8H12M12 7c-3 1-4.5 3-5 5.5h5',
  target: 'M12 3.5a8.5 8.5 0 100 17 8.5 8.5 0 000-17zM12 8a4 4 0 100 8 4 4 0 000-8zM12 11.9v.2',
  crown: 'M4 18.5h16M4.5 15.5L3.5 7l5 3.5L12 5l3.5 5.5 5-3.5-1 8.5z',
  moon: 'M19.5 14.5A8 8 0 119.5 4.5a6.5 6.5 0 0010 10z',
  sun: 'M4 17.5h16M7 17.5a5 5 0 0110 0M12 5v3M4.5 9.5l2 2M19.5 9.5l-2 2M8 20.5h8',
  siren: 'M6.5 18v-5a5.5 5.5 0 0111 0v5M4.5 18h15v2.5h-15zM12 3v2M4 6.5l1.5 1.5M20 6.5L18.5 8M12 11v3.5',
  hammer: 'M4 20l8.5-8.5M10.5 6.5L14 3l7 7-3.5 3.5zM12.2 8.2l-2.7 2.7 3.6 3.6 2.7-2.7',
  rewind: 'M4.5 12a7.5 7.5 0 107.5-7.5H6M9 1.5l-3 3 3 3M12 8.5V12l2.5 2',
  dot: 'M4 5.5h16v11H11L7 20v-3.5H4zM12 10.9v.2',
  wall: 'M3.5 5h17v14h-17zM3.5 9.7h17M3.5 14.3h17M9 5v4.7M15 5v4.7M12 9.7v4.6M6.5 9.7v4.6M17.5 9.7v4.6M9 14.3V19M15 14.3V19',
  repeat: 'M4.5 11V9.5a3 3 0 013-3h11M15.5 3.5l3 3-3 3M19.5 13v1.5a3 3 0 01-3 3h-11M8.5 20.5l-3-3 3-3',
  hand: 'M8 12V6a1.5 1.5 0 013 0v4.5V4.5a1.5 1.5 0 013 0v6V6a1.5 1.5 0 013 0v8a6.5 6.5 0 01-6.5 6.5c-3 0-4.5-2-6.5-6l-.8-1.7c-.6-1.4 1.3-2.4 2.2-1.2z',
  tent: 'M12 5L3 19.5h18zM12 5l1-1.5M12 5l-1-1.5M12 12l-3.5 7.5M12 12l3.5 7.5',
  door: 'M6 20.5V4l10-1v18zM3.5 20.5h17M13 12v.1M16 5h2.5v15.5',
  firework: 'M12 12v9M12 8.5V4M9 10L5.5 6.5M15 10l3.5-3.5M8.5 12.5H4M15.5 12.5H20M9.5 15L7 17.5M14.5 15l2.5 2.5',
  pie: 'M5 8.5c1-2 2.5-2.5 4-2.5h10.5M9 6v12.5M15 6v10c0 2 1.5 3 3.5 2',
  monolith: 'M8.5 3.5h7v17h-7zM4 20.5h16',
  merge: 'M6.5 3.5a2 2 0 100 4 2 2 0 000-4zM6.5 7.5v13M6.5 11c0 4 4.5 5.5 9 5.5M17.5 14.5a2 2 0 100 4 2 2 0 000-4z',
  tag: 'M3.5 12.5v-8a1 1 0 011-1h8l8 8-9 9zM8 8v.1',
  flask: 'M9.5 3.5h5M10.5 3.5v6L5 19a1.5 1.5 0 001.3 2h11.4A1.5 1.5 0 0019 19l-5.5-9.5v-6M7.5 15h9',
  shield: 'M12 3.5l7.5 3V12c0 4.5-3.2 7.8-7.5 9-4.3-1.2-7.5-4.5-7.5-9V6.5zM8.5 12l2.5 2.5 4.5-5',
  trash: 'M4.5 6.5h15M9.5 6.5V4h5v2.5M6.5 6.5l1 14h9l1-14M10 10.5V17M14 10.5V17',
  eye: 'M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9a3 3 0 100 6 3 3 0 000-6z',
  crane: 'M6.5 20.5V3.5M6.5 5h13L6.5 11M17.5 5v4.5M16 9.5h3v2.5h-3zM3 20.5h7',
  database: 'M5 6c0-1.4 3.1-2.5 7-2.5S19 4.6 19 6s-3.1 2.5-7 2.5S5 7.4 5 6zM5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5',
  box: 'M12 3.5l8 4v9l-8 4-8-4v-9zM4 7.5l8 4 8-4M12 11.5v9',
  wave: 'M12 10.5a1.5 1.5 0 100 3 1.5 1.5 0 000-3zM7.8 7.8a6 6 0 000 8.4M16.2 7.8a6 6 0 010 8.4M4.9 4.9a10 10 0 000 14.2M19.1 4.9a10 10 0 010 14.2',
  wrench: 'M14.5 4a4.5 4.5 0 00-4.2 6.1L4 16.4a2 2 0 002.8 2.8l6.3-6.3A4.5 4.5 0 0019.8 8l-2.6 2.6-2.8-.8-.8-2.8 2.6-2.6A4.5 4.5 0 0014.5 4z',
  hook: 'M15.5 2.5a1.5 1.5 0 100 3 1.5 1.5 0 000-3zM15.5 5.5v8a5 5 0 01-10 0V11L3 13.5',
  puzzle: 'M5 8.5h3.5a2 2 0 114 0H16V12a2 2 0 110 4v3.5H5V16a2 2 0 100-4z',
  infinity: 'M12 12c-2-2.5-3.5-4-5.5-4a4 4 0 000 8c2 0 3.5-1.5 5.5-4s3.5-4 5.5-4a4 4 0 010 8c-2 0-3.5-1.5-5.5-4z',
  broom: 'M15.5 3L11.5 12M8 12h7l2.5 8.5H5.5zM9.5 16v4.5M13 16v4.5',
  stopwatch: 'M12 7.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM12 14v-3.5M10 3.5h4M12 3.5v4M17.5 7.5L19 6',
  pumpkin: 'M12 7c4.5 0 8 2.5 8 6.5S16.5 20 12 20s-8-2.5-8-6.5S7.5 7 12 7zM12 7c-2 2-2 11 0 13M12 7c2 2 2 11 0 13M12 7c0-2 1-3.5 2.5-4',
  frog: 'M7 8.5a2 2 0 114 0M13 8.5a2 2 0 114 0M4.5 14c0-3 3.5-5.5 7.5-5.5s7.5 2.5 7.5 5.5-3.5 5.5-7.5 5.5-7.5-2.5-7.5-5.5zM9 15c1.8 1.3 4.2 1.3 6 0',
  lock: 'M9 9.5a3 3 0 116 0c0 2-3 2.2-3 4.5M12 17.4v.2',
}

const INKS = {
  bronze: { tile: '#c27d52', tint: 0.2, ink: '#c27d52' },
  silver: { tile: '#8496a9', tint: 0.22, ink: '#8496a9' },
  gold: { tile: '#e0a526', tint: 1, ink: '#3d2a00' },
  prism: { tile: 'url(#prism)', tint: 1, ink: '#ffffff' },
  obsidian: { tile: '#141418', tint: 1, ink: '#f0c35a' },
}
const PRISM =
  '<defs><linearGradient id="prism" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4fc3b8"/>' +
  '<stop offset=".5" stop-color="#6f7df0"/><stop offset="1" stop-color="#c76bd6"/></linearGradient></defs>'
// Black glass with a gold edge, for the numbers almost nobody reaches.
const OBSIDIAN =
  '<defs><linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe7a6"/>' +
  '<stop offset=".5" stop-color="#c9952e"/><stop offset="1" stop-color="#7a5514"/></linearGradient></defs>'
// A grey that shows on a light window and a dark one.
const QUIET = '#8b8f96'

// Pictures made of open lines: filled, they would show wedges between the ends.
const LINES = new Set(['baton', 'check', 'crane', 'fork', 'heart', 'hive', 'hook', 'pie', 'prompt', 'repeat', 'rewind', 'wave'])

const open = size => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">`
const tile = (fill, opacity) => `<rect x="2" y="2" width="60" height="60" rx="16" fill="${fill}" fill-opacity="${opacity}"/>`
const picture = (icon, ink) =>
  `<path d="${ICONS[icon]}" transform="translate(12.8 12.8) scale(1.6)" fill="${LINES.has(icon) ? 'none' : ink}" fill-opacity=".2" ` +
  `stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`

export function medal(id, { isEarned, size = 64 }) {
  const one = BY_ID[id]
  if (!isEarned) {
    // An empty slot: an outline, and the picture faint inside it.
    const slot = `<rect x="3" y="3" width="58" height="58" rx="15" fill="none" stroke="${QUIET}" stroke-opacity=".45" stroke-width="2"/>`

    return `${open(size)}${slot}<g opacity=".35">${picture(one.isSecret ? 'lock' : one.icon, QUIET)}</g></svg>`
  }
  const { tile: fill, tint, ink } = INKS[one.tier]

  if (one.tier === 'obsidian') {
    const edge = '<rect x="3.5" y="3.5" width="57" height="57" rx="15" fill="none" stroke="url(#rim)" stroke-width="3"/>'

    return `${open(size)}${OBSIDIAN}${tile(fill, tint)}${edge}${picture(one.icon, ink)}</svg>`
  }

  return `${open(size)}${one.tier === 'prism' ? PRISM : ''}${tile(fill, tint)}${picture(one.icon, ink)}</svg>`
}

/** A blank tile in a tier's colours, for a legend. `slot` is an empty one. */
export function swatch(tier, size = 14) {
  if (tier === 'slot') {
    return `${open(size)}<rect x="3" y="3" width="58" height="58" rx="15" fill="none" stroke="${QUIET}" stroke-opacity=".6" stroke-width="5"/></svg>`
  }
  const { tile: fill, tint } = INKS[tier]
  const edge = tier === 'obsidian' ? '<rect x="4" y="4" width="56" height="56" rx="15" fill="none" stroke="url(#rim)" stroke-width="6"/>' : ''
  const defs = tier === 'prism' ? PRISM : tier === 'obsidian' ? OBSIDIAN : ''

  return `${open(size)}${defs}${tile(fill, tier === 'bronze' || tier === 'silver' ? 0.55 : tint)}${edge}</svg>`
}

/** A thin ring filled by `part`, for the footer. */
export function ring(part, size = 14) {
  const round = 2 * Math.PI * 26
  const circle = more => `<circle cx="32" cy="32" r="26" fill="none" stroke="${QUIET}" stroke-width="9"${more}/>`

  return (
    `${open(size)}${circle(' stroke-opacity=".3"')}` +
    `${circle(` stroke-linecap="round" stroke-dasharray="${(round * part).toFixed(1)} ${round.toFixed(1)}" transform="rotate(-90 32 32)"`)}</svg>`
  )
}
