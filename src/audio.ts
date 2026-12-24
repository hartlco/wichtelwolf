import { useEffect, useRef, useState } from 'react'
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

async function loadClip(audio: AudioContext, cue: string, signal = AbortSignal.timeout(10000)) {
  const response = await fetch('/audio/' + cue + '.mp3', { signal })
  if (!response.ok) throw new Error('audio')
  return audio.decodeAudioData(await response.arrayBuffer())
}

async function speak(cue: string) {
  silence()
  const id = serial
  const audio = context!
  if (audio.state !== 'running') throw new Error('paused')
  const clip = await loadClip(audio, cue)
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

// Keep a single loop running across turns and replays, independent of voice playback.
function useMusic(active: boolean, speaking: boolean) {
  const [volume, setVolume] = useState(75)
  const [musicFailed, setMusicFailed] = useState(false)
  const gain = useRef<GainNode | null>(null)

  useEffect(() => {
    if (!active) return
    const audio = context!
    const controller = new AbortController()
    const level = audio.createGain()
    level.gain.value = 0
    gain.current = level
    const source = audio.createBufferSource()
    source.loop = true
    source.connect(level).connect(audio.destination)
    setMusicFailed(false)
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(30000)])
    loadClip(audio, 'christmas', signal).then(clip => {
      if (controller.signal.aborted) return
      source.buffer = clip
      source.start()
    }).catch(() => {
      if (!controller.signal.aborted) setMusicFailed(true)
    })
    return () => {
      controller.abort()
      gain.current = null
      if (source.buffer) {
        level.gain.setTargetAtTime(0, audio.currentTime, 0.08)
        source.stop(audio.currentTime + 0.5)
      }
    }
  }, [active])

  useEffect(() => {
    const level = gain.current
    if (!level) return
    const target = volume / 100 * (speaking ? 0.18 : 1)
    level.gain.setTargetAtTime(target, level.context.currentTime, speaking ? 0.025 : 0.15)
  }, [active, speaking, volume])

  return { volume, setVolume, musicFailed }
}

export async function playPreview(cue: 'test' | 'guide') {
  const id = serial
  await enable()
  if (id === serial) await speak(cue)
}

export function useSpeaker(round: Round | undefined, play: Play) {
  const [run, setRun] = useState(0)
  const [failed, setFailed] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const cue = round?.host ? cueFor(round) : null
  const version = round?.version
  const cover = round?.phase === 'cover'
  const music = useMusic(!!run && !!round?.host && (cover || round.phase === 'turn'), speaking)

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

  async function next() {
    // A tap after a reload unlocks audio, but should play only the next announcement.
    const resume = !run || context?.state !== 'running'
    if (resume) {
      try { await enable() } catch { setFailed(true) }
    }
    if (await play('next', { version }) && !run && context?.state === 'running') setRun(1)
  }

  useEffect(() => {
    if (!cue || !run) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    setFailed(false)
    setSpeaking(true)
    speak(cue).then(() => {
      if (cancelled || !cover) return
      timer = setTimeout(async () => {
        if (!await play('advance', { version }) && !cancelled) setFailed(true)
      }, coverPause)
    }).catch(() => { if (!cancelled) setFailed(true) })
      .finally(() => { if (!cancelled) setSpeaking(false) })
    return () => {
      cancelled = true
      clearTimeout(timer)
      silence()
    }
  }, [cue, version, cover, run, play])

  return { activate, next, speaking, failed, paused: !run || failed, ...music }
}
