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

type World = { toasts: string[]; sounds: string[]; scans: number; ran: string[][]; files: Record<string, string> }

/** An engine beneath the mod: a clock, a store, a screen, and a past. */
function world(on: On, options: { past?: object; store?: Record<string, unknown>; surfaces?: string[]; system?: string } = {}) {
  const { past = { stats: newStats(), unlocked: {} }, store, surfaces = ['terminal'], system = 'Darwin' } = options
  const seen: World = { toasts: [], sounds: [], scans: 0, ran: [], files: {} }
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
    expect(JSON.stringify(await $.command.run({ command: 'achievements', args: 'mute' } as never))).toContain('Chimes are off')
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

  test('a README card: the card, and badges whose tooltips say what each is', async ($, on) => {
    const { seen, clock } = world(on, { past: past() })
    await start($)
    await clock.settle()
    const said = JSON.stringify(await $.command.run({ command: 'achievements', args: 'readme' } as never))
    expect(said).toContain('claude-code-achievements.svg')
    const written = Object.fromEntries(Object.entries(seen.files).map(([path, text]) => [path.split('/').pop(), text]))
    expect(written['claude-code-achievements.svg']).toContain('Level 2')
    expect(written['README-snippet.md']).toContain('badge/commits-50.svg')
    expect(written['README-snippet.md']).toContain('title=\\"Commitment Issues · Silver · Make 50 commits · Earned')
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
