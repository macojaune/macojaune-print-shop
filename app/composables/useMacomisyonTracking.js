import { createMacomisyonTracking } from '~/lib/macomisyon/tracking.js'

const key = Symbol('macomisyon-tracking')

export function provideMacomisyonTracking(view, simulated) {
  const { trackUmami } = useUmamiTracking()
  const tracking = createMacomisyonTracking({ view, simulated, send: trackUmami })
  const visibility = () => tracking.visible(!document.hidden)
  let previous
  // Native journal links replace the whole document. Send on activation
  // while the request can still start, keeping pagehide as a fallback.
  const leavePage = reason => { previous = tracking.leave(reason) ?? previous }
  const hide = () => leavePage('page')
  const restore = event => {
    if (event.persisted && previous) tracking.enter(previous, 'history', !document.hidden)
  }
  onMounted(() => {
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', hide)
    window.addEventListener('pageshow', restore)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', visibility)
    window.removeEventListener('pagehide', hide)
    window.removeEventListener('pageshow', restore)
    tracking.leave()
  })
  provide(key, tracking)
  return { ...tracking, leavePage }
}

export function useMacomisyonTracking() {
  return inject(key)
}
