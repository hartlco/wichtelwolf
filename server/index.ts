import { mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import express, { type Request, type Response, type ErrorRequestHandler } from 'express'
import { act, GameError, newGame, newToken, view, type Game } from './game.ts'

const port = Number(process.env.PORT ?? 3000)
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error('PORT muss eine ganze Zahl zwischen 1 und 65535 sein.')
const directory = process.env.DATA_DIR ?? 'data'
const shareOrigin = process.env.PUBLIC_URL ? new URL(process.env.PUBLIC_URL).origin : undefined
const lifetime = 24 * 60 * 60 * 1000
mkdirSync(directory, { recursive: true })
const db = new DatabaseSync(join(directory, 'rounds.sqlite'))
db.exec('CREATE TABLE IF NOT EXISTS games(code TEXT PRIMARY KEY, expires INTEGER, data TEXT)')
const read = db.prepare('SELECT data FROM games WHERE code = ? AND expires > ?')
const save = db.prepare('INSERT OR REPLACE INTO games VALUES (?, ?, ?)')
const remove = db.prepare('DELETE FROM games WHERE code = ?')
const expired = db.prepare('DELETE FROM games WHERE expires <= ? RETURNING code')

function lookup(code: string): Game | null {
  const row = read.get(code, Date.now())
  return row ? JSON.parse(String(row.data)) : null
}

type Listener = { token: string; res: Response }
const streams = new Map<string, Set<Listener>>()

function snapshot(game: Game, token: string) {
  return { ...view(game, token), shareOrigin }
}

function notify(code: string, game?: Game) {
  for (const listener of streams.get(code) ?? []) {
    const { token, res } = listener
    if (!game) res.end('event: closed\ndata: {}\n\n')
    else res.write('data: ' + JSON.stringify(snapshot(game, token)) + '\n\n')
  }
}

setInterval(() => {
  for (const row of expired.all(Date.now())) notify(String(row.code))
  for (const group of streams.values()) {
    for (const { res } of group) res.write(': keep-alive\n\n')
  }
}, 15000).unref()

function tokenOf(req: Request) {
  return req.headers.cookie?.match(/(?:^|; *)ww=([a-f0-9]{64})(?:;|$)/)?.[1] ?? ''
}
function identify(res: Response, code: string, token: string) {
  res.cookie('ww', token, { httpOnly: true, sameSite: 'lax', maxAge: lifetime,
    path: '/api/rounds/' + code, secure: res.req.secure || res.req.get('x-forwarded-proto') === 'https' })
}

function load(code: string) {
  const game = lookup(code)
  if (!game) throw new GameError('Diese Runde gibt es nicht mehr. Prüfe den Code oder erstelle eine neue Runde.', 404)
  return game
}

const app = express()
const server = createServer(app)
app.disable('x-powered-by')
app.use((_req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' })
  next()
})
app.get('/health', (_req, res) => res.send('ok'))
app.use('/api', express.json({ limit: '2kb' }), (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (req.method === 'POST' && (!req.is('application/json') || !req.body || req.get('sec-fetch-site') === 'cross-site'))
    throw new GameError('Ungültige Anfrage.', 400)
  next()
})

app.post('/api/rounds', (_req, res) => {
  const token = newToken()
  let game = newGame(token)
  while (lookup(game.code)) game = newGame(token)
  save.run(game.code, Date.now() + lifetime, JSON.stringify(game))
  identify(res, game.code, token)
  res.status(201).json(snapshot(game, token))
})

app.get('/api/rounds/:code', (req, res) => {
  res.json(snapshot(load(req.params.code), tokenOf(req)))
})

app.get('/api/rounds/:code/events', (req, res) => {
  const game = lookup(req.params.code)
  const token = tokenOf(req)
  res.set({ 'Content-Type': 'text/event-stream', 'X-Accel-Buffering': 'no' })
  if (!game) return void res.end('event: closed\ndata: {}\n\n')
  const data = snapshot(game, token)
  res.write('retry: 1500\ndata: ' + JSON.stringify(data) + '\n\n')
  if (!data.host && !data.me) return void res.end()
  const group = streams.get(game.code) ?? new Set<Listener>()
  streams.set(game.code, group)
  const listener = { token, res }
  group.add(listener)
  res.on('close', () => {
    group.delete(listener)
    if (!group.size) streams.delete(game.code)
  })
})

// Reads, state changes and writes are synchronous in this single Node process.
app.post('/api/rounds/:code/:action', (req, res) => {
  const { code, action } = req.params
  const game = load(code)
  const token = tokenOf(req) || newToken()
  act(game, token, action, req.body)
  if (action === 'end') {
    remove.run(code)
    notify(code)
    return void res.json(null)
  }
  save.run(code, Date.now() + lifetime, JSON.stringify(game))
  if (action === 'join') identify(res, code, token)
  notify(code, game)
  res.json(snapshot(game, token))
})
app.use('/api', (_req, res) => res.status(404).json({ error: 'Unbekannte Anfrage.' }))

if (process.argv.includes('--dev')) {
  const { createServer: createVite } = await import('vite')
  const vite = await createVite({ server: { middlewareMode: true, hmr: { server } } })
  app.use(vite.middlewares)
} else {
  app.use(express.static('dist'))
  app.get('/runde/:code', (_req, res) => res.sendFile('index.html', { root: 'dist' }))
}

const onError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof GameError) res.status(error.status).json({ error: error.message })
  else if (error.status === 400 || error.status === 413) res.status(400).json({ error: 'Ungültige Anfrage.' })
  else {
    console.error(error)
    res.status(500).json({ error: 'Etwas ist schiefgegangen. Bitte versuche es noch einmal.' })
  }
}
app.use(onError)
server.listen(port, '0.0.0.0', () => console.log('Wichtelwolf läuft auf Port ' + port))
