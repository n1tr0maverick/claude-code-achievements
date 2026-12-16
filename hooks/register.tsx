import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { BY_ID, CATALOG_VERSION, TIERS } from '../core/catalog.mjs'
import { apply, levelOf, pointsOf, settle } from '../core/engine.mjs'
import { isRow, newHistory } from '../core/history.mjs'
import { medal, ring } from '../core/medals.mjs'
import { PROFILE_CARD, postLink, profileCard, profileSnippet, sharePage, shareText, withProfileBlock } from '../core/share.mjs'
import { commandEvent, fingerprint, newContext, promptEvent, toolEvent, turnEvent } from '../core/signals.mjs'
import type { Event } from '../core/signals.mjs'
import type { AchievementsNews } from '../types'
import { drawList, drawWall } from './case'
import type { Table } from './case'
import { absorb, caseOf, fromHistory, isProfile, newsOf, takeDue } from './profile'
import type { Note, Past, Profile } from './profile'

const PANE = 'achievements'
const PERSON = new Set(['composer', 'bridge', 'sdk', 'unclassified'])
const PACES = ['calm', 'normal', 'lively'] as const
const SOUNDS = ['bells', 'marimba', 'arcade', 'minimal'] as const
const VOLUME = 0.55
const NEEDS = '2.1.345'
const NOT_YET = 'Still reading your history. Try again in a moment.'

const news = atom({ plugin: 'achievements', key: 'news' } as const, null, { shape: 'news-1' })
const shown = atom({ plugin: 'achievements', key: 'case' } as const, null, { shape: 'case-1' })
const page = atom({ plugin: 'achievements', key: 'page' } as const, 'overview', { shape: 'page-1' })
const picked = atom({ plugin: 'achievements', key: 'picked' } as const, '', { shape: 'picked-1' })

// This session's own memory. A reload starts it over, which costs a turn's
// counts at most: all that lasts is in the store.
const ctx = newContext()
/** What happened since the last save, counted once the turn ends. */
let events: Event[] = []
/** Whether a footer has asked for its label: where none has, news is a toast. */
let hasFooter = false
let isStarting = false
/** Why the profile could not be made, told to whoever asks for it. */
let trouble = ''
/** Whether this session is sending the card to GitHub right now. */
let isPublishing = false
/** Whether anyone has had this session on a screen. A script's run has not. */
let isSeen = false

function push(event: Event | undefined) {
  if (event !== undefined) events.push(event)
}

// ---- The profile: one value in the mod's store, shared by every session on
// the machine and changed by compare-and-set, so two sessions finishing at
// once never lose a count or announce a thing twice.

const KEY = 'profile'
const CLAIM = 'scan-claim'
const CLAIM_LASTS = 5 * 60_000
const RETRY = 20_000

async function homeOf($: EngineInterface) {
  const set = await $.env.get('CLAUDE_CONFIG_DIR')
  const home = (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE')) ?? '.'

  return set || `${home}/.claude`
}

async function load($: EngineInterface): Promise<Profile | undefined> {
  const held = await $.store.get(KEY)

  return isProfile(held) ? held : undefined
}

/** Applies `edit` to the newest profile, again when another session got in first. */
async function change<T>($: EngineInterface, edit: (profile: Profile) => T) {
  for (let tries = 0; tries < 8; tries++) {
    const held = await $.store.get(KEY, { isVersioned: true })
    if (!isProfile(held.value)) return undefined
    const profile = held.value
    const answer = edit(profile)
    const { isSet } = await $.store.set(KEY, profile, { ifVersion: held.version })
    if (!isSet) continue
    // The store belongs to one install of the mod; this copy outlives it.
    await $.fs.write(`${await homeOf($)}/achievements/profile.json`, JSON.stringify(profile)).catch(() => undefined)

    return { profile, answer }
  }

  return undefined
}

/** The profile, made on first use. Undefined while another session is making it. */
async function ensure($: EngineInterface, until: number): Promise<{ profile: Profile; isNew: boolean } | undefined> {
  const held = await load($)
  if (held !== undefined) return { profile: held, isNew: false }

  const claim = await $.store.get(CLAIM, { isVersioned: true })
  if ((claim as unknown) === undefined) throw new Error(`this needs Claude Code ${NEEDS} or newer`)
  if (typeof claim.value === 'number' && until - claim.value < CLAIM_LASTS) return undefined
  const { isSet } = await $.store.set(CLAIM, until, { ifVersion: claim.version })
  if (!isSet) return undefined

  try {
    const past = await history($, until)
    const kept = await readMirror($)
    // What was earned while no mod was watching is in the transcripts alone.
    if (kept !== undefined) absorb(kept, past, until)
    const made = kept ?? fromHistory(past, until)
    await $.store.set(KEY, made, { ifVersion: 0 })

    return { profile: (await load($)) ?? made, isNew: true }
  } finally {
    await $.store.delete(CLAIM).catch(() => undefined)
  }
}

async function readMirror($: EngineInterface) {
  try {
    const kept: unknown = JSON.parse(await $.fs.read(`${await homeOf($)}/achievements/profile.json`))

    return isProfile(kept) ? kept : undefined
  } catch {
    return undefined
  }
}

// ---- The past: what the transcripts had already earned.

async function history($: EngineInterface, until: number): Promise<Past> {
  const root = await homeOf($)
  const { runtimes } = await $.session.machine()
  const runtime = ['node', 'bun', 'deno'].find(name => runtimes.includes(name))
  if (runtime !== undefined) {
    const run = runtime === 'deno' ? ['deno', 'run', '--allow-read'] : [runtime]
    const argv = [...run, `${$.plugin.root}/core/scan.mjs`, root, '--until', String(until)]
    try {
      const { exitCode, stdout } = await $.process.run(argv, { timeoutMs: 240_000 })
      if (exitCode === 0) return JSON.parse(stdout) as Past
    } catch {
      // Too old a runtime, or too much history for it: read what we can here.
    }
  }

  return recentHistory($, root, until)
}

const PIECE = 4 << 20
const BUDGET = 400 << 20

/** The same count with no runtime to lend: the newest transcripts, a piece at a time. */
async function recentHistory($: EngineInterface, root: string, until: number): Promise<Past> {
  const found = newHistory({ until })
  const files: { path: string; size: number; mtimeMs: number }[] = []
  const dirs = [`${root}/projects`]
  for (let dir = dirs.pop(); dir !== undefined; dir = dirs.pop()) {
    for (const entry of await $.fs.list(dir).catch(() => [])) {
      const path = `${dir}/${entry.name}`
      if (entry.kind === 'dir') dirs.push(path)
      else if (entry.name.endsWith('.jsonl')) files.push({ path, size: entry.size, mtimeMs: entry.mtimeMs })
    }
  }
  files.sort((a, b) => b.mtimeMs - a.mtimeMs)

  let spent = 0
  for (const { path, size } of files) {
    if (spent + size > BUDGET) continue
    spent += size
    found.file()
    let rest = ''
    for (let offset = 0; offset < size; offset += PIECE) {
      const text = await $.fs.read(path, { offset, length: PIECE }).catch(() => '')
      const lines = (rest + text).split('\n')
      rest = lines.pop() ?? ''
      for (const line of lines) if (isRow(line)) found.line(line)
    }
    if (isRow(rest)) found.line(rest)
  }

  return found.finish()
}

/**
 * After an update brings badges for things earlier versions did not count,
 * fills those counts in from the transcripts. What that earns is dated to
 * when it happened and told by no chime: it is the past.
 */
async function catchUp($: EngineInterface) {
  const until = await $.clock.now()
  const past = await history($, until)
  const saved = await change($, profile => {
    if ((profile.catalog ?? 1) >= CATALOG_VERSION) return
    absorb(profile, past, until)
    profile.catalog = CATALOG_VERSION
  })
  if (saved !== undefined) await refresh($, saved.profile)
}

async function rescan($: EngineInterface) {
  const until = await $.clock.now()
  const past = await history($, until)
  const saved = await change($, profile => absorb(profile, past, until))
  if (saved === undefined) return NOT_YET
  await refresh($, saved.profile)

  return saved.answer === 0 ? 'Your history holds nothing new.' : `Found ${saved.answer} more in your history.`
}

// ---- Showing it.

async function isWatched($: EngineInterface) {
  const isNow = (await $.session.surfaces()).length > 0
  isSeen ||= isNow

  return isNow
}

async function refresh($: EngineInterface, profile: Profile) {
  await update($, shown, () => caseOf(profile))
}

async function play($: EngineInterface, tone: AchievementsNews['tone'], style: Profile['sound']) {
  try {
    await $.audio.play({ asset: `sounds/${style ?? 'bells'}/${tone}.wav` }, { gain: VOLUME })
  } catch {
    // No player here: the words say it all.
  }
}

async function show($: EngineInterface, profile: Profile, notes: readonly Note[]) {
  const next = newsOf(profile, notes)
  if (next === undefined) return
  if (!profile.isMuted) void play($, next.tone, profile.sound)
  // It stays until the next prompt, so one won while the person was away is seen.
  if (hasFooter) await update($, news, () => next)
  else $.ui.toast(next.text)
}

/** Makes the profile on first use and reveals what the past had earned. */
async function begin($: EngineInterface) {
  if (isStarting) return
  isStarting = true
  try {
    const now = await $.clock.now()
    const made = await ensure($, now)
    if (made === undefined) {
      // Another session is at it; if that one died, its claim lapses.
      void $.clock.after(RETRY, () => void begin($))
      return
    }
    await refresh($, made.profile)
    if (!made.isNew) {
      if ((made.profile.catalog ?? 1) < CATALOG_VERSION) await catchUp($)
      return
    }
    const taken = await change($, profile => takeDue(profile, now))
    if (taken !== undefined && taken.answer.length > 0) await show($, taken.profile, taken.answer)
    trouble = ''
  } catch (error) {
    trouble = `Achievements couldn’t start: ${error instanceof Error ? error.message : String(error)}.`
    $.ui.log(trouble, { to: 'debug' })
  } finally {
    isStarting = false
  }
}

/** Counts what happened since the last save and shows what is due. */
async function save($: EngineInterface, isLast: boolean) {
  const isShowing = await isWatched($)
  // A run nobody watches (`claude -p`, a script) earns nothing.
  if (!isSeen) {
    events = []
    return
  }
  if ((await load($)) === undefined) {
    if (!isLast) await begin($)
    // Still being made, here or in another session: keep what happened for it.
    if ((await load($)) === undefined) return
  }
  const batch = events
  events = []
  const now = await $.clock.now()
  const saved = await change($, profile => {
    count(profile, batch)

    return isShowing && !isLast ? takeDue(profile, now) : []
    // A store too busy to take it: the next turn tries again.
  }).catch(() => undefined)
  if (saved === undefined) {
    events = [...batch, ...events]
    return
  }
  await refresh($, saved.profile)
  if (saved.answer.length > 0) await show($, saved.profile, saved.answer)
  void keepProfile($, saved.profile)
}

function count(profile: Profile, batch: readonly Event[]) {
  const { stats, unlocked, pending, scannedAt } = profile
  const before = levelOf(pointsOf(stats, unlocked)).level
  for (const event of batch) {
    // The history scan counted up to its own start.
    if (event.t < scannedAt) continue
    apply(stats, event)
    const { achievements, goals } = settle(stats, unlocked, event.t)
    for (const id of achievements) pending.push({ kind: 'achievement', id })
    const left = stats.week.goals.filter(goal => goal.doneAt === 0).length
    for (const goal of goals) pending.push({ kind: 'goal', text: goal.text, left })
  }
  const { level } = levelOf(pointsOf(stats, unlocked))
  if (level > before) pending.push({ kind: 'level', level })
}

/** Opens a file or an address the way a double click would. */
async function openOutside($: EngineInterface, target: string) {
  const { sysname } = await $.session.machine()
  // Not `start`, which reads the `&` of an address as a second command.
  const argv =
    sysname === 'Darwin'
      ? ['open', target]
      : sysname === 'Windows_NT'
        ? ['rundll32', 'url.dll,FileProtocolHandler', target]
        : ['xdg-open', target]

  return $.process.run(argv, { timeoutMs: 10_000 }).then(
    ran => ran.exitCode === 0 || sysname === 'Windows_NT',
    () => false,
  )
}

async function share($: EngineInterface) {
  const profile = await load($)
  if (profile === undefined) return { said: NOT_YET, text: '' }
  const held = caseOf(profile)
  const path = `${await homeOf($)}/achievements/trophies.html`
  await $.fs.write(path, sharePage(held))
  const isOpen = await openOutside($, path)

  return { said: isOpen ? 'Your trophy page is open in the browser.' : `Your trophy page: ${path}`, text: shareText(held) }
}

// ---- The GitHub profile card. Turned on by the person, it is the one thing
// that leaves the machine: their card, sent to their own profile repository
// by the GitHub CLI they are signed in to.

const DAY = 86_400_000
const HOUR = 3_600_000
const COMMIT = 'Update Claude Code achievements'
// Not the person: a commit a day here is no contribution of theirs.
const BY = { name: 'Claude Code achievements', email: 'card@claude-code-achievements.invalid' }
/** After GitHub refused, when to try again. */
let quietUntil = 0

async function gh($: EngineInterface, args: readonly string[], stdin?: string) {
  try {
    const ran = await $.process.run(['gh', ...args], { timeoutMs: 30_000, ...(stdin === undefined ? {} : { stdin }) })

    return { isOk: ran.exitCode === 0, out: ran.stdout.trim() }
  } catch {
    return { isOk: false, out: '' }
  }
}

type Bytes = Uint8Array & { toBase64: () => string }
const toBase64 = (text: string) => (new TextEncoder().encode(text) as Bytes).toBase64()
const fromBase64 = (text: string) =>
  new TextDecoder().decode((Uint8Array as unknown as { fromBase64: (text: string) => Uint8Array }).fromBase64(text.replace(/\s/g, '')))

/** Writes one file of the repository, unless it already says exactly that. */
async function putFile($: EngineInterface, repo: string, path: string, text: string, held?: { sha: string; text: string }) {
  if (held?.text === text) return true
  const body = JSON.stringify({ message: COMMIT, content: toBase64(text), author: BY, committer: BY, ...(held ? { sha: held.sha } : {}) })

  return (await gh($, ['api', '-X', 'PUT', `repos/${repo}/contents/${path}`, '--input', '-'], body)).isOk
}

async function getFile($: EngineInterface, route: string) {
  const got = await gh($, ['api', route])
  if (!got.isOk) return undefined
  const { sha, content, path } = JSON.parse(got.out) as { sha: string; content: string; path: string }

  return { sha, path, text: fromBase64(content) }
}

/** Sends the card, and the README's block of badges, to the repository. */
async function sendProfile($: EngineInterface, repo: string, card: string, snippet: string) {
  const isCardSent = await putFile($, repo, PROFILE_CARD, card, await getFile($, `repos/${repo}/contents/${PROFILE_CARD}`))
  const readme = await getFile($, `repos/${repo}/readme`)
  const next = withProfileBlock(readme?.text ?? '', snippet)

  return isCardSent && (await putFile($, repo, readme?.path ?? 'README.md', next, readme))
}

const printsOf = (held: ReturnType<typeof caseOf>) => {
  const card = profileCard(held)
  const snippet = profileSnippet(held)

  return { card, snippet, cardPrint: fingerprint(card), badgesPrint: fingerprint(snippet) }
}

/** `/achievements readme`: turns the card on, sends it now, and says where. */
async function readme($: EngineInterface, isOff: boolean) {
  const profile = await load($)
  if (profile === undefined) return NOT_YET
  if (isOff) {
    const saved = await change($, held => {
      delete held.readme
    })
    if (saved !== undefined) await refresh($, saved.profile)

    return 'Your GitHub card won’t update anymore.'
  }

  const held = caseOf(profile)
  const { card, snippet, cardPrint, badgesPrint } = printsOf(held)
  const login = (await gh($, ['api', 'user', '--jq', '.login'])).out
  if (login === '') {
    const folder = `${await homeOf($)}/achievements/readme`
    await $.fs.write(`${folder}/${PROFILE_CARD}`, card)
    await $.fs.write(`${folder}/README-snippet.md`, snippet)

    return `This needs the GitHub CLI, signed in (gh auth login). For now, the card and snippet are in ${folder}.`
  }
  const repo = `${login}/${login}`
  // The repository named for the person is the one GitHub shows on their profile.
  let found = await gh($, ['api', `repos/${repo}`, '--jq', '.private'])
  if (!found.isOk) found = await gh($, ['api', '-X', 'POST', 'user/repos', '-f', `name=${login}`, '--jq', '.private'])
  if (!found.isOk) return `Couldn’t make github.com/${repo}. Create a public repository named ${login}, then try again.`
  if (!(await sendProfile($, repo, card, snippet))) return `Couldn’t update github.com/${repo}. Check that the GitHub CLI can write to it.`
  const now = await $.clock.now()
  const saved = await change($, kept => {
    kept.readme = { repo, card: cardPrint, badges: badgesPrint, at: now }
  })
  if (saved !== undefined) await refresh($, saved.profile)
  const isPrivate = found.out === 'true'

  return `Your card is on github.com/${login}${isPrivate ? '. It shows once that repository is public' : ''}. It keeps itself up to date.`
}

/** After a save: new badges go out at once, changed numbers once a day. */
async function keepProfile($: EngineInterface, profile: Profile) {
  const kept = profile.readme
  if (kept === undefined || isPublishing || (await $.clock.now()) < quietUntil) return
  const { card, snippet, cardPrint, badgesPrint } = printsOf(caseOf(profile))
  const now = await $.clock.now()
  const isNews = badgesPrint !== kept.badges
  if (!isNews && (cardPrint === kept.card || now - kept.at < DAY)) return
  isPublishing = true
  try {
    if (!(await sendProfile($, kept.repo, card, snippet))) {
      quietUntil = now + HOUR
      return
    }
    await change($, held => {
      if (held.readme?.repo === kept.repo) held.readme = { ...held.readme, card: cardPrint, badges: badgesPrint, at: now }
    })
  } finally {
    isPublishing = false
  }
}

/** Opens X with a post written. Its link brings the level's picture with it. */
async function post($: EngineInterface) {
  const profile = await load($)
  if (profile === undefined) return NOT_YET
  const link = postLink(caseOf(profile))

  return (await openOutside($, link)) ? 'Your post is ready on X.' : `Share on X: ${link}`
}

async function pressPost($: EngineInterface) {
  try {
    $.ui.toast(await post($))
  } catch {
    $.ui.toast('Couldn’t open X.')
  }
}

async function pressGitHub($: EngineInterface) {
  try {
    $.ui.toast(await readme($, false))
  } catch {
    $.ui.toast('Couldn’t reach GitHub.')
  }
}

async function pressShare($: EngineInterface) {
  try {
    $.ui.toast((await share($)).said)
  } catch {
    $.ui.toast('Couldn’t write your trophy page.')
  }
}

async function setMuted($: EngineInterface, isMuted?: boolean) {
  const saved = await change($, profile => {
    profile.isMuted = isMuted ?? !profile.isMuted
  })
  if (saved !== undefined) await refresh($, saved.profile)
  if (saved !== undefined && !saved.profile.isMuted) void play($, 'bronze', saved.profile.sound)

  return saved !== undefined
}

/** Sets how a win sounds, or with none given moves to the next style, off after the last; plays what it chose. */
async function setSound($: EngineInterface, style?: (typeof SOUNDS)[number] | 'off') {
  const saved = await change($, profile => {
    const turns = [...SOUNDS, 'off'] as const
    const now = profile.isMuted ? 'off' : (profile.sound ?? 'bells')
    const next = style ?? turns[(turns.indexOf(now) + 1) % turns.length] ?? 'bells'
    profile.isMuted = next === 'off'
    if (next !== 'off') profile.sound = next
  })
  if (saved !== undefined) await refresh($, saved.profile)
  if (saved !== undefined && !saved.profile.isMuted) void play($, 'bronze', saved.profile.sound)

  return saved?.profile
}

async function setPace($: EngineInterface, pace?: Profile['pace']) {
  const saved = await change($, profile => {
    profile.pace = pace ?? PACES[(PACES.indexOf(profile.pace) + 1) % PACES.length] ?? 'normal'
  })
  if (saved !== undefined) await refresh($, saved.profile)

  return saved !== undefined
}

async function open($: EngineInterface) {
  return $.ui.open({ id: PANE, title: 'Achievements', columns: 64 })
}

/** What a command printed, from a tool result of any shape. */
function printed(response: unknown) {
  if (typeof response === 'string') return response
  const { stdout = '', stderr = '' } = (response ?? {}) as { stdout?: unknown; stderr?: unknown }

  return `${String(stdout)}\n${String(stderr)}`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'achievements',
      description: 'Open your trophy case, or: share, x, readme, sound, pace, rescan',
      argumentHint: '[share | x | readme [off] | sound bells|marimba|arcade|minimal|off | pace calm|normal|lively | rescan]',
      aliases: ['trophies'],
      immediate: true,
    })
    if (await isWatched($)) void begin($)

    return next(e)
  })

  on('session.attach', async ($, e, next) => {
    const attached = await next(e)
    isSeen = true
    void begin($)

    return attached
  })

  on('session.end', async ($, e, next) => {
    await save($, true)

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    if (PERSON.has(e.origin.kind) && e.isMeta !== true) {
      const t = await $.clock.now()
      if (e.command !== undefined) push(commandEvent(ctx, { t, name: e.command.name }))
      else {
        await update($, news, () => null)
        const hasImage = e.attachments?.some(one => one.type === 'image') ?? false
        push(promptEvent(ctx, { t, text: e.text, cwd: await $.session.cwd(), hasImage, isMidTurn: e.turnId !== undefined }))
      }
    }

    return next(e)
  })

  // After the fact, so no tool call ever waits on a badge.
  on('classic.PostToolUse', async ($, e, next) => {
    push(toolEvent(ctx, { t: await $.clock.now(), name: e.tool_name, input: e.tool_input, isOk: true, output: printed(e.tool_response) }))

    return next(e)
  })

  on('classic.PostToolUseFailure', async ($, e, next) => {
    if (e.is_interrupt !== true) {
      push(toolEvent(ctx, { t: await $.clock.now(), name: e.tool_name, input: e.tool_input, isOk: false, output: e.error }))
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    if (e.agentId === undefined) {
      push(turnEvent(ctx, { t: await $.clock.now(), isAborted: e.isAborted }))
      void $.session.waitUntil(save($, false))
    }

    return done
  })

  on('command.run', { command: 'achievements' }, async ($, e) => {
    const [verb = '', value = ''] = e.args.trim().toLowerCase().split(/\s+/)
    const say = (text: string) => ({ text, isTextDisplayOnly: true as const })

    if (verb === 'share') {
      const { said, text } = await share($)

      return say(`${text}\n\n${said}`.trim())
    }
    if (verb === 'x') return say(await post($))
    if (verb === 'readme') return say(await readme($, value === 'off'))
    if (verb === 'rescan') return say(await rescan($))
    if (verb === 'mute' || verb === 'unmute') {
      if (!(await setMuted($, verb === 'mute'))) return say(NOT_YET)

      return say(verb === 'mute' ? 'Sound is off.' : 'Sound is on.')
    }
    if (verb === 'sound') {
      const style = [...SOUNDS, 'off' as const].find(one => one === value)
      if (style === undefined) return say('Pick a sound: bells, marimba, arcade, minimal or off.')
      if ((await setSound($, style)) === undefined) return say(NOT_YET)

      return say(style === 'off' ? 'Sound is off.' : `Sound set to ${style}.`)
    }
    if (verb === 'pace') {
      const pace = PACES.find(one => one === value)
      if (pace === undefined) return say('Pick a pace: calm (an hour between wins), normal (ten minutes) or lively (no wait).')
      if (!(await setPace($, pace))) return say(NOT_YET)

      return say(`Pace set to ${pace}.`)
    }

    const profile = await load($)
    if (profile === undefined) {
      const was = trouble
      void begin($)
      if (was !== '') return say(`${was} Trying again.`)

      return say('Reading your history to see what you’ve already earned. This takes a few seconds.')
    }
    await refresh($, profile)
    const { isPlaced } = await open($)
    const held = caseOf(profile)

    // With the case open beside it, a line in the chat would only say it twice.
    return isPlaced ? {} : say(shareText(held))
  })

  // The one thing always on screen: the level, as quiet as the labels it sits
  // with at the right of the prompt's footer. What was just won takes its place.
  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    hasFooter = true
    const held = await read($, shown)
    if (held === null) return next(e)
    const won = await read($, news)
    const words = won?.text ?? `Level ${held.level.level}`

    if (e.surface !== 'desktop') return next({ ...e, props: { modes: [...e.props.modes, won === null ? words : `★ ${words}`] } })

    const { Box, Button, Svg, Text } = $.ui.resolve(e)
    const color = won === null || won.tone === 'goal' || won.tone === 'reveal' ? undefined : TIERS[won.tone].color
    const source = won !== null && BY_ID[won.badge] !== undefined ? medal(won.badge, { isEarned: true, size: 16 }) : ring(held.level.part, 14)

    return (
      <Box gap="sm" alignItems="center">
        {await next(e)}
        <Button key="open" plain label={`Achievements: ${words}`} onPress={() => void open($)}>
          <Box gap="xs" alignItems="center">
            <Svg source={source} alt="" />
            <Text size="footnote" dimColor={won === null} color={color}>
              {words}
            </Text>
          </Box>
        </Button>
      </Box>
    )
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const table = $.ui.resolve(e)
    const held = await read($, shown)
    const tab = await read($, page)
    const badge = await read($, picked)
    if (held === null) {
      const { Text } = table

      return <Text dimColor>Reading your history to see what you’ve already earned.</Text>
    }
    const acts = {
      onPage: (id: string) => void update($, page, () => id),
      onPick: (id: string) => void update($, picked, () => id),
      onShare: () => void pressShare($),
      onPost: () => void pressPost($),
      onSound: () => void setSound($),
      onPace: () => void setPace($),
      onGitHub: () => void pressGitHub($),
    }

    return e.surface === 'terminal'
      ? drawList(table as unknown as Table, held, tab, acts)
      : drawWall(table as unknown as Table, e.props.bodyColumns, held, badge, e.surface === 'desktop' ? undefined : postLink(held), acts, e.surface !== 'mobile')
  })
}
