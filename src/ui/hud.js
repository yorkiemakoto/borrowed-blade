import { initIcons, icon } from './icons.js'
import { chapters, maxFocus, maxLife } from '../game/duel.js'
import { Vector3 } from 'three'

export const $ = (id) => document.getElementById(id)
const one = (query, scope = document) => scope.querySelector(query)
const act = (name, where = document) => one('[data-act="' + name + '"]', where)
const text = (target, txt) => {
  if (target.textContent !== txt) target.textContent = txt
}
const write = (id, txt) => text($(id), txt)
const show = (el, b) => {
  el.hidden = !b
}
const digits = ['一', '二', '三']
const stamp = (i) => (i === 3 ? '挑战' : '第' + digits[i] + '境')
const storageKey = 'jiejian:v1'
const load = () => {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || '{}')
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {}
    if (typeof data.settings !== 'object' || Array.isArray(data.settings)) delete data.settings
    return data
  } catch {
    return {}
  }
}
const store = (obj) => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(obj))
  } catch {}
}
const score = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
function pips(el, max, value, reverse = false) {
  if (el.children.length !== max) {
    el.replaceChildren(...Array.from({ length: max }, () => document.createElement('i')))
  }
  for (let i = 0; i < max; i++)
    el.children[i].className = reverse ? (i < value ? 'lit' : '') : i < value ? '' : 'empty'
}
function cueFor(d) {
  let air = d.air,
    block = air ? '张掌接剑' : '按住接剑',
    throwIt = air ? '向右挥手' : '向右划出'
  const guard = air ? '保持张掌' : '保持按住',
    release = air ? '收掌避锋' : '松手避锋'
  const early = d.turn <= 1 && d.level === 0
  const slow = d.move === 'slow'
  const count = d.swords
  const max = d.total
  const multi = count > 1,
    combo = d.perfect ? '完美格挡' : multi ? '接住了 ' + count + ' 把剑' : '接住了'
  const title = d.def.title
  const returning = air ? '剑停住后，向右挥手' : '剑停住后，向右划或按 →'
  if (d.state === 'ready')
    return [
      block,
      air ? '掌心朝向镜头，手放在画面中央' : '按住画面任意位置或空格键',
      chapters[d.level].message
    ]
  if (d.state === 'arrival')
    return [
      chapters[d.stage].rival + ' 应战',
      d.restored ? '气血恢复一点' : '气血保留，准备再战',
      '第 ' + (d.cleared + 1) + ' 场',
      'gold'
    ]
  if (d.state === 'rebound') return ['对手弹回了飞剑', d.held ? guard : '立即' + block, '回锋', 'warn']
  if (d.state === 'tell' || d.state === 'cut' || d.state === 'inbound') {
    if (d.move === 'sweep')
      return [
        d.held ? release : '准备闪避',
        air ? '收起手掌，等横斩过去' : '松开按键和屏幕，等横斩过去',
        '横斩',
        'warn'
      ]
    if (d.move === 'echo')
      return [
        d.held ? guard : block,
        d.echoed ? '再反击一次就能破招' : '完美反击可以直接破招',
        d.echoed ? '回锋 · 再接' : '回锋剑',
        d.held ? 'jade' : ''
      ]
    const late = d.state === 'inbound' && d.remaining < 0.253
    if (d.held)
      return [
        max > 1 ? '连剑将至' : guard,
        early ? returning : max > 1 ? '保持格挡，可以多接几把剑' : returning,
        slow ? '对手正在蓄力' : '',
        'jade'
      ]
    return [block, late ? '此刻接剑，伤害翻倍' : '最后 0.25 秒接剑，反击伤害翻倍', title, late ? 'gold' : '']
  }
  if (d.state === 'caught') {
    if (d.allowedExtra && count < max && d.held)
      return [
        '继续接剑',
        '也可提前向右' + (air ? '挥手' : '划出') + '反击',
        count + ' / ' + max + '　' + combo,
        'jade'
      ]
    return [
      throwIt,
      d.perfect ? '反击伤害翻倍' : air ? '向自己的右侧轻挥' : '可松手再划，也可按 → 键',
      d.perfect && multi ? '完美格挡 · ' + count + ' 剑' : combo,
      d.perfect ? 'gold' : 'jade'
    ]
  }
  if (d.state === 'counter')
    return [
      d.burst ? '万剑归宗' : d.perfect ? '借势破招' : '反击',
      d.burst ? '剑意已满，追加伤害' : '',
      '',
      d.burst || d.perfect ? 'gold' : 'jade'
    ]
  if (d.state === 'hit')
    return [
      d.other === 0 ? '破阵' : d.burst ? '剑阵命中' : '命中  −' + d.power,
      d.other === 0 ? '' : d.burst ? '剑意迸发' : d.perfect ? '完美反击' : '准备接下一剑',
      '',
      d.perfect || d.burst ? 'gold' : 'jade'
    ]
  if (d.state === 'hurt')
    return [
      d.swords ? '反击超时  −1' : '中剑  −1',
      d.swords
        ? '接剑后及时' + throwIt
        : d.move === 'sweep'
          ? '横斩时要' + release
          : air
            ? '试试提前张掌'
            : '试试提前按住',
      '',
      'warn'
    ]
  if (d.state === 'evade') return ['避开了', '准备接剑', '', 'jade']
  if (d.state === 'fizzle') return ['剑气散去', '接剑后及时' + throwIt]
  return ['', '']
}

export class HUD {
  constructor(ctx, d) {
    this.ctx = ctx
    this.d = d
    this.saves = load()
    this.panel = $('panel')
    this.settings = this.saves.settings || {}
    this.announce = 0
    this.mode = null
    this.cameraMode = 'off'
    this.lastCue = ''
    this.screenButton = act('screen')
    this.damageAnim = 0
    initIcons()
    this.screenButton.hidden = !document.fullscreenEnabled
    document.addEventListener('fullscreenchange', () => {
      icon(this.screenButton, document.fullscreenElement ? 'shrink' : 'screen')
      this.screenButton.setAttribute('aria-label', document.fullscreenElement ? '退出全屏' : '进入全屏')
    })
    this.setAudio(this.settings.sound !== false)
    d.slow = !!this.settings.slow
    ctx.reduce = this.settings.reduce ?? matchMedia('(prefers-reduced-motion: reduce)').matches
    $('slow').checked = d.slow
    $('reduce').checked = ctx.reduce
  }
  setAudio(on) {
    $('sound').checked = on
    const b = act('sound')
    icon(b, on ? 'sound' : 'mute')
    b.setAttribute('aria-label', on ? '关闭音效' : '开启音效')
    this.settings.sound = on
  }
  save() {
    this.saves.settings = this.settings
    store(this.saves)
  }
  refresh() {
    const d = this.d,
      l = d.level,
      c = chapters[l],
      home = d.state === 'home',
      terminal = d.terminal && !home
    const g = $('game')
    g.dataset.level = d.stage
    g.dataset.state = d.state
    g.classList.toggle('playing', d.active)
    g.classList.toggle('finished', terminal)
    g.classList.toggle('danger', (d.state === 'tell' || d.state === 'cut') && d.move === 'sweep')
    g.classList.toggle('wounded', d.state === 'hurt')
    show($('front'), home)
    show($('ends'), terminal)
    show($('fight'), d.active)
    show(act('pause'), d.active)
    show(act('help'), !d.active)
    show(act('sound'), !d.active)
    show(act('options'), !d.active)
    show(this.screenButton, !d.active && document.fullscreenEnabled)
    write('level-mark', stamp(l))
    write('place', c.place)
    show($('stage-win'), !d.endless && !!this.saves['win' + l])
    write('round-name', d.endless ? '第 ' + (d.cleared + 1) + ' 场' : c.place)
    write('round-no', d.endless ? score(d.stats.score) + ' 分' : stamp(l))
    write('foe', chapters[d.stage].rival)
    write('foe-health', d.other + ' / ' + d.rivalHP)
    write('enemy-move', ['tell', 'inbound', 'cut'].includes(d.state) ? d.def.title : '')
    pips($('life'), maxLife, d.hp)
    pips($('foe-life'), d.rivalHP, d.other)
    pips($('charge-pips'), maxFocus, d.focus, true)
    show($('chain'), d.stats.chain >= 2)
    text(one('b', $('chain')), String(d.stats.chain))
    show($('danger'), d.move === 'sweep' && (d.state === 'tell' || d.state === 'cut'))
    if (terminal) this.result()
    if (home)
      write(
        'entry-hint',
        d.air
          ? '向镜头张掌，开始对决'
          : d.endless
            ? '连续迎战　 · 　最高 ' + score(this.saves.win3 || 0) + ' 分'
            : '按住接剑　 · 　向右划出反击'
      )
    this.lastCue = ''
  }
  event(name, d) {
    if (name === 'hit' || name === 'hurt') {
      const p = new Vector3(),
        hero = name === 'hurt'
      p.set(hero ? -2.34 : 2.3, 1.96, 0.14).project(this.ctx.camera)
      const el = $('damage')
      el.style.left = Math.max(12, Math.min(88, (p.x + 1) * 50)) + '%'
      el.style.top = Math.max(25, (1 - p.y) * 50) + '%'
      el.dataset.team = hero ? 'you' : 'them'
      text(el, hero ? '−1' : '−' + d.power)
      el.classList.remove('pop')
      void el.offsetWidth
      el.classList.add('pop')
    }
    if (name === 'won' || (d.endless && name === 'lost')) {
      const k = 'win' + d.level,
        old = Number(this.saves[k]) || 0
      this.saves[k] = Math.max(old, d.stats.score)
      this.record = d.stats.score > old
      this.save()
    }
    if (name === 'home' || name === 'ready') $('damage').classList.remove('pop')
    this.refresh()
    this.update()
  }
  update() {
    const d = this.d
    if (!d.active) return
    const flight = d.state === 'inbound',
      locking = d.state === 'caught',
      danger = d.move === 'sweep' && (d.state === 'tell' || d.state === 'cut')
    const marker =
      d.sequence + '-' + d.swords + '-' + d.held + '-' + d.air + '-' + (flight && d.remaining < 0.253)
    if (marker !== this.lastCue) {
      this.lastCue = marker
      const [action, description, tag, tone] = cueFor(d)
      write('cue', action)
      write('tip', description || '')
      write('tag', tag || '')
      show($('tag'), !!tag)
      show($('motion'), locking && (!d.allowedExtra || d.swords === d.total))
      $('prompt').dataset.tone = tone || ''
      show($('timer'), locking || flight || danger)
      show(one('em', $('timer')), flight)
      if (flight) one('em', $('timer')).style.width = 25 / d.duration + '%'
    }
    if (flight || locking || danger) {
      let progress = 1 - d.progress
      if (danger) progress = d.state === 'tell' ? (1 - d.progress) * 0.77 + 0.23 : (1 - d.progress) * 0.23
      one('i', $('timer')).style.transform = 'scaleX(' + progress.toFixed(4) + ')'
    }
  }
  result() {
    const d = this.d,
      win = d.state === 'won',
      s = d.stats,
      last = d.level === 2
    write(
      'result-label',
      d.endless ? '无尽试炼　·　击败 ' + d.cleared + ' 人' : stamp(d.level) + '　' + chapters[d.level].place
    )
    write('result-title', win ? '胜' : '败')
    write('result-rank', win ? d.rank : '再战')
    write('record', win || d.endless ? (this.record ? '新纪录　' : '得分　') + score(s.score) : '再接再厉')
    write(
      'result-detail',
      '完美反击 ' + s.perfect + '　 · 　最高连击 ' + s.longest + '　 · 　闪避 ' + s.dodges
    )
    const adv = act('advance')
    text(one('b', adv), !win ? '重新挑战' : last ? '无尽试炼' : '前往' + chapters[d.level + 1].place)
    show(act('retry', $('ends')), win)
  }
  open(mode) {
    const paused = mode === 'pause',
      camera = mode === 'camera',
      options = mode === 'options'
    this.mode = mode
    write('dialog-title', paused ? '暂停对决' : options ? '游戏设置' : camera ? '隔空手势' : '剑招说明')
    show($('explain'), mode === 'help')
    show($('settings'), paused || options)
    for (const el of $('settings').querySelectorAll('.setting-action')) show(el, paused)
    show($('cam-intro'), camera)
    text(one('b', act('confirm')), paused ? '继续对决' : options ? '完成' : camera ? '开启摄像头' : '知道了')
    show(act('retry', this.panel), paused)
    show(act('cancelcam'), camera)
    show(act('home', this.panel), paused)
    if (!this.panel.open) this.panel.showModal()
    this.panel.scrollTop = 0
    act('confirm').focus({ preventScroll: true })
  }
  close() {
    this.mode = null
    if (this.panel.open) this.panel.close()
  }
  message(txt, seconds = 3.7) {
    write('message', txt)
    show($('message'), true)
    clearTimeout(this.announce)
    this.announce = setTimeout(() => show($('message'), false), seconds * 1000)
  }
  cameraStatus(mode) {
    this.cameraMode = mode
    const activated = mode !== 'off'
    $('game').classList.toggle('has-cam', activated)
    show($('cam-panel'), activated)
    let b = act('camera', $('front'))
    b.setAttribute('aria-pressed', activated)
    text(one('b', b), activated ? '关闭手势' : '隔空手势')
    text(one('b', act('camera', this.panel)), activated ? '关闭隔空手势' : '开启隔空手势')
    this.refresh()
  }
}
