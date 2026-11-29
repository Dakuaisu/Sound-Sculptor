import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import api from '@/services/api'
import useStore from '@/stores/useStore'

/**
 * Hydrate auth on app boot. A Spotify refusal stays visible on Connect even
 * when a protected route redirects there after the OAuth callback.
 */
export function useAuthBootstrap() {
  const enabled = useLocation().pathname !== '/demo'
  const setUser = useStore((s) => s.setUser)
  const setAuthReady = useStore((s) => s.setAuthReady)
  const setAuthError = useStore((s) => s.setAuthError)

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const version = useStore.getState().authVersion
    const isCurrent = () => !controller.signal.aborted && useStore.getState().authVersion === version
    api
      .getUser(controller.signal)
      .then((u) => { if (isCurrent()) setUser(u) })
      .catch((error) => {
        if (isCurrent() && error.status === 403) setAuthError(error.message)
      })
      .finally(() => { if (isCurrent()) setAuthReady(true) })
    return () => controller.abort()
  }, [enabled, setUser, setAuthReady, setAuthError])
}
