const paths = {
  focus: '<path d="M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4"/><circle cx="12" cy="12" r="4"/>',
  options:
    '<path d="M2.5 5.5H7m4.5 0h10M2.5 12h10m4.5 0h4.5m-19 6.5H7m4.5 0h10"/><circle cx="9.25" cy="5.5" r="2.25"/><circle cx="14.75" cy="12" r="2.25"/><circle cx="9.25" cy="18.5" r="2.25"/>',
  capture:
    '<path d="M3 6.5h3.75L8.7 4h6.6l1.95 2.5H21a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1Z"/><circle cx="12" cy="12.8" r="4"/>',
  prev: '<path d="M15.5 4 7 12l8.5 8"/><path opacity=".44" d="M20 7l-5.5 5 5.5 5"/>',
  next: '<path d="M8.5 4 17 12l-8.5 8"/><path opacity=".44" d="m4 7 5.5 5L4 17"/>',
  blade:
    '<path d="m7.8 13.3 10-10 4.2-1.4-1.3 4.3-10 10M6 11l.6 3 3.7 3.6 2.9.5M8 16l-5 5M2.5 18.7l2.8 2.8"/><path d="m10 14 8.7-8.7" opacity=".5"/>',
  hand: '<path d="M7.3 12.3V5.4a1.55 1.55 0 0 1 3.1 0V10 3.6a1.55 1.55 0 0 1 3.1 0V10 4.8a1.55 1.55 0 0 1 3.1 0v6.1-3.4a1.55 1.55 0 0 1 3.1 0v6.1c0 4.9-2.46 8.3-7.3 8.3-2.46 0-4.1-1.2-5.48-3.2l-3.8-5.48c-1.17-1.87.89-3.46 2.21-2.28l2.65 2.71"/><path d="M8 13.7c1.6.45 2.9 1.68 3.5 3.1"/>',
  swipe: '<path d="M3 12h17M14 5l7 7-7 7M2 7h5M2 17h5"/>',
  burst:
    '<path d="M8 17 5 6 1 3l-.1 5L5 18m11-1 3-11 4-3 .1 5L19 18M10 17V5l2-4 2 4v12m-7 0h10l-5 2-5-2Zm5 2v4"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3ZM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3Zm13-6 6 6m0-6-6 6"/>',
  help: '<path d="M7.6 8.1a4.4 4.4 0 1 1 6.6 3.7c-1.3.8-2.2 1.6-2.2 3.6"/><circle fill="currentColor" stroke="none" cx="12" cy="19.54" r="1.24"/>',
  screen: '<path d="M9 4H4v5m11-5h5v5m0 6v5h-5M9 20H4v-5"/>',
  shrink: '<path d="M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4"/>',
  pause: '<path d="M8.3 5v14m7.4-14v14" stroke-width="3.3"/>',
  close: '<path d="M5.5 5.5 18.5 18.5m0-13-13 13"/>'
}
export function icon(el, name) {
  el.dataset.icon = name
  el.innerHTML =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.78" aria-hidden="true">' +
    paths[name] +
    '</svg>'
}
export function initIcons() {
  for (let node of document.querySelectorAll('[data-icon]')) icon(node, node.dataset.icon)
}
