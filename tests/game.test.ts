import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { act, GameError, newGame, view, type Game } from '../server/game.ts'
import { coverPause, cueFor, roles } from '../src/shared.ts'

const host = 'host-secret'
function join(game: Game, name: string, token = 'secret-' + name) {
  act(game, token, 'join', { name })
  act(game, token, 'draw', {})
  act(game, token, 'remember', {})
  return token
}

test('the last player draws the last unique role, with no redraw or extra seat', () => {
  const game = newGame(host)
  for (const role of roles) join(game, String(roles.indexOf(role)))
  assert.equal(new Set(game.players.map(p => p.role)).size, roles.length)
  assert.throws(() => join(game, 'Zuviel'), GameError)
  assert.throws(() => act(game, game.players[0].token, 'draw', {}), GameError)
  for (const i of roles.keys()) {
    assert.ok(existsSync('public/audio/role-' + i + '.mp3'))
    assert.ok(existsSync('public/audio/cover-' + i + '.mp3'))
    assert.ok(existsSync('public/audio/open-' + i + '.mp3'))
  }
})

test('personal snapshots redact roles, tokens and queue even from the host', () => {
  const game = newGame(host)
  const me = join(game, 'Evi')
  join(game, 'Tom')
  const admin = view(game, host)
  assert.deepEqual(admin.players?.map(p => Object.keys(p).sort()), [['id', 'name', 'ready'], ['id', 'name', 'ready']])
  for (const token of ['', host, me]) {
    const data = view(game, token)
    assert.equal(data.me?.role, token === me ? game.players[0].role : undefined)
    if (token !== host) assert.equal(data.players, undefined)
    assert.ok(!JSON.stringify(data).includes('secret'))
  }
  act(game, host, 'start', {})
  const snapshot = view(game, host)
  assert.equal('order' in snapshot, false)
  assert.equal(snapshot.players, undefined)
  assert.equal(snapshot.role, undefined)
  assert.equal(snapshot.previousRole, undefined)
})

test('invalid names, duplicate joins, premature start and unauthorized actions are rejected', () => {
  const game = newGame(host)
  for (const name of ['', '  ', 'a'.repeat(25), '\u0000']) assert.throws(() => join(game, name), GameError)
  const token = join(game, ' Sophie ')
  assert.throws(() => join(game, 'sophie'), /vergeben/)
  assert.throws(() => join(game, 'Sofie', token), GameError)
  assert.throws(() => act(game, host, 'start', {}), GameError)
  act(game, host, 'join', { name: 'Max' })
  assert.throws(() => act(game, host, 'remember', {}), GameError)
  act(game, host, 'draw', {})
  assert.throws(() => act(game, host, 'start', {}), GameError)
  for (const action of ['start', 'remove', 'advance', 'next', 'end']) {
    assert.throws(() => act(game, token, action, {}), /Spielleitung/)
  }
  act(game, host, 'remove', { id: game.players[0].id })
  assert.equal(view(game, token).me, undefined)
  join(game, 'Sophie')
  act(game, host, 'remember', {})
  act(game, host, 'start', {})
  assert.throws(() => join(game, 'Late'), GameError)
  assert.throws(() => act(game, host, 'remove', { id: game.players[0].id }), GameError)
})

test('every turn needs a cover pause and exactly one matching confirmation', () => {
  const game = newGame(host)
  for (const i of roles.keys()) join(game, 'Wichtel ' + i)
  act(game, host, 'start', {})
  assert.equal(cueFor(view(game, host)), 'intro')
  for (let n = 0; n <= game.players.length; n++) {
    const version = game.version
    assert.equal(game.phase, 'cover')
    assert.equal(view(game, host).reveal, undefined)
    assert.throws(() => act(game, host, 'next', { version }), GameError)
    assert.equal(view(game, host).role, undefined)
    assert.throws(() => act(game, host, 'advance', { version }), GameError)
    game.since -= coverPause
    assert.throws(() => act(game, host, 'advance', { version: version - 2 }), GameError)
    act(game, host, 'advance', { version })
    if (n === game.players.length) break
    const state = view(game, host)
    assert.equal(state.phase, 'turn')
    assert.equal(state.reveal, undefined)
    assert.equal(view(game, '').role, undefined)
    assert.equal(state.previousRole, undefined)
    assert.equal(state.placed, n)
    assert.ok(state.role)
    assert.equal(cueFor(state), 'role-' + roles.indexOf(state.role))
    for (const p of game.players.filter(p => p.role !== state.role))
      assert.throws(() => act(game, p.token, 'place', { version: state.version }), GameError)
    const active = game.players.find(p => p.role === state.role)!
    act(game, active.token, 'place', { version: state.version })
    assert.throws(() => act(game, active.token, 'place', { version: state.version }), GameError)
    const cover = view(game, host)
    assert.equal(cover.previousRole, state.role)
    assert.equal(view(game, active.token).previousRole, state.role)
    assert.equal(view(game, '').previousRole, undefined)
    assert.equal(cueFor(cover), 'cover-' + roles.indexOf(state.role))
  }
  assert.equal(game.phase, 'gather')
  assert.equal(game.placed, roles.length)
  assert.equal(new Set(game.order).size, roles.length)
  assert.equal(view(game, host).previousRole, undefined)
  assert.equal(view(game, host).reveal, undefined)
  assert.equal(cueFor(view(game, host)), 'gather')
  assert.throws(() => act(game, host, 'advance', { version: game.version }), GameError)
})

test('only the host steps through the freshly drawn queue, revealing one name per role', () => {
  const game = newGame(host)
  for (let i = 0; i < 6; i++) join(game, 'Wichtel ' + i)
  const placement = game.players.map(p => p.role!)
  game.order = placement
  game.placed = placement.length
  game.phase = 'gather'
  const seen = new Set()
  for (let n = 1; n <= game.players.length; n++) {
    const version = game.version
    for (const p of game.players) assert.throws(() => act(game, p.token, 'next', { version }), /Spielleitung/)
    act(game, host, 'next', { version })
    assert.notEqual(game.order, placement)
    assert.throws(() => act(game, host, 'next', { version }), GameError)
    const state = view(game, host)
    assert.equal(state.phase, 'unwrap')
    assert.equal('order' in state, false)
    assert.equal(state.players, undefined)
    assert.equal(state.previousRole, undefined)
    assert.equal(view(game, '').reveal, undefined)
    assert.equal(cueFor(view(game, '')), null)
    const reveal = state.reveal!
    assert.equal(reveal.number, n)
    assert.equal(reveal.name, game.players.find(p => p.role === reveal.role)!.name)
    assert.equal(cueFor(state), 'open-' + roles.indexOf(reveal.role))
    for (const p of game.players) {
      assert.deepEqual(view(game, p.token).reveal, reveal)
      assert.throws(() => act(game, p.token, 'place', { version: game.version }), GameError)
    }
    assert.deepEqual(view(JSON.parse(JSON.stringify(game)), host), state)
    seen.add(reveal.role)
  }
  assert.deepEqual(seen, new Set(placement))
  act(game, host, 'next', { version: game.version })
  assert.equal(game.phase, 'finished')
  assert.equal(view(game, host).reveal, undefined)
  assert.equal(cueFor(view(game, host)), 'finished')
  assert.throws(() => act(game, host, 'next', { version: game.version }), GameError)
})
