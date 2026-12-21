import { useCallback, useEffect, useState } from 'react'
import type { Round } from './shared.ts'

export async function request(path: string, data?: object): Promise<Round> {
  const options = data && {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  }
  const response = await fetch('/api/rounds' + path, { ...options, signal: AbortSignal.timeout(10000) })
    .catch(() => { throw new Error('Keine Verbindung. Prüfe dein WLAN und versuche es noch einmal.') })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error)
  return result
}

export type Play = (action: string, data?: object) => Promise<boolean>

export function useRound(code: string) {
  const [round, setRound] = useState<Round>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [offline, setOffline] = useState(false)
  const [closed, setClosed] = useState(false)
  const member = !!(round?.host || round?.me)
  const update = useCallback((data: Round) => {
    if (!data) return setClosed(true)
    setRound(old => old && old.version > data.version ? old : data)
  }, [])

  useEffect(() => {
    request('/' + code).then(update).catch(e => setError(e.message))
  }, [code, update])

  useEffect(() => {
    if (!member || closed) return
    let events: EventSource
    // A phone can keep a stale connection after the lock screen or a Wi-Fi change.
    // Every new stream starts with a full, current snapshot.
    function connect() {
      events?.close()
      events = new EventSource('/api/rounds/' + code + '/events')
      events.onmessage = event => {
        update(JSON.parse(event.data))
        setOffline(false)
      }
      events.onerror = () => setOffline(true)
      events.addEventListener('closed', () => setClosed(true))
    }
    const wake = () => { if (!document.hidden) connect() }
    connect()
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', connect)
    return () => {
      events.close()
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', connect)
    }
  }, [code, closed, member, update])

  const play: Play = useCallback(async (action, data = {}) => {
    setBusy(true)
    setError('')
    try {
      update(await request('/' + code + '/' + action, data))
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    } finally {
      setBusy(false)
    }
  }, [code, update])

  return { round, busy, offline, error, closed, play, clearError: () => setError('') }
}

export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return
    let disposed = false
    let lock: WakeLockSentinel | undefined
    async function acquire() {
      if (document.visibilityState !== 'visible') return
      try {
        lock = await navigator.wakeLock.request('screen')
        if (disposed) void lock.release()
      } catch {
        // Not supported in all browsers and power saving modes.
      }
    }
    void acquire()
    document.addEventListener('visibilitychange', acquire)
    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', acquire)
      void lock?.release()
    }
  }, [active])
}
