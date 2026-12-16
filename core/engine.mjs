// Counts events and decides what they unlock. Pure: no clock, no disk, no $.

import { CATALOG, GOALS, GOAL_POINTS, TIERS } from './catalog.mjs'
import { fingerprint } from './signals.mjs'

export function newStats() {
  return {
    n: {},
    s: {},
    /** The last day seen, and the last day a commit was made with how many. */
    day: '',
    commits: { date: '', count: 0 },
    week: { monday: '', base: {}, goals: [] },
    pace: {},
    firstAt: 0,
  }
}

const DAY = 86400000

/** The person's own calendar day. */
export function dateOf(t) {
  const at = new Date(t)
  const two = n => String(n).padStart(2, '0')

  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`
}

const noon = date => new Date(`${date}T12:00:00`).getTime()
const weekday = date => new Date(`${date}T12:00:00`).getDay()
const isWeekend = date => weekday(date) === 0 || weekday(date) === 6

/** Weekdays strictly between two dates: the days a streak could have missed. */
function missedWeekdays(from, to) {
  let missed = 0
  const end = noon(to)
  for (let t = noon(from) + DAY; t < end - DAY / 2 && missed < 10; t += DAY) {
    if (!isWeekend(dateOf(t))) missed += 1
  }

  return missed
}

/** Weekdays in a row, as of the last day and at best. Weekends never break one and never pad one. */
export function streaksOf(days) {
  let now = 0
  let best = 0
  let last = ''
  for (const date of Object.keys(days).sort()) {
    if (last !== '' && missedWeekdays(last, date) > 0) now = 0
    if (!isWeekend(date)) now += 1
    best = Math.max(best, now)
    last = date
  }

  return { now, best }
}

function enterDay(stats, date) {
  const { n } = stats
  const days = (stats.s.days ??= {})
  if (days[date]) return

  // A long turn can be counted after the next day's first prompt, in another
  // session: that day still counts, but it opens nothing new.
  if (date > stats.day) {
    if (stats.day !== '' && noon(date) - noon(stats.day) >= 14 * DAY - DAY / 2) n.returns = (n.returns ?? 0) + 1
    const monday = dateOf(noon(date) - ((weekday(date) + 6) % 7) * DAY)
    if (monday > stats.week.monday) enterWeek(stats, monday, date)
    stats.day = date
  }

  days[date] = 1
  const other = weekday(date) === 0 ? -DAY : weekday(date) === 6 ? DAY : 0
  if (other !== 0 && days[dateOf(noon(date) + other)]) n.weekends = (n.weekends ?? 0) + 1
  const { now, best } = streaksOf(days)
  n.streak = now
  n.bestStreak = Math.max(n.bestStreak ?? 0, best)
}

const KINDS = GOALS.flat()
const ROUND = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000]

/** Learns from the week that ended and sets the next one's goals. */
function enterWeek(stats, monday, date) {
  const { week, pace } = stats
  if (week.monday !== '') {
    for (const { metric } of KINDS) {
      const did = valueOf(stats, metric) - (week.base[metric] ?? 0)
      pace[metric] = pace[metric] === undefined ? did : pace[metric] * 0.6 + did * 0.4
    }
  }

  const held = new Set(week.goals.map(one => one.metric))
  const daysLeft = 7 - ((weekday(date) + 6) % 7)
  // As many as this week still has room for, and no more than is usual here.
  const sizeOf = kind => {
    const usual = pace[kind.metric]
    const want = usual === undefined ? kind.min : Math.max(1, usual * 0.75)
    const size = ROUND.findLast(size => size <= Math.min(kind.max, want)) ?? 1

    return kind.metric === 'days' ? Math.min(Math.max(2, size), daysLeft) : size
  }
  const goals = GOALS.map((kinds, slot) => {
    // Not last week's again, and not a thing this person has never done
    // unless it is open to anyone.
    const open = kinds.filter(
      one =>
        !held.has(one.metric) &&
        (one.isOpenToAll || valueOf(stats, one.metric) > 0) &&
        !(one.metric === 'days' && daysLeft < 3),
    )
    const from = open.length > 0 ? open : kinds.filter(one => one.isOpenToAll)
    const kind = from[parseInt(fingerprint(`${monday}/${slot}`).slice(0, 6), 36) % from.length] ?? kinds[0]
    const goal = sizeOf(kind)

    return { metric: kind.metric, goal, text: kind.text(goal), doneAt: 0 }
  })

  stats.week = { monday, goals, base: Object.fromEntries(KINDS.map(one => [one.metric, valueOf(stats, one.metric)])) }
}

/** How far one of this week's goals has come. */
export function goalProgress(stats, goal) {
  if (goal.doneAt > 0) return { value: goal.goal, goal: goal.goal, part: 1 }
  const value = Math.min(goal.goal, Math.max(0, valueOf(stats, goal.metric) - (stats.week.base[goal.metric] ?? 0)))

  return { value, goal: goal.goal, part: value / goal.goal }
}

/** Adds one event to the stats, in place. */
export function apply(stats, event) {
  const { n, s } = stats
  if (stats.firstAt === 0 || event.t < stats.firstAt) stats.firstAt = event.t
  // Only a prompt makes a day count: work left running overnight is not a visit.
  if (event.add?.prompts) enterDay(stats, dateOf(event.t))

  for (const [key, by] of Object.entries(event.add ?? {})) n[key] = (n[key] ?? 0) + by
  for (const [key, to] of Object.entries(event.max ?? {})) n[key] = Math.max(n[key] ?? 0, to)
  for (const [key, members] of Object.entries(event.put ?? {})) {
    const set = (s[key] ??= {})
    for (const member of members) set[member] = 1
  }

  if (event.add?.commits) {
    const date = dateOf(event.t)
    if (stats.commits.date !== date) stats.commits = { date, count: 0 }
    stats.commits.count += event.add.commits
    n.bestDayCommits = Math.max(n.bestDayCommits ?? 0, stats.commits.count)
  }
}

/** Where a metric stands: a counter, or how many a set holds. */
export function valueOf(stats, metric) {
  const set = stats.s[metric]

  return set ? Object.keys(set).length : (stats.n[metric] ?? 0)
}

const OPEN = CATALOG.filter(one => !one.isSecret && one.tier !== 'prism' && one.tier !== 'obsidian')

/** Marks what the stats now earn as earned at `t`, and answers what was new. */
export function settle(stats, unlocked, t) {
  const goals = stats.week.goals.filter(goal => goal.doneAt === 0 && goalProgress(stats, goal).part >= 1)
  for (const goal of goals) {
    goal.doneAt = t
    stats.n.goals = (stats.n.goals ?? 0) + 1
  }
  if (goals.length > 0 && stats.week.goals.every(goal => goal.doneAt > 0)) {
    stats.n.perfectWeeks = (stats.n.perfectWeeks ?? 0) + 1
  }

  return { achievements: unlock(stats, unlocked, t), goals }
}

function unlock(stats, unlocked, t) {
  const fresh = []
  for (const one of CATALOG) {
    if (unlocked[one.id] !== undefined || one.metric === 'fullSet') continue
    if (valueOf(stats, one.metric) >= one.goal) {
      unlocked[one.id] = t
      fresh.push(one.id)
    }
  }
  const last = CATALOG.find(one => one.metric === 'fullSet')
  if (last && unlocked[last.id] === undefined && OPEN.every(one => unlocked[one.id] !== undefined)) {
    unlocked[last.id] = t
    fresh.push(last.id)
  }

  return fresh
}

export function progressOf(stats, unlocked, one) {
  if (unlocked[one.id] !== undefined) return { value: one.goal, goal: one.goal, part: 1 }
  const value =
    one.metric === 'fullSet'
      ? OPEN.filter(other => unlocked[other.id] !== undefined).length
      : Math.min(valueOf(stats, one.metric), one.goal)
  const goal = one.metric === 'fullSet' ? OPEN.length : one.goal

  return { value, goal, part: goal === 0 ? 0 : value / goal }
}

/** The open achievements nearest to done, most advanced first, one to a metric. */
export function closest(stats, unlocked, count) {
  const seen = new Set()

  return CATALOG.filter(one => !one.isSecret && unlocked[one.id] === undefined)
    .map(one => ({ one, ...progressOf(stats, unlocked, one) }))
    .filter(({ part }) => part > 0)
    .filter(({ one }) => !seen.has(one.metric) && seen.add(one.metric))
    .sort((a, b) => b.part - a.part)
    .slice(0, count)
}

export function pointsOf(stats, unlocked) {
  const held = CATALOG.filter(one => unlocked[one.id] !== undefined)

  return held.reduce((sum, one) => sum + TIERS[one.tier].points, (stats.n.goals ?? 0) * GOAL_POINTS)
}

const TITLES = [
  ...['Newcomer', 'Tinkerer', 'Apprentice', 'Builder', 'Maker', 'Artisan', 'Engineer', 'Architect'],
  ...['Specialist', 'Virtuoso', 'Expert', 'Master', 'Grandmaster', 'Luminary', 'Legend'],
]

/** Points level `n` starts at: each level asks 20 more than the one before. */
const floorOf = level => 10 * (level - 1) * (level + 1)

/** There is no last level; the titles stop at Legend. */
export function levelOf(points) {
  let level = 1
  while (points >= floorOf(level + 1)) level += 1
  const floor = floorOf(level)
  const next = floorOf(level + 1)

  return { level, title: TITLES[Math.min(level, TITLES.length) - 1], floor, next, part: (points - floor) / (next - floor) }
}
