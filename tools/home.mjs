// The site's front page, in one file: no script, font or picture comes from
// anywhere else, and nothing on it counts who visits.

import { BY_ID, CATALOG, TIERS } from '../core/catalog.mjs'
import { medal, ring } from '../core/medals.mjs'

const INSTALL = '/plugin install achievements --marketplace n1tr0maverick/claude-code-achievements'
const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

// One of each metal for the visitor to win.
const WINS = ['first-green', 'commits-50', 'green-750', 'commits-2500'].map(id => ({
  name: BY_ID[id].name,
  how: BY_ID[id].how,
  tier: BY_ID[id].tier,
  color: BY_ID[id].tier === 'prism' ? '#a9b4ff' : TIERS[BY_ID[id].tier].color,
  badge: medal(id, { isEarned: true, size: 18 }),
}))

const wall = CATALOG.map(one => {
  const name = one.isSecret ? 'Secret' : one.name
  const how = one.isSecret ? one.hint : one.how

  return `<button type="button" data-how="${escape(how)}" aria-label="${escape(`${name}: ${how}`)}" data-name="${escape(name)}">${medal(one.id, { isEarned: !one.isSecret, size: 44 })}</button>`
}).join('')

export function home({ site, repo, face }) {
  const title = 'What level are you?'
  const about = 'Achievements for Claude Code. Your past work counts, and everything stays on your device.'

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
  :root { color-scheme: dark; --ground: #141312; --raised: #1f1e1b; --line: #ffffff1c; --ink: #f2f0ea; --soft: #c2bfb6; --quiet: #97948b }
  * { box-sizing: border-box }
  body { margin: 0; background: var(--ground); color: var(--ink); font: 17px/1.55 ${face} }
  main { max-width: 1000px; margin: 0 auto; padding: clamp(48px, 9vw, 112px) 24px 64px }
  h1 { font-size: clamp(44px, 9vw, 92px); line-height: 1; letter-spacing: -.035em; font-weight: 600; margin: 0; text-wrap: balance }
  h2 { font-size: 26px; line-height: 1.25; letter-spacing: -.01em; font-weight: 600; margin: 0 0 12px; text-wrap: balance }
  p { margin: 0; color: var(--soft); max-width: 60ch }
  .lead { font-size: 20px; margin: 22px 0 32px; max-width: 46ch }
  section { margin-top: clamp(72px, 11vw, 120px) }
  a { color: var(--ink); text-underline-offset: 3px }
  code, pre { font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; font-size: 14px }
  button { font: inherit; color: inherit; cursor: pointer }
  :focus-visible { outline: 2px solid var(--ink); outline-offset: 3px }

  .command { display: flex; align-items: center; gap: 12px; background: var(--raised); border: 1px solid var(--line); border-radius: 12px; padding: 8px 8px 8px 18px; max-width: 860px }
  .command code { flex: 1; min-width: 0; overflow-x: auto; white-space: nowrap; padding: 8px 0 }
  .command button, .try { border: 0; border-radius: 8px; padding: 9px 16px; background: var(--ink); color: var(--ground); font-size: 15px; font-weight: 600; white-space: nowrap }
  .under { margin-top: 14px; font-size: 15px; color: var(--quiet) }

  .prompt { background: var(--raised); border: 1px solid var(--line); border-radius: 14px; margin: 24px 0 18px }
  .prompt div { padding: 18px 20px; color: var(--quiet) }
  .prompt footer { display: flex; justify-content: flex-end; border-top: 1px solid var(--line); padding: 10px 16px; min-height: 45px }
  #label { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; color: var(--quiet) }
  #label svg { display: block }
  .row { display: flex; align-items: center; gap: 16px; flex-wrap: wrap }
  .row span { font-size: 15px; color: var(--quiet) }

  .told { min-height: 54px; margin: 20px 0 16px }
  .told b { display: block; font-weight: 600 }
  .wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(44px, 1fr)); gap: 12px }
  .wall button { border: 0; padding: 0; background: none; border-radius: 11px; line-height: 0; justify-self: start }
  .wall svg { width: 44px; height: 44px }

  dl { display: grid; grid-template-columns: repeat(3, 1fr); gap: 28px; margin: 28px 0 }
  dt { font-weight: 600 }
  dd { margin: 4px 0 0; color: var(--soft); font-size: 16px }
  ol { margin: 12px 0 0; padding-left: 20px; color: var(--soft) }
  .end { margin-top: 96px; padding-top: 20px; border-top: 1px solid var(--line); font-size: 14px; color: var(--quiet); max-width: none }
  @media (max-width: 720px) {
    dl { grid-template-columns: 1fr; gap: 20px }
    .command { flex-direction: column; align-items: stretch; padding: 10px 14px 14px }
  }
</style>
<main>
  <header>
    <h1>${title}</h1>
    <p class="lead">Achievements for Claude Code. The first time it runs, it credits everything you’ve already done, so nobody starts from zero.</p>
    <div class="command"><code tabindex="0">${INSTALL}</code><button type="button" id="copy">Copy</button></div>
    <p class="under">Paste it into a Claude Code terminal session. <a href="#install">Using the desktop app?</a></p>
  </header>

  <section>
    <h2>It sits by your prompt and stays quiet</h2>
    <p>One small label shows your level. When you pass a milestone, it says what you won, plays a chime, and goes back to normal at your next prompt.</p>
    <div class="prompt"><div>Fix the flaky login test</div><footer><span id="label" role="status"></span></footer></div>
    <div class="row"><button type="button" class="try" id="try">Pass a milestone</button><span>Plays a sound</span></div>
  </section>

  <section>
    <h2>${CATALOG.length} badges, ${CATALOG.filter(one => one.isSecret).length} of them secret</h2>
    <p>For shipping, testing, trying new things and showing up. None for burning tokens, and weekends never break a streak.</p>
    <div class="told" id="told" aria-live="polite"><b>${BY_ID['commits-250'].name}</b><p>${BY_ID['commits-250'].how}</p></div>
    <div class="wall" id="wall">${wall}</div>
  </section>

  <section>
    <h2>Everything stays on your device</h2>
    <p>It never calls home. There’s no server, no account, no analytics, and no network code in it. This page has no trackers on it either.</p>
    <dl>
      <div><dt>It reads</dt><dd>The Claude Code transcripts already on your computer, to count things like commits and passing tests.</dd></div>
      <div><dt>It keeps</dt><dd>Counts and dates. Never your prompts, code, commands or file paths.</dd></div>
      <div><dt>It shares</dt><dd>Only when you press Share on X, and nothing is posted until you press Post.</dd></div>
    </dl>
    <p><a href="${repo}">Read the code on GitHub</a></p>
  </section>

  <section id="install">
    <h2>Install in the desktop app</h2>
    <ol>
      <li>Click <b>+</b> next to the prompt box, then <b>Plugins</b>, then <b>Add marketplace</b>.</li>
      <li>Enter <code>n1tr0maverick/claude-code-achievements</code>.</li>
      <li>Click <b>Add plugin</b>.</li>
    </ol>
    <p class="under">Needs Claude Code 2.1.345 or newer. Then type <code>/achievements</code> to see your badges.</p>
  </section>

  <p class="end">Free and open source, under the MIT license. A personal project, not made by Anthropic.</p>
</main>
<script>
  const wins = ${JSON.stringify(WINS).replace(/</g, '\\u003c')}
  const rest = ${JSON.stringify(`${ring(0.62, 14)}Level 11`).replace(/</g, '\\u003c')}
  const label = document.getElementById('label')
  label.innerHTML = rest
  let turn = 0
  let back
  let sound
  document.getElementById('try').onclick = () => {
    const win = wins[turn++ % wins.length]
    label.innerHTML = win.badge
    label.append(win.name)
    label.style.color = win.color
    sound?.pause()
    sound = new Audio('sound/' + win.tier + '.wav')
    sound.volume = 0.5
    sound.play().catch(() => {})
    clearTimeout(back)
    back = setTimeout(() => { label.innerHTML = rest; label.style.color = '' }, 6000)
  }

  const told = document.getElementById('told')
  const tell = event => {
    const badge = event.target.closest('button')
    if (!badge) return
    told.firstElementChild.textContent = badge.dataset.name
    told.lastElementChild.textContent = badge.dataset.how
  }
  for (const kind of ['pointerover', 'focusin', 'click']) document.getElementById('wall').addEventListener(kind, tell)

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
