let context: AudioContext | null = null
let noiseBuffer: AudioBuffer | null = null

const getContext = () => {
  if (typeof window === 'undefined') return null
  if (!context) {
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioContextClass) return null
    context = new AudioContextClass()
  }
  if (context.state === 'suspended') void context.resume()
  return context
}

const getNoiseBuffer = (ctx: AudioContext) => {
  if (noiseBuffer) return noiseBuffer
  const duration = 3
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let brown = 0
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1
    brown = (brown + white * 0.02) / 1.02
    data[i] = white * 0.72 + brown * 2.4
  }
  noiseBuffer = buffer
  return buffer
}

interface NoiseLayer {
  start: number
  duration: number
  gain: number
  type: BiquadFilterType
  frequency: number
  endFrequency?: number
  q?: number
  pan?: number
  rate?: number
  attack?: number
}

const addNoiseLayer = (ctx: AudioContext, master: GainNode, layer: NoiseLayer) => {
  const source = ctx.createBufferSource()
  source.buffer = getNoiseBuffer(ctx)
  source.playbackRate.value = layer.rate ?? 0.92 + Math.random() * 0.16

  const filter = ctx.createBiquadFilter()
  filter.type = layer.type
  filter.frequency.setValueAtTime(layer.frequency, layer.start)
  if (layer.endFrequency) filter.frequency.exponentialRampToValueAtTime(layer.endFrequency, layer.start + layer.duration)
  filter.Q.value = layer.q ?? 0.7

  const envelope = ctx.createGain()
  const attack = layer.attack ?? Math.min(0.045, layer.duration * 0.25)
  envelope.gain.setValueAtTime(0.0001, layer.start)
  envelope.gain.linearRampToValueAtTime(layer.gain, layer.start + attack)
  envelope.gain.exponentialRampToValueAtTime(0.0001, layer.start + layer.duration)

  const panner = ctx.createStereoPanner()
  panner.pan.value = layer.pan ?? 0

  source.connect(filter)
  filter.connect(envelope)
  envelope.connect(panner)
  panner.connect(master)
  source.start(layer.start, Math.random() * 0.45, layer.duration + 0.04)
}

export const playGrowthSound = (variation = 0) => {
  const ctx = getContext()
  if (!ctx) return
  const now = ctx.currentTime + 0.015
  const master = ctx.createGain()
  master.gain.value = 0.88
  master.connect(ctx.destination)
  const drift = (variation % 5) * 0.012

  addNoiseLayer(ctx, master, { start: now, duration: 0.085, gain: 0.075, type: 'highpass', frequency: 950, q: 0.6, pan: -0.08 })
  addNoiseLayer(ctx, master, { start: now + 0.065, duration: 0.06, gain: 0.045, type: 'bandpass', frequency: 1750, q: 1.1, pan: 0.1 })

  for (let i = 0; i < 8; i++) {
    addNoiseLayer(ctx, master, {
      start: now + 0.11 + i * 0.052 + Math.random() * 0.018,
      duration: 0.035 + Math.random() * 0.045,
      gain: 0.012 + Math.random() * 0.016,
      type: 'lowpass',
      frequency: 320 + Math.random() * 420,
      q: 0.8,
      pan: (Math.random() - 0.5) * 0.5,
      rate: 0.72 + Math.random() * 0.3,
    })
  }

  addNoiseLayer(ctx, master, {
    start: now + 0.22 + drift,
    duration: 1.02,
    gain: 0.038,
    type: 'bandpass',
    frequency: 520,
    endFrequency: 1350,
    q: 0.55,
    pan: -0.04,
    attack: 0.16,
  })

  addNoiseLayer(ctx, master, { start: now + 0.7, duration: 0.34, gain: 0.032, type: 'highpass', frequency: 1650, q: 0.65, pan: -0.42, attack: 0.07 })
  addNoiseLayer(ctx, master, { start: now + 0.96, duration: 0.4, gain: 0.028, type: 'highpass', frequency: 2100, q: 0.6, pan: 0.38, attack: 0.08 })

  addNoiseLayer(ctx, master, {
    start: now + 1.16,
    duration: 0.62,
    gain: 0.03,
    type: 'lowpass',
    frequency: 3400,
    endFrequency: 1750,
    q: 0.5,
    attack: 0.14,
  })
  for (let i = 0; i < 3; i++) {
    addNoiseLayer(ctx, master, {
      start: now + 1.24 + i * 0.12,
      duration: 0.09,
      gain: 0.012,
      type: 'bandpass',
      frequency: 2300 + i * 420,
      q: 0.8,
      pan: (i - 1) * 0.24,
      attack: 0.025,
    })
  }
}
