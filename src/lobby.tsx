import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { ArrowLeft, ArrowRight, Check, Copy, Eye, EyeOff, Gift, Play as PlayIcon, Smartphone, Users, X } from 'lucide-react'
import { minPlayers, nameLimit, roles, type Round } from './shared.ts'
import type { Play } from './session.ts'
import { Modal, Portrait } from './ui.tsx'

type Props = {
  round: Round
  play: Play
  busy: boolean
  start: () => void
}

function Invitation({ round }: { round: Round }) {
  const [copied, setCopied] = useState(false)
  const [showUrl, setShowUrl] = useState(false)
  const url = new URL('/runde/' + round.code, round.shareOrigin || location.origin)
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  async function copy() {
    if (!navigator.clipboard) {
      // The Clipboard API is usually unavailable over plain HTTP on a LAN.
      const field = document.createElement('textarea')
      field.value = url.href
      field.readOnly = true
      field.style.cssText = 'position:fixed;opacity:0'
      document.body.append(field)
      field.select()
      try {
        if (!document.execCommand('copy')) return setShowUrl(true)
      } catch { return setShowUrl(true) }
      finally { field.remove() }
    } else {
      try { await navigator.clipboard.writeText(url.href) }
      catch { return setShowUrl(true) }
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2200)
  }
  return <section className="invite">
    <div className="qr">
      <QRCodeSVG value={url.href} size={208} fgColor="#102440" title="QR-Code zum Beitreten" level="M" />
    </div>
    <div className="code" aria-label="Rundencode">{round.code}</div>
    <button className="link" onClick={copy}>{copied ? <><Check />Kopiert</> : <><Copy />Link kopieren</>}</button>
    {showUrl && <input readOnly aria-label="Einladungslink" onFocus={e => e.currentTarget.select()} autoFocus value={url.href} />}
    {local && <small className="warning">Für Handys die Seite über die Netzwerkadresse des Rechners öffnen.</small>}
  </section>
}

function Host({ round, busy, play, start, participate }: Props & { participate: () => void }) {
  const [remove, setRemove] = useState<{id: string; name: string}>()
  const canStart = round.total >= minPlayers && round.total === round.ready
  return <article className="paper host">
    <h1>Deine Wichtelrunde</h1>
    <p>Alle scannen den QR-Code mit dem eigenen Handy. Auch du!</p>
    <div className="lobby">
      <Invitation round={round} />
      <section className="roster">
        <h3><Users /> Mitspieler <span>{round.total} / {roles.length}</span></h3>
        {!round.total && <div className="waiting">
          <Portrait role="Rentier" />
          <span>Noch ist die Runde leer.</span>
        </div>}
        <ul>{round.players?.map(player => <li key={player.id}>
          <span className="player-name">{player.name}{player.name === round.me?.name && ' (du)'}</span>
          {player.ready ? <span className="ready"><Check /> Bereit</span> : <span className="pending">Zieht …</span>}
          <button className="icon-btn" aria-label={player.name + ' entfernen'} onClick={() => setRemove(player)}><X /></button>
        </li>)}</ul>
        <button className="link" onClick={participate}><Smartphone />
          {round.me ? 'Meine Rolle' : 'Auf diesem Gerät mitspielen'}
        </button>
      </section>
    </div>
    <div className="host-action">
      <p>{canStart ? 'Alle sind bereit! Lass diese Seite mit Ton geöffnet.' :
        round.total < minPlayers ? 'Ihr braucht mindestens zwei Personen.' :
        round.ready + ' von ' + round.total + ' haben ihre Rolle bestätigt.'}</p>
      <button className="btn red" onClick={start} disabled={!canStart || busy}><PlayIcon />Bescherung starten</button>
    </div>
    {remove && <Modal title="Person entfernen?" close={() => setRemove(undefined)}>
      <p>„{remove.name}“ verlässt die Runde und gibt die Rolle frei.</p>
      <button className="btn red" onClick={async () => {
        if (await play('remove', { id: remove.id })) setRemove(undefined)
      }} disabled={busy}>Entfernen</button>
      <button className="link" onClick={() => setRemove(undefined)}>Abbrechen</button>
    </Modal>}
  </article>
}

function Register({ round, busy, play }: Props) {
  const [name, setName] = useState('')
  return <article className="paper narrow">
    <div className="kicker">Runde {round.code}</div>
    <h1>Wie heißt du?</h1>
    <p>Mit deinem Namen sieht die Runde, dass du dabei bist. Deine Rolle bleibt geheim.</p>
    <form onSubmit={e => { e.preventDefault(); void play('join', { name }) }}>
      <label htmlFor="name">Dein Name</label>
      <input id="name" name="name" autoComplete="given-name" placeholder="z. B. Anna" required value={name}
        maxLength={nameLimit} onChange={e => setName(e.target.value)} />
      <button className="btn red" disabled={busy || !name.trim()}>Beitreten <ArrowRight /></button>
    </form>
  </article>
}

function Draw({ round, busy, play, back }: Props & { back: () => void }) {
  const me = round.me!
  const [peek, setPeek] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const show = !!me.role && (peek || (revealed && !me.ready))
  if (show) return <article className="paper narrow secret">
    <div className="kicker">Deine geheime Rolle</div>
    <Portrait role={me.role!} />
    <h1>{me.role}</h1>
    <p>Merk dir deine Rolle. Öffne die Augen nur, wenn du sie hörst.</p>
    <button className="btn red" disabled={busy} onClick={async () => {
      if (me.ready || await play('remember')) {
        setPeek(false)
        setRevealed(false)
        back()
      }
    }}><EyeOff />{me.ready ? 'Wieder verdecken' : 'Gemerkt & verdecken'}</button>
  </article>
  if (me.ready) return <article className="paper narrow">
    <div className="seal"><Check /></div>
    <h1>Du bist bereit!</h1>
    <p>Halte dein Geschenk mit Namensschild bereit. Gleich ruft Wichtelwolf die Rollen auf.</p>
    <strong className="counter">{round.ready} von {round.total} bereit</strong>
    <progress max={round.total} value={round.ready} aria-label="Bereite Personen" />
    <button className="link" onClick={() => setPeek(true)}><Eye />Rolle ansehen</button>
  </article>
  return <article className="paper narrow">
    <div className="kicker">Runde {round.code}</div>
    <h1>Hallo, {me.name}!</h1>
    <p>Schau kurz, dass dir niemand über die Schulter schaut.</p>
    <div className="card-back" aria-hidden="true"><Gift /></div>
    <button className="btn red" disabled={busy} onClick={async () => {
      if (me.role || await play('draw')) setRevealed(true)
    }}>{me.role ? <><Eye />Rolle ansehen</> : <><Gift />Rolle ziehen</>}</button>
  </article>
}

export function Lobby(props: Props) {
  const [personal, setPersonal] = useState(false)
  const { host, me } = props.round
  if (host && !personal) return <Host {...props} participate={() => setPersonal(true)} />
  const back = () => setPersonal(false)
  return <>
    {me ? <Draw {...props} back={back} /> : <Register {...props} />}
    {host && <button className="tool back" onClick={back}><ArrowLeft />Zur Spielleitung</button>}
  </>
}
