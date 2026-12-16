#!/usr/bin/env node
// Writes sounds/*.wav from scratch: struck bells in D major pentatonic, with a
// small room around them. Rerun after changing a score: node tools/make-sounds.mjs

import fs from 'node:fs'

const RATE = 44100
const hz = note => 440 * 2 ** ((note - 69) / 12)

/** A struck bar: a few stretched partials that die at their own speeds. */
function strike(out, { at, note, gain = 1, ring = 0.9, bright = 0.5 }) {
  const f = hz(note)
  const partials = [
    [1, 1, 1],
    [2.003, 0.34 * bright + 0.08, 0.62],
    [3.98, 0.3 * bright, 0.34],
    [6.1, 0.16 * bright, 0.18],
    [9.2, 0.07 * bright, 0.09],
  ]
  const from = Math.round(at * RATE)
  for (let i = 0; i + from < out.length && i < ring * 4 * RATE; i++) {
    const t = i / RATE
    const attack = Math.min(1, t / 0.0035)
    let sum = 0
    for (const [ratio, level, life] of partials) {
      if (f * ratio < RATE / 2.2) sum += level * Math.exp(-t / (ring * life * 0.42)) * Math.sin(2 * Math.PI * f * ratio * t)
    }
    out[from + i] += sum * attack * gain
  }
}

/** Soft detuned sines under the bells, for the bigger wins. */
function pad(out, { at, notes, gain, length }) {
  const from = Math.round(at * RATE)
  const count = Math.min(out.length - from, Math.round(length * RATE))
  for (const note of notes) {
    for (const drift of [-0.06, 0.05]) {
      const f = hz(note + drift)
      for (let i = 0; i < count; i++) {
        const shape = Math.sin((Math.PI * i) / count) ** 1.4
        out[from + i] += Math.sin((2 * Math.PI * f * i) / RATE) * shape * gain
      }
    }
  }
}

function room(dry, wet) {
  const out = Float64Array.from(dry)
  for (const [ms, feedback] of [[29.7, 0.71], [37.1, 0.69], [41.1, 0.67], [43.7, 0.65]]) {
    const delay = Math.round((ms / 1000) * RATE)
    const line = new Float64Array(dry.length)
    let low = 0
    for (let i = 0; i < dry.length; i++) {
      low += 0.35 * ((i >= delay ? line[i - delay] : 0) - low)
      line[i] = dry[i] + low * feedback
      if (i >= delay) out[i] += line[i - delay] * wet * 0.25
    }
  }
  return out
}

function save(name, seconds, wet, score) {
  const dry = new Float64Array(Math.round(seconds * RATE))
  score(dry)
  const mix = room(dry, wet)
  const peak = mix.reduce((top, x) => Math.max(top, Math.abs(x)), 0)
  const fade = 0.12 * RATE
  const data = Buffer.alloc(44 + mix.length * 2)
  data.write('RIFF', 0)
  data.writeUInt32LE(36 + mix.length * 2, 4)
  data.write('WAVEfmt ', 8)
  data.writeUInt32LE(16, 16)
  data.writeUInt16LE(1, 20)
  data.writeUInt16LE(1, 22)
  data.writeUInt32LE(RATE, 24)
  data.writeUInt32LE(RATE * 2, 28)
  data.writeUInt16LE(2, 32)
  data.writeUInt16LE(16, 34)
  data.write('data', 36)
  data.writeUInt32LE(mix.length * 2, 40)
  mix.forEach((x, i) => {
    const tail = Math.min(1, (mix.length - i) / fade)
    data.writeInt16LE(Math.round((x / peak) * tail * 0.5 * 32767), 44 + i * 2)
  })
  fs.writeFileSync(new URL(`../sounds/${name}.wav`, import.meta.url), data)
}

const D = 74 // D5

save('goal', 0.8, 0.5, out => {
  strike(out, { at: 0, note: D + 7, gain: 0.7, ring: 0.5, bright: 0.25 })
  strike(out, { at: 0.09, note: D + 12, gain: 0.8, ring: 0.6, bright: 0.25 })
})
save('bronze', 1.2, 0.6, out => {
  ;[0, 4, 9].forEach((step, i) => strike(out, { at: i * 0.085, note: D + step, gain: 0.7 + i * 0.15, ring: 0.7, bright: 0.4 }))
})
save('silver', 1.5, 0.75, out => {
  ;[0, 4, 7, 12].forEach((step, i) => strike(out, { at: i * 0.08, note: D + step, gain: 0.65 + i * 0.12, ring: 0.85, bright: 0.55 }))
  strike(out, { at: 0.24, note: D + 19, gain: 0.28, ring: 0.9, bright: 0.6 })
})
save('gold', 2.3, 0.9, out => {
  ;[-5, 0, 4, 7, 12].forEach((step, i) => strike(out, { at: i * 0.075, note: D + step, gain: 0.6 + i * 0.1, ring: 1.1, bright: 0.6 }))
  ;[12, 16, 19].forEach(step => strike(out, { at: 0.46, note: D + step, gain: 0.5, ring: 1.4, bright: 0.5 }))
  pad(out, { at: 0.3, notes: [D - 24, D - 12, D - 5], gain: 0.07, length: 1.9 })
})
save('prism', 3.1, 1, out => {
  ;[-12, -5, 0, 4, 7, 12, 16, 19].forEach((step, i) => strike(out, { at: i * 0.07, note: D + step, gain: 0.5 + i * 0.06, ring: 1.3, bright: 0.65 }))
  ;[0, 7, 12, 16, 24].forEach(step => strike(out, { at: 0.66, note: D + step, gain: 0.42, ring: 1.8, bright: 0.5 }))
  ;[28, 31, 24, 36].forEach((step, i) => strike(out, { at: 1.05 + i * 0.11, note: D + step, gain: 0.13, ring: 0.8, bright: 0.3 }))
  pad(out, { at: 0.4, notes: [D - 24, D - 12, D - 5, D + 4], gain: 0.08, length: 2.6 })
})
// Lower and slower than prism: a gong under the bells, for the rarest of all.
save('obsidian', 4.2, 1, out => {
  ;[-24, -17, -12].forEach((step, i) => strike(out, { at: i * 0.02, note: D + step, gain: 0.55, ring: 2.6, bright: 0.25 }))
  ;[-12, -5, 0, 4, 7, 12, 16, 19, 24].forEach((step, i) => strike(out, { at: 0.35 + i * 0.075, note: D + step, gain: 0.45 + i * 0.05, ring: 1.4, bright: 0.6 }))
  ;[0, 7, 12, 16, 24].forEach(step => strike(out, { at: 1.1, note: D + step, gain: 0.45, ring: 2.2, bright: 0.45 }))
  pad(out, { at: 0.5, notes: [D - 29, D - 24, D - 17, D - 12, D - 8], gain: 0.07, length: 3.5 })
})
// The history reveal: a handful of medals tipped out, then the chord.
save('reveal', 3.3, 1, out => {
  const tray = [0, 7, 4, 12, 9, 16, 12, 19, 16, 24, 19, 28]
  tray.forEach((step, i) => strike(out, { at: 0.95 * (i / tray.length) ** 0.8, note: D + step, gain: 0.28 + i * 0.025, ring: 0.6, bright: 0.55 }))
  ;[-12, 0, 7, 12, 16].forEach(step => strike(out, { at: 1.08, note: D + step, gain: 0.5, ring: 1.7, bright: 0.5 }))
  pad(out, { at: 0.8, notes: [D - 24, D - 12, D - 5, D + 4], gain: 0.08, length: 2.4 })
})
