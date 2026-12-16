import type { Achievement } from './catalog.mjs'
import type { Event } from './signals.mjs'

export type Goal = { metric: string; goal: number; text: string; doneAt: number }
export type Stats = {
  n: Record<string, number>
  s: Record<string, Record<string, 1>>
  day: string
  commits: { date: string; count: number }
  week: { monday: string; base: Record<string, number>; goals: Goal[] }
  pace: Record<string, number>
  firstAt: number
}
/** An achievement's id to when it was earned. */
export type Unlocked = Record<string, number>
export type Progress = { value: number; goal: number; part: number }
export function newStats(): Stats
export function dateOf(t: number): string
export function streaksOf(days: Record<string, 1>): { now: number; best: number }
export function apply(stats: Stats, event: Event): void
export function valueOf(stats: Stats, metric: string): number
export function goalProgress(stats: Stats, goal: Goal): Progress
export function settle(stats: Stats, unlocked: Unlocked, t: number): { achievements: string[]; goals: Goal[] }
export function progressOf(stats: Stats, unlocked: Unlocked, one: Achievement): Progress
export function closest(stats: Stats, unlocked: Unlocked, count: number): (Progress & { one: Achievement })[]
export function pointsOf(stats: Stats, unlocked: Unlocked): number
export function levelOf(points: number): { level: number; title: string; floor: number; next: number; part: number }
