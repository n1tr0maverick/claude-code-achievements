// What a person shows other people: a few lines to paste, and a page that
// holds a picture card and the whole tray. Counts, names and dates only. No
// project, path or prompt is ever in the profile, so none can be here.

import { BY_ID, CATALOG, CATEGORIES, TIERS } from './catalog.mjs'
import { medal, swatch } from './medals.mjs'

const count = n => n.toLocaleString('en-US')
const plural = (n, one, more = `${one}s`) => `${count(n)} ${n === 1 ? one : more}`
const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const dayOf = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

/** The three figures worth showing off: the ones with something in them. */
function figures(totals) {
  const all = [
    [totals.commits, 'commit'],
    [totals.prs, 'pull request'],
    [totals.greens, 'green test run'],
    [totals.days, 'day'],
    [totals.edits, 'edit'],
    [totals.prompts, 'prompt'],
  ]

  return all.filter(([n]) => n > 0).slice(0, 3).map(([n, one]) => [count(n), n === 1 ? one : `${one}s`])
}

export function shareText(held) {
  const wide = Math.max(...Object.values(CATEGORIES).map(name => name.length))
  const rows = Object.entries(CATEGORIES).map(([id, name]) => {
    const all = CATALOG.filter(one => one.category === id)
    const won = all.filter(one => held.unlocked[one.id] !== undefined).length

    return `${name.padEnd(wide)}  ${'◆'.repeat(won)}${'◇'.repeat(all.length - won)}`
  })

  return [
    `Claude Code, level ${held.level.level}: ${held.level.title}`,
    `${held.earned} of ${held.total} achievements`,
    '',
    ...rows,
    '',
    figures(held.totals).map(([n, what]) => `${n} ${what}`).join(', '),
  ].join('\n')
}

const SITE = 'https://n1tr0maverick.github.io/claude-code-achievements'
/** How many levels have a page of their own; past the last, the last one's. */
export const PAGES = 30

/** What a post on X says, short enough for one post with the link beside it. */
export function postText(held) {
  const told = [`${held.earned} of ${held.total} achievements`, ...figures(held.totals).map(([n, what]) => `${n} ${what}`)]

  return `I’m level ${held.level.level} (${held.level.title}) in Claude Code: ${told.join(', ')}. What level are you?`
}

/**
 * Opens X with the post written. Nothing is posted until the person posts it.
 * The page linked knows the level and nothing more; X shows its picture.
 */
export function postLink(held) {
  const page = `${SITE}/level/${Math.min(held.level.level, PAGES)}/`

  return `https://x.com/intent/post?text=${encodeURIComponent(postText(held))}&url=${encodeURIComponent(page)}`
}

// ---- A card for a GitHub profile README. The card is a file the person adds
// to their own profile repository; the badges are the same pictures for
// everyone, served by the project's site. GitHub shows each badge's title on
// hover.

const FONT = "-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif"
export const PROFILE_CARD = 'claude-code-achievements.svg'

/** The person's level and numbers, as a picture. */
export function profileCard(held) {
  const told = [[`${held.earned}/${held.total}`, 'badges'], ...figures(held.totals).slice(0, 2)]
  const columns = told.map(
    ([n, what], i) =>
      `<text x="${430 + i * 130}" y="104" font-size="30" font-weight="600" fill="${INK}">${escape(n)}</text>` +
      `<text x="${430 + i * 130}" y="130" font-size="15" fill="${QUIET}">${escape(what)}</text>`,
  )

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="190" viewBox="0 0 800 190" role="img" aria-label="Claude Code level ${held.level.level}, ${escape(held.level.title)}">` +
    `<rect width="800" height="190" rx="16" fill="${GROUND}"/><g font-family="${FONT}">` +
    `<text x="40" y="56" font-size="16" fill="${QUIET}">Claude Code achievements</text>` +
    `<text x="38" y="128" font-size="64" font-weight="600" letter-spacing="-1.5" fill="${INK}">Level ${held.level.level}</text>` +
    `<text x="40" y="160" font-size="18" fill="${QUIET}">${escape(held.level.title)}</text>` +
    `${columns.join('')}` +
    `<rect x="430" y="152" width="330" height="5" rx="2.5" fill="${RAISED}"/><rect x="430" y="152" width="${(330 * held.level.part).toFixed(1)}" height="5" rx="2.5" fill="${GOLD}"/>` +
    `</g></svg>`
  )
}

/** What goes in the README: the card, then the finest badges, each with its tooltip. */
export function profileSnippet(held, size = 12) {
  const badges = CATALOG.filter(one => held.unlocked[one.id] !== undefined)
    .sort((a, b) => TIERS[b.tier].rank - TIERS[a.tier].rank || held.unlocked[b.id] - held.unlocked[a.id])
    .slice(0, size)
    .map(one => {
      const tip = `${one.name} · ${TIERS[one.tier].label} · ${one.how} · Earned ${dayOf(held.unlocked[one.id])}`

      return `<a href="${SITE}/"><img src="${SITE}/badge/${one.id}.svg" width="40" height="40" alt="${escape(one.name)}" title="${escape(tip)}"></a>`
    })
  const alt = `Claude Code level ${held.level.level}, ${held.level.title}: ${held.earned} of ${held.total} achievements`

  return `<a href="${SITE}/"><img src="${PROFILE_CARD}" width="600" alt="${escape(alt)}"></a>\n\n${badges.join(' ')}\n`
}

const START = '<!-- claude-code-achievements -->'
const END = '<!-- /claude-code-achievements -->'

/**
 * The README with the card's block in it: in place of the block it had, or of a
 * card added by hand from an earlier snippet, or else added at the end.
 * Everything else in the README is left as it was.
 */
export function withProfileBlock(readme, snippet) {
  const block = `${START}\n${snippet.trim()}\n${END}`
  const from = readme.indexOf(START)
  const to = readme.indexOf(END)
  if (from >= 0 && to > from) return readme.slice(0, from) + block + readme.slice(to + END.length)

  const lines = readme.split('\n')
  const first = lines.findIndex(line => line.includes(PROFILE_CARD))
  const last = lines.findLastIndex(line => line.includes('claude-code-achievements/badge/'))
  if (first >= 0) return [...lines.slice(0, first), block, ...lines.slice(Math.max(first, last) + 1)].join('\n')

  return readme.trim() === '' ? `${block}\n` : `${readme.trimEnd()}\n\n${block}\n`
}

/** The finest eight: best metal first, then one of each engraving, then newest. */
function showcase(held) {
  const won = CATALOG.filter(one => held.unlocked[one.id] !== undefined).sort(
    (a, b) => TIERS[b.tier].rank - TIERS[a.tier].rank || held.unlocked[b.id] - held.unlocked[a.id],
  )
  const seen = new Set()
  const varied = won.filter(one => !seen.has(one.metric) && seen.add(one.metric))

  return [...varied, ...won.filter(one => !varied.includes(one))].slice(0, 8)
}

const GROUND = '#1c1b19'
const RAISED = '#2a2926'
const GOLD = '#e0a526'
const INK = '#f2f0ea'
const QUIET = '#9c9a93'
// Named fonts, since a picture made from SVG knows no system-ui.
const FACE = "'SF Pro Display', 'Helvetica Neue', 'Segoe UI', Helvetica, Arial, sans-serif"
const PLAIN = FACE

/** The picture card, 1200 by 630. */
export function shareCard(held) {
  const wells = showcase(held).map((one, i) => {
    const x = 560 + (i % 4) * 152
    const y = 134 + Math.floor(i / 4) * 214
    const words = one.name.split(' ')
    const lines = one.name.length <= 15 ? [one.name] : [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')]

    return (
      medal(one.id, { isEarned: true, size: 104 }).replace('<svg ', `<svg x="${x + 10}" y="${y + 8}" `) +
      lines.map((line, n) => `<text x="${x + 62}" y="${y + 146 + n * 19}" text-anchor="middle" font-size="16" fill="${INK}" font-family="${PLAIN}">${escape(line)}</text>`).join('')
    )
  })
  const stats = figures(held.totals).map(
    ([n, what], i) =>
      `<text x="${72 + i * 146}" y="486" font-size="32" font-weight="600" fill="${INK}" font-family="${FACE}">${n}</text>` +
      `<text x="${72 + i * 146}" y="512" font-size="17" fill="${QUIET}" font-family="${PLAIN}">${what}</text>`,
  )

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" id="card" viewBox="0 0 1200 630" role="img" aria-label="Level ${held.level.level}, ${escape(held.level.title)}. ${held.earned} of ${held.total} achievements.">` +
    `<rect width="1200" height="630" fill="${GROUND}"/>` +
    `<text x="72" y="112" font-size="24" font-weight="600" fill="${QUIET}" font-family="${FACE}">Claude Code</text>` +
    `<text x="64" y="288" font-size="190" font-weight="600" letter-spacing="-6" fill="${INK}" font-family="${FACE}">${held.level.level}</text>` +
    `<text x="72" y="346" font-size="42" font-weight="600" fill="${INK}" font-family="${FACE}">${escape(held.level.title)}</text>` +
    `<text x="72" y="384" font-size="21" fill="${QUIET}" font-family="${PLAIN}">${held.earned} of ${held.total} achievements</text>` +
    `<rect x="72" y="412" width="400" height="5" rx="2.5" fill="${RAISED}"/><rect x="72" y="412" width="${((400 * held.earned) / held.total).toFixed(1)}" height="5" rx="2.5" fill="${GOLD}"/>` +
    `${stats.join('')}` +
    (held.since > 0 ? `<text x="72" y="566" font-size="17" fill="${QUIET}" font-family="${PLAIN}">Since ${dayOf(held.since)}</text>` : '') +
    `${wells.join('')}</svg>`
  )
}

function well(held, one) {
  const at = held.unlocked[one.id]
  const isEarned = at !== undefined
  const { value, goal, part } = held.progress[one.id]
  const isHidden = one.isSecret && !isEarned
  const foot = isEarned
    ? `<time>${dayOf(at)}</time>`
    : isHidden || goal === 1
      ? ''
      : `<meter min="0" max="1" value="${part.toFixed(3)}" aria-label="Progress"></meter><span>${count(value)} of ${count(goal)}</span>`

  return (
    `<li class="${isEarned ? 'won' : 'open'}"><div class="well">${medal(one.id, { isEarned, size: 72 })}</div>` +
    `<h3>${isHidden ? 'Secret' : escape(one.name)}</h3><p>${escape(isHidden ? one.hint : one.how)}</p><footer>${foot}</footer></li>`
  )
}

/** The whole page, in one file with nothing to fetch. */
export function sharePage(held) {
  const trays = Object.entries(CATEGORIES).map(([id, name]) => {
    const all = CATALOG.filter(one => one.category === id)
    const won = all.filter(one => held.unlocked[one.id] !== undefined).length

    return `<section><header><h2>${name}</h2><span>${won} of ${all.length}</span></header><ul>${all.map(one => well(held, one)).join('')}</ul></section>`
  })

  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Claude Code achievements</title>
<style>
  :root { color-scheme: dark; --ground: ${GROUND}; --raised: ${RAISED}; --gold: ${GOLD}; --ink: ${INK}; --quiet: ${QUIET} }
  * { box-sizing: border-box }
  body { margin: 0; background: var(--ground); color: var(--ink); font: 16px/1.45 ${PLAIN} }
  main { max-width: 1160px; margin: 0 auto; padding: 40px 24px 72px }
  #card { display: block; width: 100%; height: auto; border-radius: 12px; border: 1px solid #ffffff14 }
  .legend { display: flex; flex-wrap: wrap; gap: 8px 22px; margin: 0 0 8px; color: var(--quiet); font-size: 14px }
  .legend span { display: inline-flex; align-items: center; gap: 8px }
  .acts { display: flex; flex-wrap: wrap; gap: 12px; margin: 20px 0 56px }
  button, .acts a { font: inherit; text-decoration: none; padding: 8px 16px; border-radius: 8px; border: 1px solid #ffffff2e; background: none; color: var(--ink); cursor: pointer }
  .acts .main { background: var(--ink); color: var(--ground); border-color: var(--ink) }
  button:hover, .acts a:hover { filter: brightness(1.12) }
  button:focus-visible, .acts a:focus-visible { outline: 3px solid var(--ink); outline-offset: 2px }
  section { margin-top: 48px }
  section > header { display: flex; align-items: baseline; justify-content: space-between; border-bottom: 1px solid #ffffff1a; padding-bottom: 8px }
  h2 { font: 600 20px ${FACE}; margin: 0; color: var(--ink) }
  header span, time, footer { color: var(--quiet); font-size: 14px; font-variant-numeric: tabular-nums }
  ul { list-style: none; margin: 24px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(158px, 1fr)); gap: 28px 18px }
  li { text-align: center }
  .well { width: 72px; height: 72px; margin: 0 auto 10px }
  .well svg { display: block }
  h3 { font-size: 16px; font-weight: 600; margin: 0 }
  p { margin: 2px 0 4px; font-size: 14px; color: #c9d6cf; text-wrap: balance }
  .open h3, .open p { color: var(--quiet) }
  footer { display: grid; gap: 3px; justify-items: center }
  meter { width: 80px; height: 5px; accent-color: var(--gold) }
  @media (max-width: 520px) { main { padding: 20px 14px 48px } ul { grid-template-columns: repeat(2, 1fr) } }
</style>
<main>
  ${shareCard(held)}
  <div class="acts"><a class="main" href="${escape(postLink(held))}" target="_blank" rel="noopener">Share on X</a><button id="save">Save as picture</button><button id="copy">Copy as text</button></div>
  <p class="legend">${Object.entries(TIERS).map(([tier, { label }]) => `<span>${swatch(tier, 14)}${label}</span>`).join('')}<span>${swatch('slot', 14)}Not yet</span></p>
  ${trays.join('\n  ')}
</main>
<script>
  const text = ${JSON.stringify(shareText(held)).replace(/</g, '\\u003c')}
  const say = (button, words) => {
    const was = button.textContent
    button.textContent = words
    setTimeout(() => { button.textContent = was }, 1600)
  }
  const drawn = async () => {
    const source = new XMLSerializer().serializeToString(document.getElementById('card'))
      .replace('<svg ', '<svg width="2400" height="1260" ')
    const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }))
    const picture = new Image()
    picture.src = url
    await picture.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: 2400, height: 1260 })
    canvas.getContext('2d').drawImage(picture, 0, 0, 2400, 1260)
    URL.revokeObjectURL(url)
    return new Promise((done, fail) => canvas.toBlob(blob => (blob ? done(blob) : fail()), 'image/png'))
  }
  document.getElementById('save').onclick = async event => {
    const button = event.currentTarget
    try {
      const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await drawn()), download: 'claude-code-achievements.png' })
      link.click()
      say(button, 'Saved')
    } catch {
      say(button, 'Could not save')
    }
  }
  document.getElementById('copy').onclick = async event => {
    const button = event.currentTarget
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const area = Object.assign(document.createElement('textarea'), { value: text })
      document.body.append(area)
      area.select()
      document.execCommand('copy')
      area.remove()
    }
    say(button, 'Copied')
  }
</script>
</html>
`
}
