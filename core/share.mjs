// What a person shows other people: a few lines to paste, and a page that
// holds a picture card and the whole tray. Counts, names and dates only. No
// project, path or prompt is ever in the profile, so none can be here.

import { BY_ID, CATALOG, CATEGORIES, TIERS } from './catalog.mjs'
import { medal } from './medals.mjs'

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

const HOME = 'https://github.com/n1tr0maverick/claude-code-achievements'

/** What a post on X says, short enough for one post with the link beside it. */
export function postText(held) {
  const told = [`${held.earned} of ${held.total} achievements`, ...figures(held.totals).map(([n, what]) => `${n} ${what}`)]

  return `I’m level ${held.level.level} (${held.level.title}) in Claude Code: ${told.join(', ')}. What level are you?`
}

/** Opens X with the post written. Nothing is posted until the person posts it. */
export function postLink(held) {
  return `https://x.com/intent/post?text=${encodeURIComponent(postText(held))}&url=${encodeURIComponent(HOME)}`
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

/** The picture card, 1200 by 630. Sized, it is a file of its own at twice that. */
export function shareCard(held, isSized = false) {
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
    `<svg xmlns="http://www.w3.org/2000/svg" id="card"${isSized ? ' width="2400" height="1260"' : ''} viewBox="0 0 1200 630" role="img" aria-label="Level ${held.level.level}, ${escape(held.level.title)}. ${held.earned} of ${held.total} achievements.">` +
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
  .acts { display: flex; flex-wrap: wrap; gap: 12px; margin: 20px 0 56px }
  button { font: inherit; padding: 8px 16px; border-radius: 8px; border: 1px solid #ffffff2e; background: none; color: var(--ink); cursor: pointer }
  button.main { background: var(--ink); color: var(--ground); border-color: var(--ink) }
  .acts span { align-self: center; color: var(--quiet); font-size: 14px }
  button:hover { filter: brightness(1.12) }
  button:focus-visible { outline: 3px solid var(--ink); outline-offset: 2px }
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
  <div class="acts"><button class="main" id="post">Share on X</button><button id="save">Save as picture</button><button id="copy">Copy as text</button><span id="told" role="status"></span></div>
  ${trays.join('\n  ')}
</main>
<script>
  const text = ${JSON.stringify(shareText(held)).replace(/</g, '\\u003c')}
  const post = ${JSON.stringify(postLink(held)).replace(/</g, '\\u003c')}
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
  // X takes words in a link but no picture, so the picture goes by the clipboard.
  // It is copied first: once X is in front, this page may no longer write to it.
  document.getElementById('post').onclick = async () => {
    const told = document.getElementById('told')
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': drawn() })])
      told.textContent = 'Your card is copied. Paste it into the post.'
    } catch {
      told.textContent = 'To add your card, save it as a picture first.'
    }
    window.open(post, '_blank', 'noopener,width=620,height=680')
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
