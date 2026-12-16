// Works out what past transcripts had already earned, dated to when it
// happened. Fed lines, answers counts and dates; reads no file itself.

import { apply, newStats, settle } from './engine.mjs'
import { commandEvent, isTestCommand, newContext, promptEvent, toolEvent, touch, turnEvent } from './signals.mjs'

function textOf(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''

  return content.map(block => (block?.type === 'text' ? block.text : '')).join('\n')
}

// The engine's own wrappers, which older builds stored with no origin.
const WRAPPED =
  /^\s*(?:<(?:command-|local-command|task-notification|system-reminder|teammate-message|bash-)|Caveat:|This session is being continued)/
// What the app puts ahead of the words a person typed.
const REMINDER = /^\s*(?:<system-reminder>[\s\S]*?<\/system-reminder>\s*)+/
// A call that never ran says nothing about the tests.
const REFUSED = /^\s*(?:The user doesn't want to|Permission |<tool_use_error>)/
const COMMAND = /<command-name>\/?([^<]+)</

function isPersons(row) {
  if (row.isSidechain || row.isMeta || row.isCompactSummary) return false

  return row.origin?.kind === undefined || row.origin.kind === 'human'
}

/** Rows at or after `until` are left to the live hooks. */
export function newHistory({ until, isLogged = false }) {
  const rows = []
  const seen = new Set()
  let pending = new Map()

  // A resumed or forked session repeats its parent's rows: each counts once.
  const isNew = id => {
    if (id === undefined) return true
    if (seen.has(id)) return false
    seen.add(id)

    return true
  }

  function readUser(row, t) {
    const { sessionId: sid } = row
    const content = row.message?.content
    const results = Array.isArray(content) ? content.filter(block => block?.type === 'tool_result') : []
    for (const block of results) {
      const call = pending.get(block.tool_use_id)
      pending.delete(block.tool_use_id)
      if (call === undefined || !isNew(block.tool_use_id)) continue
      const isTest = call.name === 'Bash' && isTestCommand(String(call.input?.command ?? ''))
      const output = isTest ? textOf(block.content) : ''
      if (isTest && block.is_error === true && REFUSED.test(output)) continue
      rows.push({ t, sid, kind: 'tool', call: { ...call, isOk: block.is_error !== true, output } })
    }
    if (results.length > 0 || row.isSidechain) return

    const text = textOf(content).replace(REMINDER, '')
    if (/^\[Request interrupted by user/.test(text)) {
      if (isNew(row.uuid)) rows.push({ t, sid, kind: 'stop' })
      return
    }
    const name = /^\s*<command-/.test(text) ? COMMAND.exec(text)?.[1]?.trim() : undefined
    if (name !== undefined) {
      if (isNew(row.uuid)) rows.push({ t, sid, kind: 'command', name })
      return
    }
    const hasImage = Array.isArray(content) && content.some(block => block?.type === 'image')
    if (!isPersons(row) || WRAPPED.test(text) || (text.trim() === '' && !hasImage) || !isNew(row.uuid)) return
    rows.push({ t, sid, kind: 'prompt', prompt: { text, cwd: row.cwd, hasImage } })
  }

  /** A prompt typed while Claude was working, taken into the running turn. */
  function readQueued(row, t) {
    const { prompt, commandMode, origin, isMeta, source_uuid: id = row.uuid } = row.attachment
    if (row.isSidechain || isMeta || commandMode !== 'prompt' || (origin?.kind ?? 'human') !== 'human' || !isNew(id)) return
    const hasImage = Array.isArray(prompt) && prompt.some(block => block?.type === 'image')
    const text = textOf(prompt).replace(REMINDER, '')
    rows.push({ t, sid: row.sessionId, kind: 'prompt', prompt: { text, cwd: row.cwd, hasImage, isMidTurn: true } })
  }

  return {
    /** A new file starts: no call of the last one is answered in it. */
    file() {
      pending = new Map()
    },

    /** One line of a transcript; one that does not parse is skipped. */
    line(line) {
      let row
      try {
        row = JSON.parse(line)
      } catch {
        return
      }
      const t = Date.parse(row?.timestamp)
      // A run started by a script earns nothing, here as live.
      if (!(t > 0) || t >= until || /^sdk-/.test(row.entrypoint ?? '')) return
      if (row.type === 'user') readUser(row, t)
      if (row.type === 'attachment' && row.attachment?.type === 'queued_command') readQueued(row, t)
      if (row.type !== 'assistant' || !Array.isArray(row.message?.content)) return
      for (const block of row.message.content) {
        if (block?.type === 'tool_use') pending.set(block.id, { name: block.name, input: block.input })
      }
      if (row.isSidechain) return
      rows.push({ t, sid: row.sessionId, kind: row.message.stop_reason === 'end_turn' ? 'done' : 'alive' })
    },

    /** Everything fed, counted in the order it happened. */
    finish() {
      rows.sort((a, b) => a.t - b.t)
      const stats = newStats()
      const unlocked = {}
      const log = []
      const contexts = new Map()

      const count = event => {
        if (event === undefined) return
        apply(stats, event)
        const { achievements, goals } = settle(stats, unlocked, event.t)
        if (!isLogged) return
        for (const id of achievements) log.push([event.t, id])
        for (const goal of goals) log.push([event.t, `goal: ${goal.text}`])
      }

      for (const { t, sid, kind, call, prompt, name } of rows) {
        let ctx = contexts.get(sid)
        if (ctx === undefined) contexts.set(sid, (ctx = newContext()))
        if (kind === 'prompt') count(promptEvent(ctx, { t, ...prompt }))
        else if (kind === 'tool') count(toolEvent(ctx, { t, ...call }))
        else if (kind === 'command') count(commandEvent(ctx, { t, name }))
        else if (kind === 'alive') touch(ctx, t)
        else if (kind === 'stop' || ctx.aliveAt > 0) count(turnEvent(ctx, { t, isAborted: kind === 'stop' }))
      }

      return { stats, unlocked, ...(isLogged ? { log } : {}) }
    },
  }
}

/** Whether a line can matter, asked before the cost of parsing it. */
export function isRow(line) {
  return MARKS.some(mark => line.includes(mark))
}

/** What a line that can matter holds, one of. */
export const MARKS = ['"type":"user"', '"type":"assistant"', '"type":"queued_command"']
