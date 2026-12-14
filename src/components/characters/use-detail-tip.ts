// Adapted from teyvat.me-tracker's detail-tip.ts and DetailTipPanel.vue.
import { computed, onScopeDispose, shallowRef, watchPostEffect } from 'vue'

type TipKind = 'talent' | 'constellation' | 'weapon' | 'sets' | 'piece'
interface Tip {
  kind: TipKind
  index: number
  anchor: HTMLElement
}

export function useDetailTip() {
  const pinned = shallowRef<Tip | null>(null)
  const hover = shallowRef<Tip | null>(null)
  const tip = computed(() => hover.value ?? pinned.value)
  const panel = shallowRef<HTMLElement>()
  let timer: ReturnType<typeof setTimeout> | undefined

  function leave() {
    clearTimeout(timer)
    hover.value = null
  }
  function closeTip() {
    leave()
    pinned.value = null
  }
  onScopeDispose(closeTip)

  function bindTip(kind: TipKind, index = 0) {
    const active = pinned.value?.kind === kind && pinned.value.index === index
    return {
      'data-tip': kind,
      'aria-expanded': active,
      onPointerenter(event: PointerEvent) {
        if (event.pointerType !== 'mouse') return
        const anchor = event.currentTarget as HTMLElement
        leave()
        if (!active) timer = setTimeout(() => (hover.value = { kind, index, anchor }), 120)
      },
      onPointerleave: leave,
      onClick(event: MouseEvent) {
        leave()
        pinned.value = active ? null : { kind, index, anchor: event.currentTarget as HTMLElement }
      },
    }
  }

  watchPostEffect((onCleanup) => {
    const shown = tip.value
    const el = panel.value
    if (!shown || !el) return
    const place = () => placeTip(el, shown)
    const outside = (event: PointerEvent) => {
      const target = event.target as Element
      if (!el.contains(target) && !target.closest('[data-tip]')) closeTip()
    }
    el.scrollTop = 0
    if (!el.matches(':popover-open')) el.showPopover()
    place()
    const observer = new ResizeObserver(place)
    observer.observe(el)
    observer.observe(shown.anchor)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    document.addEventListener('pointerdown', outside, true)
    onCleanup(() => {
      observer.disconnect()
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
      document.removeEventListener('pointerdown', outside, true)
    })
  })
  return { tip, pinned, panel, bindTip, closeTip }
}

function placeTip(panel: HTMLElement, { anchor, kind }: Tip) {
  const box = anchor.getBoundingClientRect()
  const { left, top, maxHeight } = tipPosition(
    box,
    kind,
    panel.offsetWidth,
    panel.scrollHeight + 2,
    window.innerWidth,
    window.innerHeight,
  )
  panel.style.left = `${left}px`
  panel.style.top = `${top}px`
  panel.style.maxHeight = `${maxHeight}px`
}

export function tipPosition(
  box: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom' | 'width'>,
  kind: TipKind,
  width: number,
  height: number,
  viewportWidth: number,
  viewportHeight: number,
) {
  const margin = 8
  const gap = 8
  const room = viewportHeight - margin * 2
  const clampTop = (y: number, h: number) =>
    Math.max(margin, Math.min(y, viewportHeight - margin - h))
  const right = box.right + gap
  const left = box.left - gap - width
  const fitsLeft = left >= margin
  const fitsRight = right + width <= viewportWidth - margin
  if ((kind === 'constellation' || kind === 'piece') && (fitsRight || fitsLeft)) {
    const useLeft = kind === 'piece' ? fitsLeft : !fitsRight
    return { left: useLeft ? left : right, top: clampTop(box.top, height), maxHeight: room }
  }
  const below = viewportHeight - box.bottom - gap - margin
  const above = box.top - gap - margin
  const down = below >= Math.min(height, 320) || below >= above
  const x = box.left + (box.width - width) / 2
  const maxHeight = Math.min(room, Math.max(140, down ? below : above))
  const visibleHeight = Math.min(maxHeight, height)
  const y = down ? box.bottom + gap : box.top - gap - visibleHeight
  return {
    left: Math.max(margin, Math.min(x, viewportWidth - width - margin)),
    top: clampTop(y, visibleHeight),
    maxHeight,
  }
}
