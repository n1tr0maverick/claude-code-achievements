// The profile: what this person has done and earned, and what is drawn from
// it. Pure; register.tsx keeps it.

import { BY_ID, CATALOG, CATALOG_VERSION, TIERS } from '../core/catalog.mjs'
import { closest, dateOf, goalProgress, levelOf, pointsOf, progressOf, streaksOf, valueOf } from '../core/engine.mjs'
import type { Stats } from '../core/engine.mjs'
import type { AchievementsNews, AchievementsCase, SoundStyle } from '../types'

export type Note =
  | { kind: 'achievement'; id: string }
  | { kind: 'goal'; text: string; left: number }
  | { kind: 'reveal' }
  | { kind: 'level'; level: number }

export type Profile = {
  v: 1
  stats: Stats
  unlocked: Record<string, number>
  /** Earned and not yet shown. */
  pending: Note[]
  shownAt: number
  /** How many times a day has been interrupted so far. */
  shownOn: { date: string; count: number }
  /** What happened before this came from the transcripts. */
  scannedAt: number
  /**
   * The GitHub profile repository the card is kept up to date in, once the
   * person turned it on, and fingerprints of what it last sent.
   */
  readme?: { repo: string; card: string; badges: string; at: number }
  /** The catalog the counts were last filled in for, from the transcripts. */
  catalog?: number
  isMuted: boolean
  /** How a win sounds; bells when unset. */
  sound?: SoundStyle
  pace: AchievementsCase['pace']
}

export const isProfile = (value: unknown): value is Profile =>
  typeof value === 'object' && value !== null && (value as Profile).v === 1

export type Past = Pick<Profile, 'stats' | 'unlocked'>

/** A first profile: the past, with its reveal still to come. */
export function fromHistory(past: Past, until: number): Profile {
  const pending: Note[] = Object.keys(past.unlocked).length > 0 ? [{ kind: 'reveal' }] : []

  return { v: 1, ...past, pending, shownAt: 0, shownOn: { date: '', count: 0 }, scannedAt: until, catalog: CATALOG_VERSION, isMuted: false, pace: 'normal' }
}

/**
 * Adds what the transcripts show up to `until` and the profile lacks, and
 * answers how many achievements that was. Takes nothing away.
 */
export function absorb(profile: Profile, past: Past, until: number) {
  const { stats, unlocked } = profile
  const { week } = stats
  const before = Object.fromEntries(Object.keys(week.base).map(metric => [metric, valueOf(stats, metric)]))

  for (const [metric, value] of Object.entries(past.stats.n)) stats.n[metric] = Math.max(stats.n[metric] ?? 0, value)
  for (const [name, members] of Object.entries(past.stats.s)) stats.s[name] = { ...members, ...stats.s[name] }
  if (past.stats.day > stats.day) stats.day = past.stats.day
  const { now, best } = streaksOf(stats.s.days ?? {})
  stats.n.streak = now
  stats.n.bestStreak = Math.max(stats.n.bestStreak ?? 0, best)
  if (past.stats.firstAt > 0) stats.firstAt = Math.min(stats.firstAt || past.stats.firstAt, past.stats.firstAt)

  // What was found is the past's, not progress on this week's goals.
  for (const [metric, was] of Object.entries(before)) week.base[metric] = (week.base[metric] ?? 0) + valueOf(stats, metric) - was

  const missing = Object.entries(past.unlocked).filter(([id]) => unlocked[id] === undefined)
  for (const [id, at] of missing) unlocked[id] = at
  profile.scannedAt = until

  return missing.length
}

const MINUTES = { calm: 60, normal: 10, lively: 0 } as const
const LOUD = new Set(['gold', 'prism'])

/**
 * Takes what is due to be told now, leaving the rest for a better moment. Each
 * telling of a day doubles the wait for the next, so a big day is a handful of
 * chimes and not a stream. Gold and prism never wait.
 */
export function takeDue(profile: Profile, now: number): Note[] {
  const { pending, shownOn, pace, shownAt } = profile
  if (pending.length === 0) return []
  const date = dateOf(now)
  const count = shownOn.date === date ? shownOn.count : 0
  const wait = MINUTES[pace] * 60_000 * 2 ** Math.min(6, Math.max(0, count - 1))
  const isLoud = pending.some(note => note.kind === 'reveal' || (note.kind === 'achievement' && LOUD.has(BY_ID[note.id]?.tier ?? '')))
  if (!isLoud && now - shownAt < wait) return []
  profile.pending = []
  profile.shownAt = now
  profile.shownOn = { date, count: count + 1 }

  return pending
}

const plural = (n: number, one: string) => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`

/** The few words that say all of `notes`: the best of them by name, the rest by number. */
export function newsOf(profile: Profile, notes: readonly Note[]): AchievementsNews | undefined {
  if (notes.some(note => note.kind === 'reveal')) {
    return { tone: 'reveal', badge: '', text: `${plural(Object.keys(profile.unlocked).length, 'achievement')} already earned` }
  }

  const won = notes
    .flatMap(note => (note.kind === 'achievement' ? (BY_ID[note.id] ?? []) : []))
    .sort((a, b) => TIERS[b.tier].rank - TIERS[a.tier].rank)
  const goals = notes.filter(note => note.kind === 'goal')
  const best = won[0]
  const more = won.length + goals.length - 1
  const rest = more > 0 ? ` and ${more} more` : ''
  if (best !== undefined) return { tone: best.tier, badge: best.id, text: `${best.name}${rest}` }

  const goal = goals.at(-1)
  if (goal !== undefined) {
    const text = goal.left === 0 ? 'All weekly goals done' : goals.length > 1 ? `${goals.length} weekly goals done` : 'Weekly goal done'

    return { tone: 'goal', badge: '', text }
  }

  const level = notes.findLast(note => note.kind === 'level')

  return level && { tone: 'goal', badge: '', text: `Now level ${level.level}` }
}

/** What the trophy case draws. */
export function caseOf(profile: Profile): AchievementsCase {
  const { stats, unlocked } = profile
  const points = pointsOf(stats, unlocked)
  const { level, title, next, part } = levelOf(points)
  const metrics = ['days', 'prompts', 'edits', 'commits', 'prs', 'greens', 'comebacks', 'agents', 'projects', 'languages', 'goals', 'bestStreak']

  return {
    points,
    level: { level, title, next, part },
    earned: Object.keys(unlocked).length,
    total: CATALOG.length,
    since: stats.firstAt,
    unlocked,
    progress: Object.fromEntries(CATALOG.map(one => [one.id, progressOf(stats, unlocked, one)])),
    closest: closest(stats, unlocked, 3).map(({ one }) => one.id),
    latest: Object.entries(unlocked)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([id]) => id),
    goals: stats.week.goals.map(goal => ({ text: goal.text, isDone: goal.doneAt > 0, ...goalProgress(stats, goal) })),
    totals: Object.fromEntries(metrics.map(metric => [metric, valueOf(stats, metric)])),
    isMuted: profile.isMuted,
    sound: profile.sound ?? 'bells',
    isOnGitHub: profile.readme !== undefined,
    pace: profile.pace,
  }
}
