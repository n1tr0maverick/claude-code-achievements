import { describe, expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

import { newStats } from '../core/engine.mjs'
import { profile } from './old-profile'

const NOON = new Date(2026, 8, 7, 12).getTime()
const MINUTE = 60_000
const PANE = {
  plugin: 'achievements',
  component: 'Pane',
  requestId: 'achievements',
  props: { title: 'Achievements', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const
const FOOTER = { plugin: 'achievements', component: 'SessionMode', props: { modes: ['focus'] } } as const

/** What the footer says, on a surface: the words of every Text and mode in it. */
async function footer($: Engine, surface: 'terminal' | 'desktop') {
  const ui = await $.ui.mount({ ...FOOTER, surface })
  const said = JSON.stringify(await ui.drawn())
  await ui.unmount()

  return said
}

type World = {
  toasts: string[]
  sounds: string[]
  scans: number
  ran: string[][]
  files: Record<string, string>
  commits: { path: string; author: string }[]
}
/** The person's GitHub, as the GitHub CLI sees it: unset is signed out. */
type GitHub = { login: string; files?: Record<string, string> }

type Bytes = Uint8Array & { toBase64: () => string }
const base64 = (text: string) => (new TextEncoder().encode(text) as Bytes).toBase64()
const unbase64 = (text: string) =>
  new TextDecoder().decode((Uint8Array as unknown as { fromBase64: (text: string) => Uint8Array }).fromBase64(text))

/** `gh` answering for a GitHub holding at most the person's profile repository. */
function fakeGh(github: GitHub | undefined, seen: World, argv: readonly string[], stdin = '') {
  const said = (stdout: string, exitCode = 0) => ({ exitCode, stdout, stderr: '' })
  if (github === undefined) return said('', 1)
  const repo = `repos/${github.login}/${github.login}`
  const route = argv.find(arg => arg.startsWith('repos/') || arg.startsWith('user')) ?? ''
  const files = github.files
  if (route === 'user') return said(github.login)
  if (route === 'user/repos') {
    github.files = {}
    return said('false')
  }
  if (files === undefined) return said('', 1)
  if (route === repo) return said('false')
  const path = route === `${repo}/readme` ? Object.keys(files).find(name => /^readme\.md$/i.test(name)) : route.replace(`${repo}/contents/`, '')
  if (argv.includes('PUT')) {
    const sent = JSON.parse(stdin) as { content: string; sha?: string; author: { email: string } }
    if (files[path!] !== undefined && sent.sha !== `sha-${path}`) return said('', 1)
    files[path!] = unbase64(sent.content)
    seen.commits.push({ path: path!, author: sent.author.email })
    return said('{}')
  }
  if (path === undefined || files[path] === undefined) return said('', 1)
  return said(JSON.stringify({ path, sha: `sha-${path}`, content: base64(files[path]) }))
}

/** An engine beneath the mod: a clock, a store, a screen, and a past. */
function world(
  on: On,
  options: { past?: object; store?: Record<string, unknown>; surfaces?: string[]; system?: string; github?: GitHub } = {},
) {
  const { past = { stats: newStats(), unlocked: {} }, store, surfaces = ['terminal'], system = 'Darwin', github } = options
  const seen: World = { toasts: [], sounds: [], scans: 0, ran: [], files: {}, commits: [] }
  const clock = mock.clock(on, { now: NOON })
  mock.store(on, store)
  mock.env(on, { HOME: '/home/me' })
  on('session.surfaces', () => ({ value: surfaces as never }))
  on('session.cwd', () => ({ value: '/w/app' }))
  on('session.machine', () => ({ value: { sysname: system, release: '1', machine: 'arm64', packageManagers: [], runtimes: ['node'] } }))
  on('session.waitUntil', () => ({ value: undefined }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.end', (_, e) => ({ sessionId: e.sessionId ?? 's' }) as never)
  on('classic.PostToolUse', () => ({}) as never)
  on('classic.PostToolUseFailure', () => ({}) as never)
  on('command.register', () => ({ value: { command: 'achievements' } }) as never)
  on('process.run', (_, e) => {
    if (e.argv.join(' ').includes('scan.mjs')) seen.scans += 1
    seen.ran.push([...e.argv])
    if (e.argv[0] === 'gh') return { value: fakeGh(github, seen, e.argv, e.init?.stdin) } as never
    return { value: { exitCode: 0, stdout: JSON.stringify(past), stderr: '' } } as never
  })
  on('fs.read', () => {
    throw new Error('ENOENT')
  })
  on('fs.write', (_, e) => {
    seen.files[e.path] = JSON.stringify(e)
    return { value: undefined } as never
  })
  on('audio.play', (_, e) => {
    seen.sounds.push(JSON.stringify(e))
    return { value: undefined } as never
  })
  on('ui.toast', (_, e) => {
    seen.toasts.push(JSON.stringify(e))
    return { value: undefined } as never
  })
  on('ui.open', () => ({ value: { isPlaced: true } }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.complete', (_, e) => ({ text: e.answer }))

  return { ...seen, seen, clock }
}

const start = ($: Engine) => $.session.start({ cwd: '/w/app', surface: 'terminal', isInteractive: true })
const prompt = ($: Engine, text = 'fix the login page', more = {}) =>
  $.prompt.submit({ text, wait: false, origin: { kind: 'composer' }, ...more })
const finish = ($: Engine) => $.turn.complete({ answer: 'done', durationMs: 1000, isAborted: false, turnId: 't', reason: 'answer' })
const ran = ($: Engine, command: string) =>
  $.classic.PostToolUse({ tool_name: 'Bash', tool_input: { command }, tool_response: { stdout: '', stderr: '' }, tool_use_id: 'x' })

describe('earning live', () => {
  test('the footer keeps the level; a win takes its place until the next prompt', async ($, on) => {
    const { seen, clock } = world(on)
    await start($)
    await clock.settle()
    expect(await footer($, 'desktop')).toContain('Level 1')
    await clock.advance(MINUTE)
    await prompt($)
    await finish($)
    await clock.settle()

    expect(seen.sounds.length).toBe(1)
    expect(seen.sounds[0]).toContain('bronze.wav')
    expect(seen.toasts).toEqual([])
    const said = await footer($, 'desktop')
    expect(said).toContain('Hello, World')
    expect(said).toContain('"type":"engine"')
    await prompt($, 'next thing')
    expect(await footer($, 'desktop')).toContain('Level 1')
  })

  test('with no footer it is a toast', async ($, on) => {
    const { seen, clock } = world(on)
    await start($)
    await clock.advance(MINUTE)
    await prompt($)
    await finish($)
    await clock.settle()
    expect(seen.toasts.length).toBe(1)
    expect(seen.toasts[0]).toContain('Hello, World')
  })

  test('wins close together wait, and come as one', async ($, on) => {
    const { seen, clock } = world(on)
    await start($)
    await clock.advance(MINUTE)
    await prompt($)
    await finish($)
    await clock.advance(MINUTE)
    await ran($, 'git commit -m x')
    await finish($)
    await clock.advance(MINUTE)
    await ran($, 'npm test')
    await finish($)
    await clock.settle()
    expect(seen.toasts.length).toBe(1)
    await clock.advance(10 * MINUTE)
    await finish($)
    await clock.settle()
    expect(seen.toasts.length).toBe(2)
    expect(seen.toasts[1]).toContain('and 1 more')
  })

  test('a script nobody watches earns nothing and scans nothing', async ($, on) => {
    const { seen, clock } = world(on, { surfaces: [] })
    await $.session.start({ cwd: '/w/app', surface: null, isInteractive: false })
    await prompt($, 'lint this', { origin: { kind: 'sdk' } })
    await finish($)
    await $.session.end({ reason: 'other' } as never)
    await clock.settle()
    expect(seen).toMatchObject({ scans: 0, sounds: [], toasts: [] })
    expect(Object.keys(seen.files)).toEqual([])
  })

  test('what a machine sends is not the person’s prompt', async ($, on) => {
    const { seen, clock } = world(on)
    await start($)
    await clock.advance(MINUTE)
    await prompt($, 'task done', { origin: { kind: 'task-notification' } })
    await prompt($, 'hidden', { isMeta: true })
    await finish($)
    await clock.settle()
    expect(seen.sounds).toEqual([])
  })
})

describe('when things go wrong', () => {
  test('a store too busy to write loses nothing', async ($, on) => {
    let isBusy = false
    on('store.set', { key: 'profile' }, (_, e, next) => {
      if (isBusy) throw new Error('ELOCKED')
      return next(e)
    })
    const { seen, clock } = world(on)
    await start($)
    await clock.advance(MINUTE)
    isBusy = true
    await prompt($)
    await finish($)
    await clock.settle()
    expect(seen.sounds).toEqual([])
    isBusy = false
    await finish($)
    await clock.settle()
    expect(seen.sounds.length).toBe(1)
  })

  test('muting before there is a profile says so', async ($, on) => {
    const { clock } = world(on, { store: { 'scan-claim': NOON } })
    await start($)
    const said = await $.command.run({ command: 'achievements', args: 'mute' } as never)
    expect(JSON.stringify(said)).toContain('Still reading')
    await clock.advance(6 * MINUTE)
    expect(JSON.stringify(await $.command.run({ command: 'achievements', args: 'mute' } as never))).toContain('Sound is off')
  })
})

describe('the past', () => {
  test('an update that counts new things fills them in from the past, quietly', async ($, on) => {
    const found = past()
    found.stats.n = { ...found.stats.n, merges: 30, checks: 120 }
    found.unlocked = { ...found.unlocked, 'merge-1': NOON - 5 * 86400000 }
    const { seen, clock } = world(on, { past: found, store: { profile } })
    await start($)
    await clock.settle()
    expect(seen.scans).toBe(1)
    expect(seen.sounds).toEqual([])
    const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
    expect(await ui.find({ type: 'Text', text: /^Bronze · Merge a pull request · Sep 2, 2026$/ })).toBeDefined()
    await ui.unmount()
    await start($)
    await clock.settle()
    expect(seen.scans).toBe(1)
  })

  test('a rescan adds what was missed and finishes no goal by it', async ($, on) => {
    const found = past()
    const { clock } = world(on, { past: found })
    await start($)
    await clock.settle()
    await clock.advance(MINUTE)
    await prompt($)
    await finish($)
    await clock.settle()
    found.stats.n = { prompts: 1300, commits: 400, edits: 900, greens: 300, images: 9, plans: 4, reviews: 4, prs: 60 }
    await $.command.run({ command: 'achievements', args: 'rescan' } as never)
    await prompt($)
    await finish($)
    await clock.settle()
    const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
    expect(await ui.find({ type: 'Text', text: /This week: all done/ })).toBeUndefined()
    await ui.unmount()
  })

  const past = () => {
    const stats = newStats()
    stats.n = { prompts: 1200, commits: 64 }
    stats.s = { days: { '2026-09-01': 1, '2026-09-02': 1 } }
    stats.day = '2026-09-02'
    stats.firstAt = NOON - 9 * 86400000

    const unlocked: Record<string, number> = { 'first-prompt': stats.firstAt, 'commits-50': NOON - 86400000 }

    return { stats, unlocked }
  }

  test('is revealed once, on the first start', async ($, on) => {
    const { seen, clock } = world(on, { past: past() })
    await start($)
    await clock.settle()
    expect(seen.scans).toBe(1)
    expect(seen.sounds.length).toBe(1)
    expect(seen.sounds[0]).toContain('reveal.wav')
    expect(seen.toasts[0]).toContain('2 achievements already earned')
    await start($)
    await clock.settle()
    expect(seen.scans).toBe(1)
    expect(seen.sounds.length).toBe(1)
  })

  test('the case draws it on every surface, page by page', async ($, on) => {
    const { clock } = world(on, { past: past() })
    await start($)
    await clock.settle()
    for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
      const ui = await $.ui.mount({ ...PANE, surface })
      expect([surface, await ui.find({ type: 'Text', text: /2 of \d+ badges/ }) !== undefined]).toEqual([surface, true])
      // A tip waits above each badge where a pointer can hover.
      const tip = await ui.find({ type: 'Text', text: /^Gold · Make 250 commits · 64 of 250$/ })
      expect([surface, tip !== undefined]).toEqual([surface, surface !== 'mobile'])
      if (surface !== 'mobile') {
        await ui.unmount()
        continue
      }
      await ui.press({ key: 'badge-commits-50' })
      expect([surface, await ui.find({ type: 'Text', text: /^Commitment Issues$/ }) !== undefined]).toEqual([surface, true])
      await ui.press({ key: 'badge-night' })
      expect(await ui.find({ type: 'Text', text: /^Secret$/ })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /Night Shift/ })).toBeUndefined()
      expect(await ui.find({ type: 'Text', text: /^Obsidian$/ })).toBeDefined()
      await ui.press({ key: 'badge-commits-250' })
      expect(await ui.find({ type: 'Text', text: /^Gold · Make 250 commits/ })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /Make 250 commits. 64 of 250/ })).toBeDefined()
      await ui.unmount()
    }
    for (const surface of ['terminal'] as const) {
      const ui = await $.ui.mount({ ...PANE, surface })
      expect(await ui.find({ type: 'Text', text: /2 of \d+ badges/ })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /◆/ })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /Obsidian/ })).toBeDefined()
      await ui.press({ key: 'page-ship' })
      expect(await ui.find({ type: 'Text', text: /Commitment Issues/ })).toBeDefined()
      await ui.press({ key: 'page-secret' })
      expect(await ui.find({ type: 'Text', text: /Night Shift/ })).toBeUndefined()
      expect(await ui.find({ type: 'Text', text: /compiler never sleeps/ })).toBeDefined()
      await ui.press({ key: 'page-overview' })
      await ui.unmount()
    }
  })

  test('a press opens X with the post written, and posts nothing', async ($, on) => {
    const { seen, clock } = world(on, { past: past() })
    await start($)
    await clock.settle()
    for (const surface of ['terminal', 'desktop'] as const) {
      const ui = await $.ui.mount({ ...PANE, surface })
      await ui.press({ key: 'post' })
      await ui.unmount()
    }
    await $.command.run({ command: 'achievements', args: 'x' } as never)
    const opened = seen.ran.filter(argv => argv[0] === 'open').map(argv => new URL(argv[1] ?? ''))
    expect(opened.length).toBe(3)
    // Nothing stands between the press and X: no picture is drawn, nothing is copied.
    expect(seen.ran.filter(argv => argv[0] !== 'node').length).toBe(3)
    for (const link of opened) {
      expect(link.host + link.pathname).toBe('x.com/intent/post')
      expect(link.searchParams.get('text')).toMatch(/2 of \d+ achievements, 64 commits/)
      expect((link.searchParams.get('text') ?? '').length < 250).toBe(true)
      expect(link.searchParams.get('url')).toBe('https://n1tr0maverick.github.io/claude-code-achievements/level/2/')
    }
    // A phone opens the address itself, not on the machine Claude runs on.
    const phone = await $.ui.mount({ ...PANE, surface: 'mobile' })
    expect(await phone.find({ type: 'Button', key: 'post' } as never)).toBeUndefined()
    expect(await phone.find({ type: 'Link' } as never)).toBeDefined()
    await phone.unmount()
  })

  test('the Sound button steps through the styles, playing each, then off', async ($, on) => {
    const { seen, clock } = world(on, { surfaces: ['desktop'] })
    await start($)
    await clock.settle()
    const pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
    const label = async () => JSON.stringify(await pane.find({ key: 'sound' }))
    expect(await label()).toContain('Sound: Bells')
    for (const name of ['Marimba', 'Arcade', 'Minimal']) {
      await pane.press({ key: 'sound' })
      await clock.settle()
      expect(await label()).toContain(`Sound: ${name}`)
      expect(seen.sounds.at(-1)).toContain(`sounds/${name.toLowerCase()}/bronze.wav`)
    }
    await pane.press({ key: 'sound' })
    await clock.settle()
    expect(await label()).toContain('Sound: off')
    expect(seen.sounds.length).toBe(3)
    await pane.unmount()

    // A win plays the chosen style.
    expect(JSON.stringify(await $.command.run({ command: 'achievements', args: 'sound arcade' } as never))).toContain('Sound set to arcade')
    await clock.advance(MINUTE)
    await prompt($)
    await finish($)
    await clock.settle()
    expect(seen.sounds.at(-1)).toContain('sounds/arcade/bronze.wav')
  })

  test('Add to GitHub puts the card on the profile, keeps the rest of its README, and keeps it up to date', async ($, on) => {
    const github: GitHub = { login: 'me', files: { 'README.md': '# Hi\n\nI make things.' } }
    const { seen, clock } = world(on, { github, surfaces: ['desktop'] })
    await start($)
    await clock.settle()
    const pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
    await pane.press({ key: 'github' })
    await clock.settle()
    expect(seen.toasts.join()).toContain('Your card is on github.com/me. It keeps itself up to date.')
    expect(github.files!['claude-code-achievements.svg']).toContain('Level 1')
    expect(github.files!['README.md']).toStartWith('# Hi\n\nI make things.\n\n<!-- claude-code-achievements -->')
    expect(await pane.find({ key: 'github' })).toBeUndefined()
    await pane.unmount()
    // A commit a day would be no contribution of the person's.
    expect(new Set(seen.commits.map(({ author }) => author))).toEqual(new Set(['card@claude-code-achievements.invalid']))

    // A new badge goes out with the turn that earned it, and an unchanged card sends nothing.
    await clock.advance(MINUTE)
    await prompt($)
    await finish($)
    await clock.settle()
    const readme = github.files!['README.md']!
    expect(readme).toContain('badge/first-prompt.svg')
    expect(readme).toContain('title="Hello, World · Bronze · ')
    expect(readme.match(/<!-- claude-code-achievements -->/g)?.length).toBe(1)
    const sent = seen.commits.length
    await prompt($, 'next thing')
    await finish($)
    await clock.settle()
    expect(seen.commits.length).toBe(sent)

    // Off, it sends nothing more.
    expect(JSON.stringify(await $.command.run({ command: 'achievements', args: 'readme off' } as never))).toContain('won’t update')
    await clock.advance(2 * 86_400_000)
    await prompt($, 'and another')
    await finish($)
    await clock.settle()
    expect(seen.commits.length).toBe(sent)
  })

  test('with no profile repository it makes one; signed out, it says how to sign in', async ($, on) => {
    const github: GitHub = { login: 'me' }
    const { clock } = world(on, { github })
    await start($)
    await clock.settle()
    expect(JSON.stringify(await $.command.run({ command: 'achievements', args: 'readme' } as never))).toContain('github.com/me')
    expect(Object.keys(github.files!).sort()).toEqual(['README.md', 'claude-code-achievements.svg'])
  })

  test('signed out of GitHub, the card is written here instead', async ($, on) => {
    const { seen, clock } = world(on)
    await start($)
    await clock.settle()
    const said = JSON.stringify(await $.command.run({ command: 'achievements', args: 'readme' } as never))
    expect(said).toContain('gh auth login')
    const written = Object.fromEntries(Object.entries(seen.files).map(([path, text]) => [path.split('/').pop(), text]))
    expect(written['claude-code-achievements.svg']).toContain('Level 1')
    expect(seen.commits).toEqual([])
  })

  test('no prompt, path or command is ever written down', async ($, on) => {
    const { seen, clock } = world(on)
    await start($)
    await clock.advance(MINUTE)
    await prompt($, 'the launch codename is heliotrope')
    await ran($, 'git commit -m "heliotrope"')
    await finish($)
    await $.command.run({ command: 'achievements', args: 'share' } as never)
    await clock.settle()
    const kept = Object.values(seen.files).join('\n')
    expect(kept).toContain('commits')
    expect(Object.keys(seen.files).length).toBe(2)
    expect(kept).not.toContain('heliotrope')
    expect(kept).not.toContain('/w/app')
  })
})
