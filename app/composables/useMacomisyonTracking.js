import { createMacomisyonTracking } from '~/lib/macomisyon/tracking.js'

const key = Symbol('macomisyon-tracking')

export function provideMacomisyonTracking(view, simulated) {
  const { trackUmami } = useUmamiTracking()
  const tracking = createMacomisyonTracking({ view, simulated, send: trackUmami })
  provide(key, tracking)
  const visibility = () => tracking.visible(!document.hidden)
  const leave = () => tracking.leave()
  onMounted(() => {
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', leave)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', visibility)
    window.removeEventListener('pagehide', leave)
    leave()
  })
  return tracking
}

export function useMacomisyonTracking() {
  return inject(key)
}
