import { randomBytes, randomInt, randomUUID } from 'node:crypto'
import { codeLength, coverPause, minPlayers, nameLimit, roles } from '../src/shared.ts'
import type { Phase, Role, Round } from '../src/shared.ts'

type Player = {
  id: string
  token: string
  name: string
  role?: Role
  ready: boolean
}

export type Game = {
  code: string
  host: string
  players: Player[]
  order: Role[]
  placed: number
  phase: Phase
  since: number
  version: number
}

export class GameError extends Error {
  status: number
  constructor(message: string, status = 409) {
    super(message)
    this.status = status
  }
}

export const newToken = () => randomBytes(32).toString('hex')

export function newGame(host: string): Game {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const code = Array.from({ length: codeLength }, () => alphabet[randomInt(alphabet.length)]).join('')
  return { code, host, players: [], order: [], placed: 0, phase: 'lobby', since: Date.now(), version: 1 }
}

// Only build the fields intended for this browser. Never send tokens or the queue.
export function view(game: Game, token: string): Round {
  const { code, phase, version, placed, players } = game
  const host = token === game.host
  const me = players.find(p => p.token === token)
  const member = host || me
  const reveal = member && phase === 'unwrap' ? players.find(p => p.role === game.order[0]) : undefined
  return {
    code, phase, version, host, placed,
    total: players.length,
    ready: players.filter(p => p.ready).length,
    role: member && phase === 'turn' ? game.order[placed] : undefined,
    previousRole: member && phase === 'cover' && placed > 0 ? game.order[placed - 1] : undefined,
    reveal: reveal && { role: reveal.role!, name: reveal.name, number: players.length - game.order.length + 1 },
    me: me && { name: me.name, role: me.role, ready: me.ready },
    players: host && phase === 'lobby'
      ? players.map(({ id, name, ready }) => ({ id, name, ready }))
      : undefined,
  }
}

function requireState(ok: unknown, message = 'Das ist gerade nicht möglich.'): asserts ok {
  if (!ok) throw new GameError(message)
}

function enter(game: Game, phase: Phase) {
  game.phase = phase
  game.since = Date.now()
}

// Each phase draws a fresh order, independent of joining, drawing and previous turns.
function shuffledRoles(players: Player[]) {
  const bag = players.map(p => p.role!)
  const order: Role[] = []
  while (bag.length) order.push(bag.splice(randomInt(bag.length), 1)[0])
  return order
}

export function act(game: Game, token: string, action: string, data: Record<string, unknown>) {
  const { players, phase } = game
  const me = players.find(p => p.token === token)
  const lobby = phase === 'lobby'
  if (['start', 'advance', 'next', 'remove', 'end'].includes(action) && token !== game.host)
    throw new GameError('Nur die Spielleitung kann das tun.', 403)

  switch (action) {
    case 'join': {
      requireState(lobby, 'Die Bescherung hat schon begonnen.')
      requireState(!me, 'Du bist schon dabei.')
      requireState(players.length < roles.length, 'Die Runde ist voll.')
      const name = typeof data.name === 'string' ? data.name.normalize().trim().replace(/\s+/gu, ' ') : ''
      requireState(name.length && name.length <= nameLimit && !/[\p{Cc}\p{Cf}]/u.test(name), 'Bitte gib einen gültigen Namen ein.')
      requireState(!players.some(p => p.name.toLocaleLowerCase('de') === name.toLocaleLowerCase('de')),
        'Dieser Name ist schon vergeben. Ergänze zum Beispiel einen Anfangsbuchstaben.')
      players.push({ id: randomUUID(), token, name, ready: false })
      break
    }
    case 'remove': {
      requireState(lobby)
      const idx = players.findIndex(p => p.id === data.id)
      requireState(idx >= 0)
      players.splice(idx, 1)
      break
    }
    case 'draw': {
      requireState(lobby && me && !me.role, 'Du kannst nur einmal ziehen.')
      const available = roles.filter(role => !players.some(p => p.role === role))
      me.role = available[randomInt(available.length)]
      break
    }
    case 'remember':
      requireState(lobby && me?.role)
      me.ready = true
      break
    case 'start': {
      requireState(lobby && players.length >= minPlayers && players.every(p => p.role && p.ready),
        'Noch nicht alle haben ihre Rolle bestätigt.')
      game.order = shuffledRoles(players)
      enter(game, 'cover')
      break
    }
    case 'advance':
      requireState(phase === 'cover' && data.version === game.version)
      requireState(Date.now() - game.since >= coverPause, 'Bitte wartet noch einen Moment.')
      enter(game, game.placed === players.length ? 'gather' : 'turn')
      break
    case 'place':
      requireState(phase === 'turn' && data.version === game.version && me?.role === game.order[game.placed],
        'Nur die gerade aufgerufene Rolle kann bestätigen.')
      game.placed++
      enter(game, 'cover')
      break
    case 'next':
      requireState((phase === 'gather' || phase === 'unwrap') && data.version === game.version)
      if (phase === 'gather') game.order = shuffledRoles(players)
      else game.order.shift()
      enter(game, game.order.length ? 'unwrap' : 'finished')
      break
    case 'end':
      break
    default:
      throw new GameError('Unbekannte Aktion.', 400)
  }
  game.version++
}
