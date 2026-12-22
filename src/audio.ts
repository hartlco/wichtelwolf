import { useEffect, useState } from 'react'
import { coverPause, cueFor, type Round } from './shared.ts'
import type { Play } from './session.ts'

let context: AudioContext | undefined
let current: AudioBufferSourceNode | undefined
let serial = 0

export function silence() {
  serial++
  current?.stop()
  current = undefined
}

// Unlock audio from an explicit tap, before any asynchronous server request.
function enable() {
  context ??= new AudioContext()
  return context.resume()
}

async function speak(cue: string) {
  silence()
  const id = serial
  const audio = context!
  if (audio.state !== 'running') throw new Error('paused')
  const response = await fetch('/audio/' + cue + '.mp3', { signal: AbortSignal.timeout(10000) })
  if (!response.ok) throw new Error('audio')
  const clip = await audio.decodeAudioData(await response.arrayBuffer())
  if (id !== serial) return
  const source = audio.createBufferSource()
  current = source
  source.buffer = clip
  source.connect(audio.destination)
  await new Promise<void>(resolve => {
    source.onended = () => resolve()
    source.start()
  })
  if (current === source) current = undefined
}

export async function playPreview(cue: 'test' | 'guide') {
  const id = serial
  await enable()
  if (id === serial) await speak(cue)
}

export function useSpeaker(round: Round | undefined, play: Play) {
  const [run, setRun] = useState(0)
  const [failed, setFailed] = useState(false)
  const cue = round?.host ? cueFor(round) : null
  const version = round?.version
  const cover = round?.phase === 'cover'

  async function activate() {
    silence()
    try {
      await enable()
      setFailed(false)
      setRun(n => n + 1)
    } catch {
      setFailed(true)
    }
  }

  useEffect(() => {
    if (!cue || !run) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    setFailed(false)
    speak(cue).then(() => {
      if (cancelled || !cover) return
      timer = setTimeout(async () => {
        if (!await play('advance', { version }) && !cancelled) setFailed(true)
      }, coverPause)
    }).catch(() => { if (!cancelled) setFailed(true) })
    return () => {
      cancelled = true
      clearTimeout(timer)
      silence()
    }
  }, [cue, version, cover, run, play])

  return { activate, failed, paused: !run || failed }
}
