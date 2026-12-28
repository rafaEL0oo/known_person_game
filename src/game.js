export function shuffle(items) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function makeDeck(words, previous) {
  const deck = shuffle([...new Set(words.map(w => w.trim()).filter(Boolean))])
  if (deck.length > 1 && deck[0] === previous) {
    const i = 1 + Math.floor(Math.random() * (deck.length - 1))
    ;[deck[0], deck[i]] = [deck[i], deck[0]]
  }
  return deck
}

export function newGame(deck, teams, seconds) {
  // Alternate teams while giving every player exactly one turn.
  const turns = []
  for (let i = 0; i < Math.max(...teams.map(t => t.length)); i++) {
    teams.forEach((players, team) => {
      if (players[i]) turns.push({ team, name: players[i] })
    })
  }
  return {
    deck, teams, turns, turn: 0, phase: 'ready', scores: [0, 0],
    duration: seconds * 1000, remaining: seconds * 1000, history: [],
  }
}

export function gameReducer(state, { type, now, refill }) {
  const { phase, remaining, duration, deck, turns, turn, history } = state
  if (type === 'play' && (phase === 'ready' || phase === 'paused')) {
    return { ...state, phase: 'playing', deadline: now + remaining }
  }
  const active = phase === 'playing'
  if (!active && !(phase === 'paused' && type === 'end')) return state

  const left = active ? state.deadline - now : remaining
  const player = turns[turn]
  const next = () => deck.length === 1 ? refill : deck.slice(1)
  if (left <= 0 || type === 'end') {
    return {
      ...state, turn: turn + 1, remaining: duration, deck: next(),
      phase: turn + 1 === turns.length ? 'finished' : 'ready',
      history: [{ ...player, type: 'end' }, ...history],
    }
  }
  if (type === 'pause') return { ...state, phase: 'paused', remaining: left }
  if (type === 'tick') return { ...state, remaining: left }
  if (type !== 'correct' && type !== 'skip') return state

  const points = type === 'correct' ? 2 : -1
  const scores = [...state.scores]
  scores[player.team] += points
  return {
    ...state, remaining: left, scores, deck: next(),
    history: [{ ...player, type, points, word: deck[0] }, ...history],
  }
}
