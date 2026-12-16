#!/usr/bin/env node
// The disk half of the history scan, run as a child process so that years of
// transcripts never slow a session down. Prints counts and dates as JSON: no
// prompt, path, command or output leaves this process.
//
//   node core/scan.mjs <claude config dir> [--until <ms>] [--log]

import fs from 'node:fs'
import path from 'node:path'

import { MARKS, newHistory } from './history.mjs'

const [root = '', ...flags] = process.argv.slice(2)
const until = flags.includes('--until') ? Number(flags[flags.indexOf('--until') + 1]) : Date.now()
const history = newHistory({ until, isLogged: flags.includes('--log') })

const MARK_BYTES = MARKS.map(mark => Buffer.from(mark))
const CHUNK = 64 << 20
// Past this a line is a picture or a dump, never a prompt.
const MAX_LINE = 8 << 20

function* transcripts(dir) {
  let entries = []
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) yield* transcripts(full)
    else if (entry.isFile() && entry.name.endsWith('.jsonl')) yield full
  }
}

function feed(line) {
  if (line.length > MAX_LINE || !MARK_BYTES.some(mark => line.includes(mark))) return
  history.line(line.toString('utf8'))
}

/** Reads by chunk, so one huge file costs no more memory than a small one. */
function readFile(file) {
  const fd = fs.openSync(file, 'r')
  try {
    const { size } = fs.fstatSync(fd)
    const chunk = Buffer.allocUnsafe(Math.min(CHUNK, size + 1))
    let rest = Buffer.alloc(0)
    for (let read; (read = fs.readSync(fd, chunk, 0, chunk.length, null)) > 0; ) {
      const bytes = rest.length > 0 ? Buffer.concat([rest, chunk.subarray(0, read)]) : chunk.subarray(0, read)
      let from = 0
      for (let to; (to = bytes.indexOf(10, from)) >= 0; from = to + 1) feed(bytes.subarray(from, to))
      rest = Buffer.from(bytes.subarray(from))
    }
    if (rest.length > 0) feed(rest)
  } finally {
    fs.closeSync(fd)
  }
}

for (const file of transcripts(path.join(root, 'projects'))) {
  history.file()
  try {
    readFile(file)
  } catch {
    // A transcript deleted or locked meanwhile is passed over.
  }
}

process.stdout.write(JSON.stringify(history.finish()))
