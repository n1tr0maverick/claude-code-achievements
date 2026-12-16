/** One thing that happened: counters to raise, set members to add, high-water marks. */
export type Event = { t: number; add?: Record<string, number>; put?: Record<string, string[]>; max?: Record<string, number> }
export type Context = { isRed: boolean; greenRun: number; turnTools: number; turnAgents: number; aliveAt: number; activeMs: number }
export function newContext(): Context
export function touch(ctx: Context, t: number): void
export function fingerprint(text: string): string
export function promptEvent(ctx: Context, prompt: { t: number; text: string; cwd?: string; hasImage?: boolean; isMidTurn?: boolean }): Event
export function commandEvent(ctx: Context, command: { t: number; name: string }): Event | undefined
export function turnEvent(ctx: Context, turn: { t: number; isAborted: boolean }): Event
export function toolEvent(ctx: Context, call: { t: number; name: string; input: unknown; isOk: boolean; output?: string }): Event | undefined
export function commandsOf(line: string): string[]
export function isGreen(isOk: boolean, output: string): boolean
export function isTestCommand(line: string): boolean
