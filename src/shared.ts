export const roles = [
  'Weihnachtsmann', 'Elf', 'Rentier', 'Schneemann', 'Engel', 'Wichtel',
  'Nussknacker', 'Nikolaus', 'Christkind', 'Eisbär', 'Schneeflocke', 'Tannenbaum',
  'Weihnachtsstern', 'Zuckerstange', 'Lebkuchenmann', 'Eule', 'Polarfuchs', 'Pinguin',
  'Zimtstern', 'Glocke', 'Schneehase', 'Winterfee', 'Eichhörnchen', 'Wichtelwolf',
] as const

export type Role = typeof roles[number]
export const minPlayers = 2
export const codeLength = 6
export const nameLimit = 24
export const coverPause = 3000

export const lines = {
  test: 'Willkommen bei Wichtelwolf! Wenn ihr mich gut hören könnt, kann es losgehen.',
  intro: 'Haltet eure Geschenke bereit. Verdeckt jetzt alle eure Augen. Nur wer aufgerufen wird, darf sie öffnen.',
  cover: 'Bitte verdeckt jetzt alle wieder eure Augen.',
  finished: 'Alle Geschenke liegen unter dem Baum. Ihr dürft die Augen wieder öffnen. Frohe Weihnachten!',
}
export const instruction = 'lege jetzt dein Geschenk unter den Baum.'
export type Phase = 'lobby' | 'cover' | 'turn' | 'finished'
export type Round = {
  code: string
  shareOrigin?: string
  version: number
  phase: Phase
  host: boolean
  total: number
  ready: number
  placed: number
  role?: Role
  me?: { name: string; role?: Role; ready: boolean }
  players?: { id: string; name: string; ready: boolean }[]
}

export function cueFor(round: Round) {
  if (round.phase === 'cover') return round.placed === 0 ? 'intro' : 'cover'
  if (round.phase === 'turn' && round.role) return 'role-' + roles.indexOf(round.role)
  if (round.phase === 'finished') return 'finished'
  return null
}
