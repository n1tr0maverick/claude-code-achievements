#!/usr/bin/env node
// Writes docs/, which GitHub Pages serves: the front page, and a page and a
// picture for each level.
// A post on X links to one, and X shows its picture. Run on a Mac, whose `sips`
// draws the pictures: node tools/make-pages.mjs

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { CATALOG } from '../core/catalog.mjs'
import { levelOf } from '../core/engine.mjs'
import { medal } from '../core/medals.mjs'
import { PAGES } from '../core/share.mjs'
import { home, homeCard } from './home.mjs'

const SITE = 'https://n1tr0maverick.github.io/claude-code-achievements'
const REPO = 'https://github.com/n1tr0maverick/claude-code-achievements'
const FACE = "'SF Pro Display', 'Helvetica Neue', Helvetica, Arial, sans-serif"
const docs = fileURLToPath(new URL('../docs/', import.meta.url))
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-'))

const titleOf = level => levelOf(10 * (level - 1) * (level + 1)).title

// Finer badges as the levels climb. They are there for looks: whose they are,
// and how many, the picture does not say.
const SHOWN = [
  [1, ['first-prompt', 'first-edit', 'first-green', 'first-commit', 'first-plan', 'first-agent', 'house-rules', 'deploy-1']],
  [4, ['commits-50', 'full-send', 'comeback-15', 'deploy-25', 'first-plan', 'skills-1', 'hat-trick', 'languages-5']],
  [7, ['commits-250', 'pr-10', 'full-send', 'comeback-15', 'skills-10', 'worktree-1', 'streak-20', 'days-30']],
  [10, ['commits-250', 'agents-500', 'days-100', 'languages-20', 'comeback-75', 'pr-50', 'deploy-25', 'full-send']],
  [14, ['full-set', 'commits-2500', 'pr-250', 'days-100', 'deploy-100', 'skills-30', 'edits-15000', 'streak-60']],
  [20, ['full-set', 'commits-2500', 'pr-250', 'green-3000', 'days-365', 'prompts-10000', 'streak-60', 'edits-15000']],
]

function card(level) {
  const tiles = SHOWN.findLast(([from]) => level >= from)[1].map((id, i) =>
    medal(id, { isEarned: true, size: 128 }).replace('<svg ', `<svg x="${548 + (i % 4) * 146}" y="${170 + Math.floor(i / 4) * 158}" `),
  )

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#1c1b19"/>` +
    `<g font-family="${FACE}" font-weight="600"><text x="76" y="170" font-size="26" fill="#9c9a93">Claude Code level</text>` +
    `<text x="66" y="372" font-size="230" letter-spacing="-8" fill="#f2f0ea">${level}</text>` +
    `<text x="76" y="450" font-size="52" fill="#f2f0ea">${titleOf(level)}</text></g>${tiles.join('')}</svg>`
  )
}

function page({ title, about, picture, address }) {
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${about}">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${about}">
<meta property="og:url" content="${address}">
<meta property="og:image" content="${picture}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<style>
  :root { color-scheme: dark }
  body { margin: 0; min-height: 100vh; display: grid; grid-template-columns: minmax(0, 900px); place-content: center; gap: 28px; padding: 24px; box-sizing: border-box; background: #141312; color: #f2f0ea; font: 17px/1.5 ${FACE} }
  img { display: block; width: 100%; height: auto; border-radius: 14px }
  a { color: #f2f0ea; text-underline-offset: 3px }
</style>
<img src="${picture}" width="1200" height="630" alt="${title}">
<a href="${SITE}/">What level are you?</a>
</html>
`
}

fs.rmSync(docs, { recursive: true, force: true })
fs.mkdirSync(path.join(docs, 'card'), { recursive: true })
fs.writeFileSync(path.join(docs, '.nojekyll'), '')

function draw(name, source) {
  const drawn = path.join(work, `${name}.svg`)
  fs.writeFileSync(drawn, source)
  execFileSync('sips', ['-s', 'format', 'png', drawn, '--out', path.join(docs, 'card', `${name}.png`)], { stdio: 'ignore' })
}

for (let level = 1; level <= PAGES; level++) {
  draw(level, card(level))
  fs.mkdirSync(path.join(docs, 'level', String(level)), { recursive: true })
  fs.writeFileSync(
    path.join(docs, 'level', String(level), 'index.html'),
    page({
      title: `Level ${level}, ${titleOf(level)}`,
      about: 'Achievements for Claude Code. What level are you?',
      picture: `${SITE}/card/${level}.png`,
      address: `${SITE}/level/${level}/`,
    }),
  )
}

draw('home', homeCard({ face: FACE }))
fs.writeFileSync(path.join(docs, 'index.html'), home({ site: SITE, repo: REPO, face: FACE }))
// Every badge, earned, for profile READMEs to show.
fs.mkdirSync(path.join(docs, 'badge'))
for (const one of CATALOG) fs.writeFileSync(path.join(docs, 'badge', `${one.id}.svg`), medal(one.id, { isEarned: true, size: 64 }))
for (const style of ['bells', 'marimba', 'arcade', 'minimal']) {
  fs.mkdirSync(path.join(docs, 'sound', style), { recursive: true })
  for (const tier of ['bronze', 'silver', 'gold', 'prism']) {
    fs.copyFileSync(new URL(`../sounds/${style}/${tier}.wav`, import.meta.url), path.join(docs, 'sound', style, `${tier}.wav`))
  }
}
for (const shot of ['terminal', 'desktop']) fs.copyFileSync(new URL(`../assets/${shot}.png`, import.meta.url), path.join(docs, `${shot}.png`))
execFileSync('sips', ['-Z', '128', fileURLToPath(new URL('../.claude-plugin/icon.png', import.meta.url)), '--out', path.join(docs, 'icon.png')], { stdio: 'ignore' })
fs.rmSync(work, { recursive: true, force: true })
