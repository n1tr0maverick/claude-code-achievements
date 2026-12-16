// The site's front page, in one file: no script, font or picture comes from
// anywhere else, and nothing on it counts who visits.

import { BY_ID, CATALOG, TIERS } from '../core/catalog.mjs'
import { medal, ring, swatch } from '../core/medals.mjs'

const INSTALL = '/plugin install achievements --marketplace n1tr0maverick/claude-code-achievements'
const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

// One of each metal for the visitor to win.
const WINS = ['first-green', 'commits-50', 'green-750', 'commits-2500'].map(id => ({
  name: BY_ID[id].name,
  how: BY_ID[id].how,
  tier: BY_ID[id].tier,
  color: BY_ID[id].tier === 'prism' ? '#a9b4ff' : TIERS[BY_ID[id].tier].color,
  badge: medal(id, { isEarned: true, size: 20 }),
}))

// What the colours mean, easiest to rarest.
const legend = Object.entries(TIERS)
  .map(([tier, { label }]) => `<span>${swatch(tier, 14)}${label}</span>`)
  .concat(`<span>${swatch('slot', 14)}Secret</span>`)
  .join('')

const wall = CATALOG.map(one => {
  const name = one.isSecret ? 'Secret' : one.name
  const how = one.isSecret ? one.hint : `${TIERS[one.tier].label} · ${one.how}`

  return `<button type="button" data-how="${escape(how)}" aria-label="${escape(`${name}: ${how}`)}" data-name="${escape(name)}">${medal(one.id, { isEarned: !one.isSecret, size: 44 })}</button>`
}).join('')

export function home({ site, repo, face }) {
  const title = 'What level are you?'
  const about = 'Achievements for Claude Code. Everything stays on your device.'

  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Claude Code achievements</title>
<meta name="description" content="${about}">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${about}">
<meta property="og:url" content="${site}/">
<meta property="og:image" content="${site}/card/home.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="icon.png">
<style>
  :root { color-scheme: dark; --ground: #141312; --raised: #1d1c19; --ink: #f2f0ea; --quiet: #97948b }
  * { box-sizing: border-box }
  body { margin: 0; background: var(--ground); color: var(--ink); font: 17px/1.5 ${face} }
  main { max-width: 920px; margin: 0 auto; padding: clamp(64px, 14vh, 150px) 24px 56px; display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(56px, 9vh, 96px) }
  h1 { font-size: clamp(44px, 9.4vw, 92px); line-height: 1; letter-spacing: -.035em; font-weight: 600; margin: 0 0 20px; text-wrap: balance }
  p { margin: 0; color: var(--quiet) }
  header p { font-size: 20px }
  a { color: inherit; text-underline-offset: 3px }
  a:hover, summary:hover { color: var(--ink) }
  code { font: 14px/1.5 ui-monospace, 'SF Mono', Menlo, Consolas, monospace }
  button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer }
  :focus-visible { outline: 2px solid var(--ink); outline-offset: 4px; border-radius: 4px }

  .command { display: flex; align-items: center; gap: 20px; margin-top: 40px }
  .command code { min-width: 0; overflow-x: auto; white-space: nowrap; scrollbar-width: none }
  .command button { flex: none; padding: 8px 16px; border-radius: 8px; background: var(--ink); color: var(--ground); font-size: 15px; font-weight: 600 }

  .prompt { display: flex; justify-content: space-between; align-items: center; gap: 16px; background: var(--raised); border-radius: 14px; padding: 18px 20px; font-size: 15px }
  #label { display: inline-flex; align-items: center; gap: 8px; color: var(--quiet); white-space: nowrap }
  #label svg { display: block }

  .shots { display: grid; gap: 48px }
  figure { margin: 0 }
  /* One frame for both, in the screenshots' own dark, so neither floats. */
  .frame { background: #1d1c1a; border-radius: 14px; overflow: hidden }
  .frame img { display: block; width: 100%; height: auto }
  /* The desktop strip at its real size, centred, as tall as it needs. */
  .strip { display: grid; place-items: center; padding: clamp(28px, 5vw, 48px) 20px; background: #191919 }
  .strip img { width: min(100%, 509px) }
  figcaption { margin-top: 14px; font-size: 15px; color: var(--quiet) }

  .wall { display: grid; grid-template-columns: repeat(15, 1fr); gap: clamp(8px, 1.6vw, 16px) }
  .wall button, .wall svg { display: block; width: 100%; height: auto }
  .wall button { border-radius: 24%; aspect-ratio: 1 }
  .legend { display: flex; flex-wrap: wrap; gap: 8px 22px; margin-bottom: 24px; font-size: 14px }
  .legend span { display: inline-flex; align-items: center; gap: 8px }
  .legend svg { display: block; flex: none }
  .wall { position: relative }
  #tip { position: absolute; z-index: 1; width: max-content; max-width: 260px; padding: 9px 12px; border-radius: 10px; background: #2a2926; box-shadow: 0 8px 24px #0008; font-size: 14px; line-height: 1.4; pointer-events: none }
  #tip b { display: block; color: var(--ink); font-weight: 600 }
  #tip span { color: var(--quiet) }

  .end { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px 32px; font-size: 15px; color: var(--quiet) }
  .end nav { display: flex; gap: 24px }
  summary { cursor: pointer; text-decoration: underline; text-underline-offset: 3px; list-style: none }
  summary::-webkit-details-marker { display: none }
  details { margin-top: 16px; font-size: 15px; color: var(--quiet) }
  .sounds { display: flex; justify-content: center; gap: 4px; margin-top: 10px }
  .sounds button { background: none; border: 0; border-radius: 8px; padding: 5px 10px; font: inherit; font-size: 13px; color: var(--quiet); cursor: pointer }
  .sounds button:hover { color: var(--ink) }
  .sounds button[aria-pressed="true"] { color: var(--ink); background: var(--raised) }
  details p { margin-top: 8px }
  @media (max-width: 760px) {
    .wall { grid-template-columns: repeat(9, 1fr) }
    .command { flex-direction: column; align-items: flex-start; gap: 16px }
    .command code { width: 100% }
  }
  @media (max-width: 460px) { .wall { grid-template-columns: repeat(6, 1fr); gap: 12px } }
</style>
<main>
  <header>
    <h1>${title}</h1>
    <p>Achievements for Claude Code.</p>
    <div class="command"><code tabindex="0">${INSTALL}</code><button type="button" id="copy">Copy</button></div>
    <details><summary>Desktop app</summary><p>+ → Plugins → Add marketplace → <code>n1tr0maverick/claude-code-achievements</code></p></details>
  </header>

  <div>
  <div class="prompt"><button type="button" id="try">Pass a milestone</button><span id="label" role="status"></span></div>
  <div class="sounds" role="group" aria-label="Sound">${['Bells', 'Marimba', 'Arcade', 'Minimal'].map((name, i) => `<button type="button" data-style="${name.toLowerCase()}" aria-pressed="${i === 0}">${name}</button>`).join('')}</div>
  </div>

  <div class="shots">
    <figure><div class="frame"><img src="terminal.png" width="1600" height="1010" alt="Claude Code in a terminal, with the trophy case open beside the chat and a win shown under the prompt"></div><figcaption>In the terminal</figcaption></figure>
    <figure><div class="frame strip"><img src="desktop.png" width="509" height="36" alt="The prompt footer of the Claude desktop app, with the label Achievements: Level 11"></div><figcaption>On the desktop</figcaption></figure>
  </div>

  <section aria-label="Badges">
    <p class="legend">${legend}</p>
    <div class="wall" id="wall">${wall}<div id="tip" role="tooltip" hidden><b></b><span></span></div></div>
  </section>

  <footer class="end"><span>Never calls home. Everything stays on your device.</span><nav><a href="${repo}">GitHub</a><span>Not made by Anthropic</span></nav></footer>
</main>
<script>
  const wins = ${JSON.stringify(WINS).replace(/</g, '\\u003c')}
  const rest = ${JSON.stringify(`${ring(0.62, 14)}Level 11`).replace(/</g, '\\u003c')}
  const label = document.getElementById('label')
  label.innerHTML = rest
  let turn = 0
  let back
  let sound
  let style = 'bells'
  for (const choice of document.querySelectorAll('.sounds button')) {
    choice.onclick = () => {
      style = choice.dataset.style
      for (const one of document.querySelectorAll('.sounds button')) one.setAttribute('aria-pressed', String(one === choice))
      document.getElementById('try').click()
    }
  }
  document.getElementById('try').onclick = () => {
    const win = wins[turn++ % wins.length]
    label.innerHTML = win.badge
    label.append(win.name)
    label.style.color = win.color
    sound?.pause()
    sound = new Audio('sound/' + style + '/' + win.tier + '.wav')
    sound.volume = 0.5
    sound.play().catch(() => {})
    clearTimeout(back)
    back = setTimeout(() => { label.innerHTML = rest; label.style.color = '' }, 6000)
  }

  // The badge's name and how to earn it, just above it.
  const wall = document.getElementById('wall')
  const tip = document.getElementById('tip')
  const show = badge => {
    tip.firstElementChild.textContent = badge.dataset.name
    tip.lastElementChild.textContent = badge.dataset.how
    tip.hidden = false
    const room = wall.getBoundingClientRect()
    const at = badge.getBoundingClientRect()
    const left = at.left - room.left + at.width / 2 - tip.offsetWidth / 2
    tip.style.left = Math.max(0, Math.min(left, room.width - tip.offsetWidth)) + 'px'
    const above = at.top - room.top - tip.offsetHeight - 8
    // Below only where above would leave the window.
    tip.style.top = (at.top - tip.offsetHeight - 8 < 0 ? at.bottom - room.top + 8 : above) + 'px'
  }
  const hide = () => { tip.hidden = true }
  for (const kind of ['pointerover', 'focusin', 'click']) {
    wall.addEventListener(kind, event => {
      const badge = event.target.closest('button')
      if (badge) show(badge)
    })
  }
  // A finger lifting is no leaving: on a phone it stays until a tap elsewhere.
  wall.addEventListener('pointerleave', event => event.pointerType !== 'touch' && hide())
  wall.addEventListener('focusout', event => !wall.contains(event.relatedTarget) && hide())
  document.addEventListener('pointerdown', event => !wall.contains(event.target) && hide())
  document.addEventListener('keydown', event => event.key === 'Escape' && hide())

  document.getElementById('copy').onclick = async event => {
    const button = event.currentTarget
    const code = button.previousElementSibling
    try {
      await navigator.clipboard.writeText(code.textContent)
      button.textContent = 'Copied'
    } catch {
      getSelection().selectAllChildren(code)
      button.textContent = 'Selected'
    }
    setTimeout(() => { button.textContent = 'Copy' }, 1800)
  }
</script>
</html>
`
}

/** The picture a link to the front page shows: the question, and a field of badges. */
export function homeCard({ face }) {
  const open = CATALOG.filter(one => !one.isSecret)
  const tiles = open.slice(0, 48).map((one, i) =>
    medal(one.id, { isEarned: true, size: 62 }).replace('<svg ', `<svg x="${76 + (i % 12) * 88}" y="${282 + Math.floor(i / 12) * 84}" `),
  )

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#141312"/>` +
    `<g font-family="${face}" font-weight="600"><text x="74" y="130" font-size="84" letter-spacing="-3" fill="#f2f0ea">What level are you?</text>` +
    `<text x="77" y="192" font-size="30" fill="#97948b">Achievements for Claude Code</text></g>${tiles.join('')}</svg>`
  )
}
