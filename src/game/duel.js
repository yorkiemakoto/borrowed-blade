// The combat clock is independent of rendering, tracking and DOM time.
// One second in this module is a second of playable time, excluding pauses.
export const chapters = [
  {
    place: '落霞渡',
    rival: '赤翎',
    hp: 6,
    mark: '壹',
    name: '借势',
    message: '等剑入掌，再向右挥出',
    moves: ['single', 'slow', 'single', 'pair', 'fast', 'single', 'pair']
  },
  {
    place: '听雨峡',
    rival: '惊雷',
    hp: 9,
    mark: '贰',
    name: '避锋',
    message: '见到「危」就松手，避开横斩',
    moves: ['single', 'sweep', 'pair', 'fast', 'slow', 'sweep', 'pair', 'single']
  },
  {
    place: '寒月台',
    rival: '霜华',
    hp: 12,
    mark: '叁',
    name: '归一',
    message: '持续格挡可以接住多把飞剑',
    moves: ['triple', 'echo', 'sweep', 'pair', 'slow', 'sweep', 'triple', 'fast', 'echo', 'sweep']
  },
  {
    place: '无尽试炼',
    message: '保留气血连战，每胜三场恢复一点',
    moves: [
      'pair',
      'single',
      'sweep',
      'echo',
      'fast',
      'slow',
      'triple',
      'sweep',
      'fast',
      'pair',
      'echo',
      'single',
      'sweep',
      'triple',
      'fast',
      'single',
      'pair'
    ]
  }
]
export const moves = {
  single: { title: '飞剑', count: 1, prep: 0.68, flight: 1.06 },
  slow: { title: '蓄力剑', count: 1, prep: 1.16, flight: 0.92 },
  fast: { title: '疾剑', count: 1, prep: 0.48, flight: 0.78 },
  pair: { title: '双剑', count: 2, prep: 0.85, flight: 1.02 },
  triple: { title: '三连剑', count: 3, prep: 1, flight: 1.04 },
  echo: { title: '回锋剑', count: 1, prep: 0.88, flight: 1.07 },
  sweep: { title: '横斩', count: 0, prep: 1.38, flight: 0.43 }
}
export const maxLife = 4,
  maxFocus = 4,
  spreadTime = 0.385
const fresh = () => ({
  hits: 0,
  perfect: 0,
  chain: 0,
  longest: 0,
  damage: 0,
  score: 0,
  misses: 0,
  dodges: 0,
  turns: 0,
  seconds: 0,
  bursts: 0
})
export class Duel {
  constructor(signal = () => {}) {
    this.signal = signal
    this.clock = 0
    this.slow = false
    this.air = false
    this.level = 0
    this.paused = false
    this.clear()
    this.state = 'home'
    this.age = 0
    this.duration = Infinity
  }
  clear() {
    this.cleared = 0
    this.previousStage = this.stage
    this.hp = maxLife
    this.other = this.rivalHP
    this.stats = fresh()
    this.focus = 0
    this.turn = 0
    this.rank = ''
    this.echoed = false
    this.restored = false
    this.move = 'single'
    this.swords = 0
    this.power = 0
    this.perfect = false
    this.burst = false
    this.held = false
    this.lastDown = -100
    this.lastUp = -100
    this.buffered = -100
    this.paused = false
    this.allowedExtra = true
    this.caughtAt = -1
    this.sequence = 0
  }
  get terminal() {
    return ['home', 'won', 'lost'].includes(this.state)
  }
  get endless() {
    return this.level === 3
  }
  get stage() {
    return this.endless ? [1, 0, 2][this.cleared % 3] : this.level
  }
  get rivalHP() {
    return this.endless ? Math.min(12, 7 + this.cleared) : chapters[this.stage].hp
  }
  get pace() {
    return this.endless ? Math.max(0.63, 1 - 0.045 * this.cleared - 0.002 * this.turn) : 1
  }
  get active() {
    return !this.terminal
  }
  get progress() {
    return Math.min(1, this.age / this.duration)
  }
  get remaining() {
    return Math.max(0, this.duration - this.age)
  }
  get def() {
    return moves[this.move]
  }
  get total() {
    return this.def.count
  }
  get waiting() {
    return this.state === 'ready'
  }
  get sliding() {
    return this.state === 'caught' || (this.state === 'inbound' && this.remaining <= 0.18)
  }
  enter(mode, t = Infinity) {
    this.state = mode
    this.age = 0
    this.duration = t
    this.sequence++
    this.signal(mode, this)
  }
  home(level = this.level) {
    this.level = level
    this.clear()
    this.enter('home')
  }
  start(level = this.level) {
    this.level = level
    this.clear()
    this.enter('ready')
  }
  pause(flag = true) {
    if (this.terminal || this.paused === flag) return
    this.paused = flag
    this.held = false
    this.buffered = -100
    this.lastDown = -100
    this.lastUp = -100
    this.signal(flag ? 'pause' : 'resume', this)
  }
  guard(on, lag = 0) {
    if (this.paused || this.terminal || this.held === on) return
    this.held = on
    if (on) {
      this.lastDown = this.clock - Math.min(0.115, Math.max(0, lag))
      if (this.state === 'ready') this.next()
    } else {
      this.lastUp = this.clock
      if (this.state === 'caught' && this.swords < this.total) this.allowedExtra = false
    }
    this.signal(on ? 'guard' : 'relax', this)
  }
  next() {
    const c = chapters[this.level]
    const offset = this.endless ? Math.floor(this.turn / c.moves.length) * 5 : 0
    this.move = c.moves[(this.turn + offset) % c.moves.length]
    this.turn++
    this.stats.turns = this.turn
    this.echoed = false
    this.swords = 0
    this.perfect = false
    this.burst = false
    this.power = 0
    this.allowedExtra = true
    this.buffered = -100
    let prep = this.def.prep
    if (this.turn === 1) prep += 0.32
    if (this.move === 'sweep' && this.level === 1 && this.turn === 2) prep += 0.57
    this.enter('tell', prep * this.pace)
  }
  launch() {
    if (this.paused) return false
    if (this.state === 'inbound' && this.remaining <= 0.162) {
      this.buffered = this.clock
      return true
    }
    if (this.state !== 'caught') return false
    if (this.age < 0.078) {
      this.buffered = this.clock
      return true
    }
    this.stats.hits++
    if (this.perfect) this.stats.perfect++
    this.stats.chain++
    this.stats.longest = Math.max(this.stats.longest, this.stats.chain)
    this.power = this.swords * (this.perfect ? 2 : 1)
    this.focus = Math.min(maxFocus, this.focus + (this.perfect ? 2 : 1))
    this.burst = this.focus === maxFocus
    if (this.burst) {
      this.focus = 0
      this.stats.bursts++
      this.power += 2
    }
    this.enter('counter', this.burst ? 1.04 : this.perfect ? 0.665 : 0.54)
    return true
  }
  catchBlade() {
    this.swords = 1
    this.perfect = this.clock - this.lastDown < 0.251
    this.caughtAt = this.clock
    this.allowedExtra = this.held
    this.enter(
      'caught',
      this.turn === 1 && this.level === 0
        ? 4.3
        : (this.air ? 2.17 : 1.74) * this.pace + (this.total - 1) * spreadTime
    )
  }
  loseLife() {
    this.hp = Math.max(0, this.hp - 1)
    this.stats.chain = 0
    this.stats.misses++
    this.focus = Math.max(0, this.focus - 1)
    this.enter('hurt', this.hp ? 0.91 : 1.25)
  }
  land() {
    // A non-perfect counter to a named return stroke can be reflected once.
    if (this.move === 'echo' && !this.echoed && !this.perfect && !this.burst) {
      this.echoed = true
      this.swords = 0
      this.buffered = -100
      this.power = 0
      this.enter('rebound', 0.68)
      return
    }
    const damage = Math.min(this.other, this.power)
    this.other -= damage
    this.stats.damage += damage
    this.stats.score += damage * 100 + this.stats.chain * 15 + (this.perfect ? 75 : 0)
    this.enter('hit', this.other ? (this.burst ? 1.21 : 0.84) : 1.5)
  }
  finish() {
    if (this.other > 0 && this.hp > 0) {
      this.next()
      return
    }
    if (this.endless && this.other <= 0) {
      this.previousStage = this.stage
      this.cleared++
      this.restored = this.hp < maxLife && this.cleared % 3 === 0
      if (this.restored) this.hp++
      this.stats.score += 250
      this.other = this.rivalHP
      this.echoed = false
      this.enter('arrival', 1.31)
      return
    }
    if (this.other <= 0) {
      this.stats.score += this.hp * 75
      this.rank = this.hp === maxLife && !this.stats.misses ? '无伤' : this.hp >= 3 ? '从容' : '险胜'
      this.enter('won')
    } else this.enter('lost')
  }
  update(dt) {
    if (this.paused) return 0
    if (!Number.isFinite(dt) || dt <= 0) return 0
    dt = Math.min(dt, 0.1) * (this.slow && this.active ? 0.78 : 1)
    this.clock += dt
    this.age += dt
    if (this.terminal || this.waiting) return dt
    this.stats.seconds += dt
    if (this.state === 'caught') {
      if (this.age >= 0.08 && this.buffered > this.caughtAt - 0.25) {
        this.launch()
        return dt
      }
      if (
        this.swords < this.total &&
        this.allowedExtra &&
        this.held &&
        this.age >= this.swords * spreadTime
      ) {
        this.swords++
        this.signal('stack', this)
      }
    }
    if (this.age + 1e-7 < this.duration) return dt
    switch (this.state) {
      case 'tell': {
        const len =
          this.def.flight * (this.level === 2 ? 0.89 : this.pace) +
          (this.turn === 1 && this.level === 0 ? 0.23 : 0)
        this.enter(this.move === 'sweep' ? 'cut' : 'inbound', len)
        break
      }
      case 'cut':
        if (!this.held) {
          this.stats.dodges++
          this.stats.score += 75
          this.enter('evade', 0.78)
        } else if (this.age > this.duration + (this.air ? 0.13 : 0.055)) this.loseLife()
        break
      case 'inbound': {
        const grace = this.air ? 0.155 : 0.092
        if (
          this.held ||
          this.clock - this.lastUp < 0.088 ||
          (this.clock - this.buffered < 0.2 && this.clock - this.lastUp < 0.24)
        )
          this.catchBlade()
        else if (this.age > this.duration + grace) this.loseLife()
        break
      }
      case 'caught':
        if (this.endless) {
          this.loseLife()
          break
        }
        this.stats.chain = 0
        this.stats.misses++
        this.enter('fizzle', 0.85)
        break
      case 'arrival':
        this.next()
        break
      case 'rebound':
        this.enter('inbound', Math.max(0.58, 0.83 * this.pace))
        break
      case 'counter':
        this.land()
        break
      case 'fizzle':
      case 'hit':
      case 'hurt':
      case 'evade':
        this.finish()
        break
    }
    return dt
  }
}
