import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gameReducer, makeDeck, newGame } from './game.js'

const cards = JSON.parse(readFileSync(new URL('./characters.json', import.meta.url)))
const words = cards.map(card => card.name)
const normalize = text => text.trim().toLowerCase()

test('każda postać ma unikalną nazwę i trzy różne zakazane słowa', () => {
  assert.equal(new Set(words.map(normalize)).size, cards.length)
  for (const { name, forbidden } of cards) {
    assert.equal(forbidden.length, 3, name)
    assert.equal(new Set(forbidden.map(normalize)).size, 3, name)
    assert.ok([name, ...forbidden].every(text => text && text === text.trim()), name)
    assert.ok(!forbidden.map(normalize).includes(normalize(name)), name)
  }
})
const teams = [['Ada', 'Iga'], ['Jan']]
const start = () => gameReducer(newGame(words, teams, 60), { type: 'play', now: 0 })

test('każda akcja zmienia wynik i hasło dokładnie raz', () => {
  let game = start()
  for (let i = 0; i < 100; i++) {
    const action = { type: i % 2 ? 'skip' : 'correct', now: 1 }
    const next = gameReducer(game, action)
    assert.deepEqual(next, gameReducer(game, action))
    assert.equal(next.history[0].word, words[i])
    assert.equal(next.deck[0], words[i + 1])
    game = next
  }
  assert.deepEqual(game.scores, [50, 0])
  assert.equal(game.history.length, 100)
})

test('pauza blokuje akcje i zachowuje pozostały czas', () => {
  const paused = gameReducer(start(), { type: 'pause', now: 1550 })
  for (const type of ['correct', 'skip', 'tick']) {
    assert.equal(gameReducer(paused, { type, now: 99000 }), paused)
  }
  const resumed = gameReducer(paused, { type: 'play', now: 100000 })
  assert.equal(resumed.deadline, 158450)
})

test('limit czasu i ręczny koniec nie przekazują jednej tury dwukrotnie', () => {
  let game = gameReducer(start(), { type: 'correct', now: 59999 })
  game = gameReducer(game, { type: 'correct', now: 60000 })
  assert.deepEqual(game.scores, [2, 0])
  assert.equal(game.turn, 1)
  assert.equal(game.deck[0], words[2])
  assert.equal(gameReducer(game, { type: 'end', now: 60000 }), game)
  game = gameReducer(game, { type: 'play', now: 61000 })
  game = gameReducer(game, { type: 'skip', now: 61050 })
  game = gameReducer(game, { type: 'end', now: 62000 })
  assert.deepEqual(game.scores, [2, -1])
  assert.equal(game.turns[game.turn].name, 'Iga')
  game = gameReducer(game, { type: 'play', now: 63000 })
  game = gameReducer(game, { type: 'tick', now: 124000 })
  assert.equal(game.phase, 'finished')
  assert.equal(newGame(game.deck, teams, 60).deck[0], words[5])
})

test('pełna talia ma unikalne hasła i nie powtarza ostatniego na granicy talii', () => {
  const first = makeDeck(words)
  assert.equal(first.length, words.length)
  assert.deepEqual(makeDeck([' Ada ', 'Ada', '', 'Jan'], 'Jan'), ['Ada', 'Jan'])
  let game = gameReducer(newGame(first, teams, 60), { type: 'play', now: 0 })
  const refill = makeDeck(words, first.at(-1))
  for (const word of first) {
    assert.equal(game.deck[0], word)
    game = gameReducer(game, { type: 'skip', now: 1, refill })
  }
  assert.equal(game.deck.length, words.length)
  assert.notEqual(game.deck[0], game.history[0].word)
  assert.deepEqual(new Set(game.deck), new Set(words))
})
