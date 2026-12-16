import { newStats } from '../core/engine.mjs'

// What version 1 of the mod stored: no catalog number, and no count of merges.
const stats = newStats()
stats.n = { prompts: 40, commits: 12 }
stats.s = { days: { '2026-09-01': 1 } }
stats.day = '2026-09-01'

export const profile = {
  v: 1,
  stats,
  unlocked: { 'first-prompt': new Date(2026, 8, 1).getTime() },
  pending: [],
  shownAt: 0,
  shownOn: { date: '', count: 0 },
  scannedAt: new Date(2026, 8, 1).getTime(),
  isMuted: false,
  pace: 'normal',
}
