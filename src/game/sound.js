// Unpitched environmental noise, blade air movement and inharmonic metal
// resonances. No audio samples or network requests.
const events = {
  ui: [0.1, 0.11, 1700, 490, 0.9],
  onset: [0.62, 0.12, 130, 1200, 1.7],
  fly: [0.51, 0.21, 2200, 280, 1.07],
  gust: [0.44, 0.49, 470, 1500, 0.82],
  toss: [0.44, 0.27, 220, 2600, 1.13],
  fall: [0.77, 0.23, 490, 67, 1.1],
  strike: [0.24, 0.68, 1400, 144, 0.46],
  slash: [0.57, 0.5, 1800, 131, 0.87],
  burst: [1.03, 0.42, 94, 2710, 1.56],
  air: [0.32, 0.19, 518, 1321, 1.89],
  roll: [1.85, 0.773, 111, 46, 0.653],
  crack: [0.49, 0.181, 851, 101, 0.39]
}
export class Foley {
  constructor() {
    this.active = true
    this.context = null
    this.quiet = false
    this.level = 0
    this.cache = new Map()
  }
  arm() {
    if (!this.active) return
    try {
      if (!this.context) {
        const ctx = (this.context = new (window.AudioContext || window.webkitAudioContext)())
        const g = (this.gain = ctx.createGain())
        g.gain.setValueAtTime(0.68, ctx.currentTime)
        const comp = ctx.createDynamicsCompressor()
        comp.threshold.value = -13
        comp.ratio.value = 5
        comp.knee.value = 7
        comp.attack.value = 0.005
        comp.release.value = 0.14
        g.connect(comp).connect(ctx.destination)
        this.white = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
        let a = this.white.getChannelData(0)
        for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
        const src = ctx.createBufferSource()
        this.bg = ctx.createGain()
        this.filter = ctx.createBiquadFilter()
        this.filter.type = 'lowpass'
        this.filter.Q.value = 0.56
        this.mood(this.level)
        src.buffer = this.white
        src.loop = true
        src.connect(this.filter).connect(this.bg).connect(g)
        src.start()
      }
      if (this.context.state === 'suspended') this.context.resume().catch(() => {})
    } catch {
      this.active = false
    }
  }
  mood(stage) {
    this.level = stage
    if (!this.bg) return
    this.filter.frequency.setTargetAtTime([285, 2900, 186][stage], this.context.currentTime, 0.53)
    this.bg.gain.setTargetAtTime([0.075, 0.058, 0.068][stage], this.context.currentTime, 0.45)
  }
  set(on) {
    this.active = on
    if (on) this.arm()
    this.silence(this.quiet)
  }
  silence(flag) {
    this.quiet = flag
    if (!this.context) return
    this.gain.gain.setTargetAtTime(this.active && !flag ? 0.68 : 0, this.context.currentTime, 0.029)
  }
  route(node, x, to, start, dur) {
    const p = this.context.createStereoPanner?.()
    if (p) {
      p.pan.setValueAtTime(x, start)
      p.pan.linearRampToValueAtTime(to, start + dur)
      node.connect(p).connect(this.gain)
    } else node.connect(this.gain)
  }
  air(type, x = 0, to = x, wait = 0, vol = 1) {
    const [dur, gain, low, high, q] = events[type]
    const ctx = this.context,
      t = ctx.currentTime + wait
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      env = ctx.createGain()
    src.buffer = this.white
    filter.type = 'bandpass'
    filter.Q.value = q
    filter.frequency.setValueAtTime(low, t)
    filter.frequency.exponentialRampToValueAtTime(high, t + dur)
    const peak =
      type === 'strike'
        ? 0.045
        : type === 'crack'
          ? 0.086
          : type === 'roll'
            ? 0.142
            : type === 'ui'
              ? 0.12
              : 0.39
    env.gain.setValueAtTime(0.0001, t)
    env.gain.linearRampToValueAtTime(gain * vol, t + dur * peak)
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(filter).connect(env)
    this.route(env, x, to, t, dur)
    src.start(t, Math.random(), dur)
  }
  metal(type, pan, amount = 1, wait = 0) {
    const ctx = this.context,
      s = ctx.sampleRate,
      t = ctx.currentTime + wait
    if (!this.cache.has(type)) {
      const sharp = type === 'parry' || type === 'perfect' || type === 'glint',
        heavy = type === 'heavy'
      const life = type === 'perfect' ? 1.27 : sharp ? 0.79 : 0.53
      const buf = ctx.createBuffer(1, Math.floor(s * life), s),
        data = buf.getChannelData(0)
      const modes = sharp ? [1423.2, 2291.3, 3910.8, 6340, 7053] : [427, 647, 1230, 2048, 4218]
      for (let i = 0; i < data.length; i++) {
        const x = i / s
        let sample = 0
        for (let j = 0; j < modes.length; j++) {
          const freq = modes[j] * (type === 'perfect' ? 1.18 : type === 'glint' ? 0.79 : 1)
          const amp = (0.116 * Math.exp((-x * (5 + j * 3)) / life)) / (1 + 0.69 * j)
          sample += Math.sin(6.2831853 * freq * x + Math.exp(-x * 140) * j) * amp
        }
        sample += (Math.random() * 2 - 1) * Math.exp(-132 * x) * 0.39
        if (!sharp)
          sample +=
            0.67 *
            Math.sin(6.28 * ((heavy ? 54 : 83) * x + 1.55 * (1 - Math.exp(-126 * x)))) *
            Math.exp(-x * (heavy ? 15 : 24))
        data[i] = sample * Math.min(1, 1177 * x) * Math.min(1, (life - x) * 70)
      }
      this.cache.set(type, buf)
    }
    const source = ctx.createBufferSource(),
      env = ctx.createGain()
    source.buffer = this.cache.get(type)
    env.gain.value = amount
    source.connect(env)
    this.route(env, pan, pan, t, source.buffer.duration)
    source.start(t)
  }
  event(name, g) {
    if (name === 'home' || name === 'ready' || name === 'arrival') this.mood(g.stage)
    if (!this.active || !this.context || this.quiet) return
    switch (name) {
      case 'button':
        this.air('ui')
        this.metal('glint', 0, 0.26)
        break
      case 'thunder':
        this.air('crack', 0.03, -0.14)
        this.air('roll', 0.01, -0.35, 0.031, 1.221)
        this.air('roll', 0.31, 0.15, 0.231, 0.74)
        this.air('roll', -0.28, 0.36, 0.621, 0.61)
        break
      case 'tell':
        this.air(g.move === 'sweep' ? 'gust' : 'onset', 0.58, 0.34)
        if (g.move === 'sweep') this.metal('heavy', 0.43, 0.88)
        break
      case 'inbound':
        this.air('fly', 0.61, -0.18)
        this.metal('glint', 0.6, 0.46)
        break
      case 'cut':
        this.air('slash', 0.67, -0.55)
        break
      case 'caught':
      case 'stack':
        this.metal(g.perfect ? 'perfect' : 'parry', -0.39, 1.05)
        this.air('strike', -0.4, -0.32, 0, 0.56)
        if (g.perfect) this.metal('glint', 0.29, 0.27, 0.082)
        break
      case 'counter':
        this.air(g.burst ? 'burst' : 'toss', -0.64, 0.48, g.burst ? 0.18 : 0.07)
        if (g.burst) {
          this.air('fly', -0.45, 0.72, 0.44)
          this.air('toss', -0.72, 0.41, 0.61)
        }
        break
      case 'evade':
        this.air('air', -0.63, -0.18)
        break
      case 'rebound':
        this.metal('parry', 0.56, 1.04)
        this.air('gust', 0.61, 0.31)
        break
      case 'fizzle':
        this.air('fall', -0.21, -0.4)
        break
      case 'hurt':
        this.air('strike', -0.31)
        this.metal('thump', -0.43, 1.24)
        break
      case 'hit':
        this.air('strike', 0.45)
        this.metal(g.burst ? 'heavy' : 'thump', 0.52, 1.36)
        if (g.burst || g.perfect) {
          this.metal('thump', 0.32, 0.88, 0.058)
          this.air('fall', 0.55, 0.11, 0.03)
        }
        break
      case 'won':
        this.air('onset', 0, 0.3)
        this.metal('perfect', 0, 0.49, 0.12)
        break
      case 'lost':
        this.air('fall', 0.12, -0.26)
        break
    }
  }
}
