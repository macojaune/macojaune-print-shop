import { createMacomisyonTracking } from '~/lib/macomisyon/tracking.js'

const key = Symbol('macomisyon-tracking')

export function provideMacomisyonTracking(view, simulated) {
  const { trackUmami } = useUmamiTracking()
  const tracking = createMacomisyonTracking({ view, simulated, send: trackUmami })
  provide(key, tracking)
  const visibility = () => tracking.visible(!document.hidden)
  let previous
  const hide = () => { previous = tracking.leave() }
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
  return tracking
}

export function useMacomisyonTracking() {
  return inject(key)
}
