import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BookOpen, Check, EyeClosed, Gift, PartyPopper, QrCode, Sparkles, Square, Volume2, X } from 'lucide-react'
import { guide, roles, type Role } from './shared.ts'
import { playPreview, silence } from './audio.ts'

// The painted rows on the second sheet are uneven.
const portraits = [
  // x, y, height, optional width, in role order
  [16, 0, 362], [378, 0, 362], [717, 0, 362], [1072, 0, 362],
  [16, 362, 360], [378, 362, 360], [717, 362, 360], [1072, 362, 360],
  [16, 722, 362], [375, 722, 362], [713, 722, 362], [1072, 722, 362],
  [28, 0, 366], [374, 0, 361, 346], [707, 0, 366], [1070, 0, 366],
  [5, 366, 340], [363, 361, 344], [714, 366, 339], [1076, 366, 339],
  [0, 706, 372], [355, 705, 373], [718, 705, 373], [1084, 705, 373],
]

export function Portrait({ role }: { role: Role }) {
  const i = roles.indexOf(role)
  const [x, y, height, width = 362] = portraits[i]
  return <div aria-hidden="true" className="portrait" style={{
    backgroundImage: 'url(/rollen-' + (i < 12 ? 1 : 2) + '.webp)',
    backgroundSize: (100 * 1448 / width) + '% ' + (100 * 1086 / height) + '%',
    backgroundPosition: (100 * x / (1448 - width)) + '% ' + (100 * y / (1086 - height)) + '%',
    aspectRatio: width + ' / ' + height,
  }} />
}

export function Logo({ large = false }: { large?: boolean }) {
  return <img className={large ? 'logo large' : 'logo'} src="/wichtelwolf.webp" alt="Wichtelwolf" width="1450" height="725" fetchPriority="high" />
}

export function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const modal = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = modal.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog ref={modal} className="paper modal" aria-label={title} onCancel={close}
    onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div className="modal-body">
      <button className="icon-btn close" aria-label="Schließen" onClick={close}><X /></button>
      <h2>{title}</h2>
      {children}
    </div>
  </dialog>
}

const stepIcons = [Gift, QrCode, Sparkles, EyeClosed, Check, PartyPopper]

export function Tools({ test = true, left }: { test?: boolean; left?: ReactNode }) {
  const [help, setHelp] = useState(false)
  const [playing, setPlaying] = useState<'test' | 'guide'>()
  const [failed, setFailed] = useState<'test' | 'guide'>()
  async function toggle(cue: 'test' | 'guide') {
    if (playing === cue) return silence()
    setPlaying(cue)
    setFailed(undefined)
    try { await playPreview(cue) } catch { setFailed(cue) }
    finally { setPlaying(active => active === cue ? undefined : active) }
  }
  function closeHelp() {
    if (playing === 'guide') silence()
    setHelp(false)
  }
  return <header className="tools">
    {left}
    <div className="tools-right">
      {test && <button className={'tool sound' + (playing ? ' playing' : '')} onClick={() => toggle('test')}
        title={playing ? 'Tontest beenden' : 'Ton testen'} aria-label={playing ? 'Tontest beenden' : 'Ton testen'}><Volume2 /></button>}
      <button className="tool" onClick={() => setHelp(true)}><BookOpen />So geht’s</button>
    </div>
    {failed === 'test' && <button className="toast" onClick={() => setFailed(undefined)}>Tontest fehlgeschlagen. Prüfe deinen Browser. <X /></button>}
    {help && <Modal title="So geht’s" close={closeHelp}>
      {test && <button className="link" onClick={() => toggle('guide')}>
        {playing === 'guide' ? <><Square />Vorlesen stoppen</> : <><Volume2 />Anleitung vorlesen</>}
      </button>}
      {failed === 'guide' && <p className="warning" role="alert">Die Anleitung konnte nicht abgespielt werden.</p>}
      <ol className="steps">{guide.map(([title, text], i) => {
        const Icon = stepIcons[i]
        return <li key={title}>
          <span className="step-icon"><Icon /></span><div><strong>{title}</strong><p>{text}</p></div>
        </li>
      })}</ol>
      <button className="btn red" onClick={closeHelp}>Alles klar</button>
    </Modal>}
  </header>
}

export function Snow() {
  return <div className="snow" aria-hidden="true">
    {Array.from({ length: 46 }, (_, i) => <i key={i} style={{
      left: ((i * 43.138) % 100) + '%', width: (1.3 + i % 4) + 'px',
      animationDuration: (14 + (i * 13) % 19) + 's', animationDelay: -(i * 9.125) + 's',
      opacity: 0.18 + (i % 5) * 0.1,
    }} />)}
  </div>
}
