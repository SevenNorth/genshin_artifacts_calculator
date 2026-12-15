// Adapted from teyvat.me-tracker's detail-tip.ts and DetailTipPanel.vue.
import { computed, nextTick, onScopeDispose, shallowRef } from 'vue'
import type { FocusOutsideEvent, PointerDownOutsideEvent } from 'reka-ui'

type TipKind = 'talent' | 'constellation' | 'weapon' | 'sets' | 'piece'
interface Tip {
  kind: TipKind
  index: number
  anchor: HTMLElement
}

export function detailPlacement(kind: TipKind) {
  if (kind === 'piece') return { side: 'left', align: 'start' } as const
  if (kind === 'constellation') return { side: 'right', align: 'start' } as const
  return { side: 'bottom', align: 'center' } as const
}

export function useDetailTip(contentId: string) {
  const pinned = shallowRef<Tip | null>(null)
  const hover = shallowRef<Tip | null>(null)
  const tip = computed(() => hover.value ?? pinned.value)
  const placement = computed(() => detailPlacement(tip.value?.kind ?? 'talent'))
  let timer: ReturnType<typeof setTimeout> | undefined
  let returnFocusTo: HTMLElement | undefined
  let shouldRestoreFocus = false
  let shouldFocusOnOpen = false

  function leave() {
    clearTimeout(timer)
    hover.value = null
  }
  function closeTip(restoreFocus = false) {
    returnFocusTo = pinned.value?.anchor ?? tip.value?.anchor
    shouldRestoreFocus = restoreFocus
    shouldFocusOnOpen = false
    leave()
    pinned.value = null
  }
  onScopeDispose(() => closeTip())

  function onOpenChange(open: boolean) {
    if (!open && tip.value) closeTip()
  }
  function onEscapeKeyDown(event: KeyboardEvent) {
    event.preventDefault()
    event.stopPropagation()
    closeTip(true)
  }
  function onCloseAutoFocus(event: Event) {
    event.preventDefault()
    if (shouldRestoreFocus && returnFocusTo?.isConnected)
      returnFocusTo.focus({ preventScroll: true })
    shouldRestoreFocus = false
  }
  function focusDetail() {
    if (!shouldFocusOnOpen) return
    const content = document.getElementById(contentId)
    if (content) {
      content.focus({ preventScroll: true })
      shouldFocusOnOpen = false
    }
  }
  function onOpenAutoFocus(event: Event) {
    event.preventDefault()
    focusDetail()
  }
  function onInteractOutside(event: FocusOutsideEvent | PointerDownOutsideEvent) {
    const target = event.target as Element
    if (event.detail.originalEvent.type === 'focusin') {
      event.preventDefault()
      // A non-modal popover pauses the parent focus scope; keep the modal boundary.
      if (!target.closest('.character-dialog')) tip.value?.anchor.focus({ preventScroll: true })
    } else if (target.closest('[data-tip]')) {
      // Trigger clicks toggle/switch the pinned item in onClick.
      event.preventDefault()
    }
  }

  function bindTip(kind: TipKind, index = 0) {
    const active = pinned.value?.kind === kind && pinned.value.index === index
    return {
      'data-tip': kind,
      'aria-haspopup': 'dialog' as const,
      'aria-expanded': active,
      'aria-controls': active ? contentId : undefined,
      onPointerenter(event: PointerEvent) {
        if (event.pointerType !== 'mouse') return
        const anchor = event.currentTarget as HTMLElement
        leave()
        if (!active) timer = setTimeout(() => (hover.value = { kind, index, anchor }), 120)
      },
      onPointerleave: leave,
      onClick(event: MouseEvent) {
        leave()
        if (active) closeTip()
        else {
          pinned.value = { kind, index, anchor: event.currentTarget as HTMLElement }
          shouldFocusOnOpen = event.detail === 0
          if (shouldFocusOnOpen) nextTick(focusDetail)
        }
      },
    }
  }

  return {
    tip,
    pinned,
    placement,
    bindTip,
    closeTip,
    onOpenChange,
    onEscapeKeyDown,
    onCloseAutoFocus,
    onOpenAutoFocus,
    onInteractOutside,
  }
}
