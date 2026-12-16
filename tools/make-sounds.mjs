#!/usr/bin/env node
// Writes sounds/<style>/<tone>.wav from scratch, in D major, for four styles:
// bells, marimba, arcade and minimal. Rerun after changing a score:
// node tools/make-sounds.mjs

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

/** The same score, as a marimba is the warmer bells: */
let rand = 1
const noise = () => ((rand = (rand * 16807) % 2147483647) / 2147483647) * 2 - 1

/** A wooden bar an octave down: tuned overtones that die fast, and the mallet's knock. */
function mallet(out, { at, note, gain = 1, ring = 0.9 }) {
  const f = hz(note - 12)
  const partials = [
    [1, 1, 0.5],
    [3.93, 0.22, 0.1],
    [9.3, 0.06, 0.035],
  ]
  const from = Math.round(at * RATE)
  for (let i = 0; i + from < out.length && i < ring * 2.5 * RATE; i++) {
    const t = i / RATE
    const attack = Math.min(1, t / 0.0015)
    let sum = noise() * 0.12 * Math.exp(-t / 0.004)
    for (const [ratio, level, life] of partials) {
      if (f * ratio < RATE / 2.2) sum += level * Math.exp(-t / (ring * life)) * Math.sin(2 * Math.PI * f * ratio * t)
    }
    out[from + i] += sum * attack * gain
  }
}

/** A chip's note: a pulse, or a triangle for the bass, held then let go. */
function chip(out, { at, note, length = 0.08, gain = 1, duty = 0.5, isBass = false }) {
  const f = hz(note)
  const from = Math.round(at * RATE)
  const release = 0.04
  for (let i = 0; i + from < out.length && i < (length + release) * RATE; i++) {
    const t = i / RATE
    const phase = (f * t) % 1
    const wave = isBass ? 4 * Math.abs(phase - 0.5) - 1 : phase < duty ? 1 : -1
    const shape = Math.min(1, t / 0.002) * (t < length ? Math.exp(-t / (length * 3)) : Math.exp(-length / (length * 3)) * (1 - (t - length) / release))
    out[from + i] += wave * shape * gain * 0.35
  }
}

/** A soft sine blip: there and gone. */
function blip(out, { at, note, gain = 1, life = 0.15 }) {
  const f = hz(note)
  const from = Math.round(at * RATE)
  for (let i = 0; i + from < out.length && i < life * 6 * RATE; i++) {
    const t = i / RATE
    const shape = Math.min(1, t / 0.006) * Math.exp(-t / life)
    out[from + i] += (Math.sin(2 * Math.PI * f * t) + 0.12 * Math.sin(4 * Math.PI * f * t)) * shape * gain
  }
}

/** Soft detuned sines under the bells, for the bigger wins. */
function padWith(out, { at, notes, gain, length }) {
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

/** One pole, to take the fizz off square waves. */
function soften(samples, cutoff) {
  const k = 1 - Math.exp((-2 * Math.PI * cutoff) / RATE)
  let low = 0
  return samples.map(x => (low += k * (x - low)))
}

let style = 'bells'
/** How loud a style peaks: square waves sound louder than bells at the same peak. */
let level = 0.5

function saveAs(name, seconds, wet, score, cutoff) {
  const dry = new Float64Array(Math.round(seconds * RATE))
  score(dry)
  const mix = room(cutoff === undefined ? dry : soften(dry, cutoff), wet)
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
    data.writeInt16LE(Math.round((x / peak) * tail * level * 32767), 44 + i * 2)
  })
  const folder = new URL(`../sounds/${style}/`, import.meta.url)
  fs.mkdirSync(folder, { recursive: true })
  fs.writeFileSync(new URL(`${name}.wav`, folder), data)
}

const D = 74 // D5

/** Bells and marimba play one score; the marimba's room is smaller, its pads quieter. */
function struck(voice, roomy, padded) {
  const pad = (out, options) => padWith(out, { ...options, gain: options.gain * padded })
  const save = (name, seconds, wet, score) => saveAs(name, seconds, wet * roomy, score)

  save('goal', 0.8, 0.5, out => {
    voice(out, { at: 0, note: D + 7, gain: 0.7, ring: 0.5, bright: 0.25 })
    voice(out, { at: 0.09, note: D + 12, gain: 0.8, ring: 0.6, bright: 0.25 })
  })
  save('bronze', 1.2, 0.6, out => {
    ;[0, 4, 9].forEach((step, i) => voice(out, { at: i * 0.085, note: D + step, gain: 0.7 + i * 0.15, ring: 0.7, bright: 0.4 }))
  })
  save('silver', 1.5, 0.75, out => {
    ;[0, 4, 7, 12].forEach((step, i) => voice(out, { at: i * 0.08, note: D + step, gain: 0.65 + i * 0.12, ring: 0.85, bright: 0.55 }))
    voice(out, { at: 0.24, note: D + 19, gain: 0.28, ring: 0.9, bright: 0.6 })
  })
  save('gold', 2.3, 0.9, out => {
    ;[-5, 0, 4, 7, 12].forEach((step, i) => voice(out, { at: i * 0.075, note: D + step, gain: 0.6 + i * 0.1, ring: 1.1, bright: 0.6 }))
    ;[12, 16, 19].forEach(step => voice(out, { at: 0.46, note: D + step, gain: 0.5, ring: 1.4, bright: 0.5 }))
    pad(out, { at: 0.3, notes: [D - 24, D - 12, D - 5], gain: 0.07, length: 1.9 })
  })
  save('prism', 3.1, 1, out => {
    ;[-12, -5, 0, 4, 7, 12, 16, 19].forEach((step, i) => voice(out, { at: i * 0.07, note: D + step, gain: 0.5 + i * 0.06, ring: 1.3, bright: 0.65 }))
    ;[0, 7, 12, 16, 24].forEach(step => voice(out, { at: 0.66, note: D + step, gain: 0.42, ring: 1.8, bright: 0.5 }))
    ;[28, 31, 24, 36].forEach((step, i) => voice(out, { at: 1.05 + i * 0.11, note: D + step, gain: 0.13, ring: 0.8, bright: 0.3 }))
    pad(out, { at: 0.4, notes: [D - 24, D - 12, D - 5, D + 4], gain: 0.08, length: 2.6 })
  })
  // Lower and slower than prism: a gong under the bells, for the rarest of all.
  save('obsidian', 4.2, 1, out => {
    ;[-24, -17, -12].forEach((step, i) => voice(out, { at: i * 0.02, note: D + step, gain: 0.55, ring: 2.6, bright: 0.25 }))
    ;[-12, -5, 0, 4, 7, 12, 16, 19, 24].forEach((step, i) => voice(out, { at: 0.35 + i * 0.075, note: D + step, gain: 0.45 + i * 0.05, ring: 1.4, bright: 0.6 }))
    ;[0, 7, 12, 16, 24].forEach(step => voice(out, { at: 1.1, note: D + step, gain: 0.45, ring: 2.2, bright: 0.45 }))
    pad(out, { at: 0.5, notes: [D - 29, D - 24, D - 17, D - 12, D - 8], gain: 0.07, length: 3.5 })
  })
  // The history reveal: a handful of medals tipped out, then the chord.
  save('reveal', 3.3, 1, out => {
    const tray = [0, 7, 4, 12, 9, 16, 12, 19, 16, 24, 19, 28]
    tray.forEach((step, i) => voice(out, { at: 0.95 * (i / tray.length) ** 0.8, note: D + step, gain: 0.28 + i * 0.025, ring: 0.6, bright: 0.55 }))
    ;[-12, 0, 7, 12, 16].forEach(step => voice(out, { at: 1.08, note: D + step, gain: 0.5, ring: 1.7, bright: 0.5 }))
    pad(out, { at: 0.8, notes: [D - 24, D - 12, D - 5, D + 4], gain: 0.08, length: 2.4 })
  })
}

const save = saveAs

style = 'bells'
struck(strike, 1, 1)
style = 'marimba'
struck(mallet, 0.45, 0.6)

// Arcade: square waves over a triangle bass, the fanfare growing with the tier.
style = 'arcade'
level = 0.3
const fizz = 7000
const run = (out, steps, { at = 0, gap = 0.055, length = 0.06, last = 0.3, duty = 0.5, gain = 0.8 } = {}) =>
  steps.forEach((step, i) => chip(out, { at: at + i * gap, note: D + step, length: i === steps.length - 1 ? last : length, duty, gain }))
const chord = (out, steps, { at, length, gain = 0.45, duty = 0.25 }) => steps.forEach(step => chip(out, { at, note: D + step, length, gain, duty }))
const bass = (out, steps, { at = 0, gap = 0.12, length = 0.5 } = {}) =>
  steps.forEach((step, i) => chip(out, { at: at + i * gap, note: D + step, length: i === steps.length - 1 ? length : gap, gain: 1, isBass: true }))
save('goal', 0.6, 0.15, out => run(out, [7, 12], { gap: 0.07, length: 0.06, last: 0.28 }), fizz)
save('bronze', 0.8, 0.15, out => run(out, [0, 4, 7, 12], { last: 0.32 }), fizz)
save('silver', 1, 0.18, out => {
  run(out, [0, 4, 7, 12, 16], { gap: 0.05, last: 0.4, duty: 0.25 })
  chord(out, [12], { at: 0.2, length: 0.4, gain: 0.3, duty: 0.5 })
}, fizz)
save('gold', 1.4, 0.2, out => {
  run(out, [7, 7, 7], { gap: 0.09, length: 0.05, last: 0.05 })
  chord(out, [12, 16, 19], { at: 0.3, length: 0.6, gain: 0.5, duty: 0.5 })
  bass(out, [-12], { at: 0.3, length: 0.6 })
}, fizz)
save('prism', 2, 0.22, out => {
  run(out, [0, 4, 7, 12, 16, 19, 24], { gap: 0.045, length: 0.045, last: 0.045, duty: 0.25 })
  chord(out, [12, 16, 19, 24], { at: 0.36, length: 0.25, gain: 0.45 })
  chord(out, [14, 19, 23, 26], { at: 0.64, length: 0.2, gain: 0.4 })
  chord(out, [16, 19, 24, 28], { at: 0.88, length: 0.8, gain: 0.5 })
  bass(out, [-12, -10, -8], { at: 0.36, gap: 0.27, length: 0.8 })
}, fizz)
save('obsidian', 2.8, 0.25, out => {
  bass(out, [-12, -17, -24], { gap: 0.14, length: 0.5 })
  run(out, [0, 4, 7, 12, 16, 19, 24, 28], { at: 0.62, gap: 0.045, length: 0.045, last: 0.045, duty: 0.25 })
  chord(out, [12, 16, 19, 24], { at: 1.02, length: 0.22, gain: 0.45 })
  chord(out, [16, 19, 24, 28, 31], { at: 1.3, length: 1, gain: 0.5 })
  bass(out, [-12, -24], { at: 1.02, gap: 0.28, length: 1 })
}, fizz)
save('reveal', 2.2, 0.2, out => {
  const tray = [7, 12, 4, 12, 9, 16, 12, 19, 16, 24]
  tray.forEach((step, i) => chip(out, { at: 0.8 * (i / tray.length) ** 0.85, note: D + step, length: 0.05, gain: 0.5 + i * 0.03, duty: 0.25 }))
  chord(out, [12, 16, 19, 24], { at: 0.92, length: 0.9, gain: 0.5 })
  bass(out, [-12], { at: 0.92, length: 0.9 })
}, fizz)

// Minimal: soft blips, a note more for each tier.
style = 'minimal'
level = 0.5
const steps = (out, notes, { at = 0, gap = 0.085, gain = 0.7, life = 0.14 } = {}) =>
  notes.forEach((step, i) => blip(out, { at: at + i * gap, note: D + step, gain, life }))
save('goal', 0.6, 0.3, out => steps(out, [12], { life: 0.11 }))
save('bronze', 0.7, 0.3, out => steps(out, [0, 7]))
save('silver', 0.8, 0.3, out => steps(out, [0, 4, 7]))
save('gold', 1.4, 0.35, out => {
  steps(out, [0, 4, 7, 12])
  steps(out, [12, 16, 19], { at: 0.36, gap: 0, gain: 0.3, life: 0.4 })
})
save('prism', 1.7, 0.4, out => {
  steps(out, [0, 4, 7, 12, 16], { gap: 0.075 })
  steps(out, [12, 16, 19, 24], { at: 0.4, gap: 0, gain: 0.3, life: 0.5 })
})
save('obsidian', 2.2, 0.45, out => {
  steps(out, [-12], { gain: 0.9, life: 0.5 })
  steps(out, [0, 4, 7, 12, 16, 19], { at: 0.3, gap: 0.075 })
  steps(out, [12, 16, 19, 24], { at: 0.78, gap: 0, gain: 0.3, life: 0.65 })
})
save('reveal', 1.8, 0.4, out => {
  steps(out, [0, 7, 4, 12, 9, 16, 12, 19], { gap: 0.06, gain: 0.5, life: 0.1 })
  steps(out, [12, 16, 19, 24], { at: 0.55, gap: 0, gain: 0.3, life: 0.55 })
})
