import type { Stats, Unlocked } from './engine.mjs'

export function newHistory(options: { until: number; isLogged?: boolean }): {
  file(): void
  line(line: string): void
  finish(): { stats: Stats; unlocked: Unlocked; log?: [number, string][] }
}
export const MARKS: readonly string[]
export function isRow(line: string): boolean
