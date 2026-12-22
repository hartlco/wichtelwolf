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

export const guide = [
  ['Geschenke vorbereiten', 'Schreibt auf das Namensschild nur den Namen der Person, die das Geschenk bekommt.'],
  ['Gemeinsam beitreten', 'Erstellt eine Runde auf einem Gerät mit Lautsprecher. Alle scannen den QR-Code mit ihrem Handy, auch die Spielleitung.'],
  ['Geheime Rolle ziehen', 'Gebt euren Namen ein und zieht eure Rolle. Merkt sie euch und verdeckt die Karte. Wenn alle bereit sind, startet die Spielleitung die Bescherung.'],
  ['Augen zu und lauschen', 'Schließt die Augen, sobald ich euch darum bitte. Nur die aufgerufene Rolle darf die Augen öffnen und ihr Geschenk leise unter den Baum legen.'],
  ['Leise bestätigen', 'Setz dich wieder hin und tippe auf „Ich bin bereit“. Ich bitte dich dann, deine Augen wieder zu schließen. Alle anderen halten die Augen zu, bis sie dran sind oder die Bescherung vorbei ist.'],
] as const

export const lines = {
  test: 'Willkommen bei Wichtelwolf! Wenn ihr mich gut hören könnt, kann es losgehen.',
  guide: guide.map(([, text]) => text).join(' '),
  intro: [
    'Willkommen bei Wichtelwolf! Haltet euer Handy und euer Geschenk mit Namensschild bereit.',
    'Ich rufe eure geheimen Rollen nacheinander auf. Wenn deine Rolle dran ist, darfst nur du die Augen öffnen.',
    'Leg dein Geschenk leise unter den Baum und setz dich wieder hin. Tippe erst dann auf deinem Handy auf „Ich bin bereit“. Ich sage dir, wann du die Augen wieder schließen sollst.',
    'Alle anderen lassen die Augen zu. Am Ende sage ich euch, wann ihr alle wieder schauen dürft.',
    'Und jetzt schließt bitte alle die Augen.',
  ].join('\n'),
  finished: 'Alle Geschenke liegen unter dem Baum. Ihr dürft die Augen wieder öffnen. Frohe Weihnachten!',
}
export const instruction = 'lege jetzt dein Geschenk unter den Baum.'
export const closeInstruction = 'schließe nun wieder deine Augen.'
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
  previousRole?: Role
  me?: { name: string; role?: Role; ready: boolean }
  players?: { id: string; name: string; ready: boolean }[]
}

export function cueFor(round: Round) {
  if (round.phase === 'cover') {
    if (round.placed === 0) return 'intro'
    if (round.previousRole) return 'cover-' + roles.indexOf(round.previousRole)
  }
  if (round.phase === 'turn' && round.role) return 'role-' + roles.indexOf(round.role)
  if (round.phase === 'finished') return 'finished'
  return null
}
