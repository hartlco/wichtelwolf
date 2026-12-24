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
  ['Leise bestätigen', 'Setz dich wieder hin und tippe auf „Ich bin bereit“. Ich bitte dich dann, deine Augen wieder zu schließen. Alle anderen halten die Augen zu, bis ich ihre Rolle aufrufe oder alle wieder schauen dürfen.'],
  ['Gemeinsam auspacken', 'Wenn alle wieder schauen dürfen, rufe ich die Rollen in zufälliger Reihenfolge noch einmal auf. Ihr seht, wer sich hinter jeder Rolle verbirgt. Wenn du dran bist, öffne das Paket mit deinem Namen. Danach tippt die Spielleitung auf „Weiter“.'],
] as const

export const openInstruction = 'jetzt darfst du dein Geschenk öffnen.'
export const lines = {
  test: 'Willkommen bei Wichtelwolf! Wenn ihr mich gut hören könnt, kann es losgehen.',
  guide: guide.map(([, text]) => text).join(' '),
  intro: [
    'Willkommen bei Wichtelwolf! Haltet euer Handy und euer Geschenk mit Namensschild bereit.',
    'Ich rufe eure geheimen Rollen nacheinander auf. Wenn deine Rolle dran ist, darfst nur du die Augen öffnen.',
    'Leg dein Geschenk leise unter den Baum und setz dich wieder hin. Tippe erst dann auf deinem Handy auf „Ich bin bereit“. Ich sage dir, wann du die Augen wieder schließen sollst.',
    'Alle anderen lassen die Augen zu. Ich sage euch, wann ihr alle wieder schauen dürft. Dann decken wir die Rollen auf und packen gemeinsam aus.',
    'Und jetzt schließt bitte alle die Augen.',
  ].join('\n'),
  gather: [
    'Alle Geschenke liegen unter dem Baum. Ihr dürft die Augen wieder öffnen!',
    'Jetzt wird die Reihenfolge neu ausgelost. Wenn deine Rolle aufgerufen wird, öffne das Paket mit deinem Namen.',
  ].join('\n'),
  finished: 'Alle Geschenke sind ausgepackt. Frohe Weihnachten!',
}
export const instruction = 'lege jetzt dein Geschenk unter den Baum.'
export const closeInstruction = 'schließe nun wieder deine Augen.'
export type Phase = 'lobby' | 'cover' | 'turn' | 'gather' | 'unwrap' | 'finished'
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
  reveal?: { role: Role; name: string; number: number }
  me?: { name: string; role?: Role; ready: boolean }
  players?: { id: string; name: string; ready: boolean }[]
}

export function cueFor(round: Round) {
  if (round.phase === 'cover') {
    if (round.placed === 0) return 'intro'
    if (round.previousRole) return 'cover-' + roles.indexOf(round.previousRole)
  }
  if (round.phase === 'turn' && round.role) return 'role-' + roles.indexOf(round.role)
  if (round.phase === 'gather') return 'gather'
  if (round.phase === 'unwrap' && round.reveal) return 'open-' + roles.indexOf(round.reveal.role)
  if (round.phase === 'finished') return 'finished'
  return null
}
