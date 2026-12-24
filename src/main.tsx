import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowLeft, ArrowRight, Check, EyeClosed, Gift, Home, LogOut, Music, Play, QrCode, RotateCcw, Users, X } from 'lucide-react'
import { Lobby } from './lobby.tsx'
import { closeInstruction, codeLength, instruction, lines, minPlayers, openInstruction, roles, type Round } from './shared.ts'
import { request, useRound, useWakeLock, type Play as Action } from './session.ts'
import { useSpeaker } from './audio.ts'
import { Logo, Modal, Portrait, Snow, Tools } from './ui.tsx'
import './style.css'

function Landing() {
  const [join, setJoin] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const reset = () => { setBusy(false); setJoin(false) }
    window.addEventListener('pageshow', reset)
    return () => window.removeEventListener('pageshow', reset)
  }, [])

  async function open(create: boolean) {
    setError('')
    setBusy(true)
    try {
      const room = create ? await request('', {}) : await request('/' + code)
      location.assign('/runde/' + room.code)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return <>
    <Tools />
    <main className="home">
      <div className="hero">
        <h1><Logo large /></h1>
        <p>Das geheime Wichtelspiel für die ganze Familie</p>
        <div className="actions">
          <button className="btn red" onClick={() => open(true)} disabled={busy}><Gift />Runde erstellen</button>
          <button className="btn vanilla" onClick={() => { setError(''); setJoin(true) }} disabled={busy}><QrCode />Runde beitreten</button>
        </div>
        <div className="capacity"><Users />{minPlayers}–{roles.length} Personen</div>
        {error && !join && <p role="alert">{error}</p>}
      </div>
    </main>
    {join && <Modal title="Runde beitreten" close={() => { setJoin(false); setError('') }}>
      <p>Gib den Code der Runde ein oder scanne den QR-Code mit deiner Handykamera.</p>
      <form onSubmit={e => { e.preventDefault(); void open(false) }}>
        <label htmlFor="code">Rundencode</label>
        <input id="code" className="code-input" autoCapitalize="characters" autoComplete="off" spellCheck="false"
          placeholder="ABC123" required maxLength={codeLength} value={code}
          onChange={e => { setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')); setError('') }} />
        {error && <p className="warning" role="alert">{error}</p>}
        <button className="btn red" disabled={busy || code.length !== codeLength}>Weiter <ArrowRight /></button>
      </form>
    </Modal>}
  </>
}

function Stage({ round, busy, play, speaker }: {
  round: Round; busy: boolean; play: Action; speaker: ReturnType<typeof useSpeaker>
}) {
  const { phase, role, previousRole, placed, total, version, reveal } = round
  const myTurn = role && round.me?.role === role
  return <article className="paper narrow stage">
    {phase === 'finished' ? <>
      <Portrait role="Tannenbaum" />
      <h1>Frohe Weihnachten!</h1>
      <p>Alle Geschenke sind ausgepackt.</p>
      <a className="btn red" href="/"><Home />Zur Startseite</a>
    </> : phase === 'gather' ? <>
      <div className="seal"><Gift /></div>
      <h1>Augen auf!</h1>
      {lines.gather.split('\n').map(text => <p key={text}>{text}</p>)}
      {round.host && <button className="btn red" disabled={busy || speaker.speaking} onClick={speaker.next}><Play />Auspacken starten</button>}
    </> : reveal ? <>
      <div className="kicker">Gemeinsam auspacken</div>
      <strong className="progress-num">Paket {reveal.number} von {total}</strong>
      <progress aria-label="Aktuelles Paket" value={reveal.number} max={total} />
      <div key={reveal.role} aria-live="polite">
        <Portrait role={reveal.role} />
        <h1>{reveal.role},</h1>
        <p className="instruction">{openInstruction}</p>
        <p className="reveal-name"><Gift /><strong>{reveal.name}</strong></p>
      </div>
      {round.host && <button className="btn red" disabled={busy || speaker.speaking} onClick={speaker.next}>Weiter <ArrowRight /></button>}
    </> : phase === 'cover' && placed === 0 ? <>
      <h1>So läuft die Bescherung</h1>
      <div className="intro">{lines.intro.split('\n').map(text => <p key={text}>{text}</p>)}</div>
    </> : <>
      <div className="kicker">Geschenke unter dem Baum</div>
      <strong className="progress-num">{placed} von {total}</strong>
      <progress aria-label="Geschenke unter dem Baum" value={placed} max={total} />
      {phase === 'cover' ? <>
        <div className="eyes"><EyeClosed /></div>
        <h1>{previousRole},</h1>
        <p className="instruction">{closeInstruction}</p>
      </> : <>
        <Portrait role={role!} />
        <h1>{role},</h1>
        <p className="instruction">{instruction}</p>
        {myTurn ? <>
          <p>Setz dich danach wieder hin, bestätige hier und warte auf meine Ansage.</p>
          <button className="btn red" disabled={busy} onClick={() => play('place', { version })}><Check />Ich bin bereit</button>
        </> : <p className="whisper"><EyeClosed />Alle anderen halten die Augen zu.</p>}
      </>}
    </>}
    {round.host && <div className="replay">
      {(phase === 'cover' || phase === 'turn') && (speaker.musicFailed
        ? <p className="warning">Die Weihnachtsmusik konnte nicht geladen werden.</p>
        : <label className="music"><Music />Weihnachtsmusik
          <input type="range" min="0" max="100" step="5" value={speaker.volume} aria-valuetext={speaker.volume + ' %'}
            onChange={event => speaker.setVolume(event.target.valueAsNumber)} />
        </label>)}
      {speaker.failed && <p className="warning">Die Ansage wurde unterbrochen. Versuche es erneut oder lies sie selbst vor.</p>}
      <button className={speaker.paused && phase !== 'finished' ? 'btn red' : 'link'} onClick={speaker.activate}>
        {speaker.paused && phase !== 'finished' ? <><Play />Ansagen fortsetzen</> : <><RotateCcw />Ansage wiederholen</>}
      </button>
      {speaker.failed && phase === 'cover' &&
        <button className="link" disabled={busy} onClick={() => play('advance', { version })}>Selbst vorgelesen, weiter</button>}
    </div>}
  </article>
}

function Session({ code }: { code: string }) {
  const { round, busy, offline, error, closed, play, clearError } = useRound(code)
  const [confirm, setConfirm] = useState(false)
  const speaker = useSpeaker(closed ? undefined : round, play)
  useWakeLock(!!round && !closed && (round.host || !!round.me) && round.phase !== 'finished')
  function screen() {
    if (closed || !round || (!round.host && !round.me && round.phase !== 'lobby')) {
      const message = closed ? 'Diese Runde wurde beendet.' : !round ? error : 'Diese Runde hat bereits begonnen.'
      return <article className="paper narrow">
        <h1>{message || 'Einen Moment …'}</h1>
        {message && <a className="btn red" href="/"><Home />Zur Startseite</a>}
      </article>
    }
    if (round.phase === 'lobby') return <Lobby round={round} play={play} busy={busy} start={() => {
      void speaker.activate()
      void play('start')
    }} />
    return <Stage round={round} play={play} busy={busy} speaker={speaker} />
  }

  return <>
    <Tools test={round?.phase === 'lobby' && round.host && !closed} left={
      round?.host && !closed ? <button className="tool" onClick={() => setConfirm(true)}><LogOut />Runde beenden</button> :
      !round?.me && <a className="tool" href="/"><ArrowLeft />Zurück</a>
    } />
    <main className="session">
      <Logo />
      {screen()}
    </main>
    {confirm && <Modal title="Runde beenden?" close={() => setConfirm(false)}>
      <p>Die Runde wird für alle beendet. Namen und Rollen werden gelöscht.</p>
      <button className="btn red" disabled={busy} onClick={async () => {
        if (await play('end')) location.replace('/')
        setConfirm(false)
      }}>Für alle beenden</button>
      <button className="link" onClick={() => setConfirm(false)}>Abbrechen</button>
    </Modal>}
    {round && !closed && (error || offline) &&
      <button role="alert" className="toast" onClick={clearError}>
        {error || 'Verbindung unterbrochen. Verbinde erneut …'}{error && <X />}
      </button>}
  </>
}

const code = location.pathname.match(/^\/runde\/([a-z0-9]{6})\/?$/i)?.[1]?.toUpperCase()
createRoot(document.getElementById('root')!).render(<>
  <Snow />
  {code ? <Session code={code} /> : <Landing />}
</>)
