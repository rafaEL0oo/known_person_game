import { useEffect, useRef, useState } from 'react'
import Logo from '/images/knownPersonGameLogo.png'
import characters from './characters.json'

const cards = new Map(characters.map(({ name, forbidden }) => [name, forbidden]))
const names = [...cards.keys()]
import { gameReducer, makeDeck, newGame, shuffle } from './game'

const icons = {
  people: 'M15 20v-2a6 5 0 0 0-12 0v2 M9 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 1 0 0 7 M16 4q6 3 0 6 M18 14q4 1 3 6',
  clock: 'M12 5a8 8 0 1 0 .01 0 M10 2h4 M12 9v4l3 2 M18 7l2-2',
  shuffle: 'M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3 M3 18h2q2 0 5-4 M14 10q3-4 5-4h2m-3-3 3 3-3 3',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  plus: 'M5 12h14M12 5v14',
}
function Icon({ id }) {
  return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[id]} /></svg>
}

function Teams({ teams, scores, active }) {
  return <div className="pair">
    {teams.map((names, i) => <div key={i} className={'team ' + (active === i ? 'active' : '')}>
      <h3>Drużyna {'AB'[i]}</h3>
      {scores && <b>{scores[i]}</b>}
      {active == null && <p>{names.join(', ') || '—'}</p>}
    </div>)}
  </div>
}

function Setup({ players, setPlayers, seconds, setSeconds, start }) {
  const [name, setName] = useState('')
  const input = useRef(null)
  const teams = [0, 1].map(i => players.filter(p => p.team === i).map(p => p.name))
  const ready = teams.every(t => t.length) && teams.flat().length === players.length

  function add(event) {
    event.preventDefault()
    if (!name.trim()) return
    const team = ready ? Number(teams[0].length > teams[1].length) : null
    setPlayers([...players, { name: name.trim(), team }])
    setName('')
    input.current.focus()
  }
  function draw() {
    setPlayers(shuffle(players).map((p, i) => ({ ...p, team: i % 2 })))
  }

  return <div className="setup">
    <section className="panel stack">
      <h2><Icon id="people" /> Gracze <small>{players.length}</small></h2>
      <form onSubmit={add}>
        <input ref={input} placeholder="Imię gracza" aria-label="Imię gracza" autoComplete="off"
          value={name} onChange={e => setName(e.target.value)} />
        <button className="yellow" disabled={!name.trim()}><Icon id="plus" />Dodaj</button>
      </form>
      <div className="chips">
        {players.map((p, i) => <button key={i} aria-label={'Usuń ' + p.name}
          onClick={() => setPlayers(players.filter((_, j) => i !== j))}>{p.name} ×</button>)}
        {!players.length && <p>Dodaj co najmniej 2 osoby.</p>}
      </div>
      <button disabled={players.length < 2} onClick={draw}><Icon id="shuffle" />{ready ? 'Losuj ponownie' : 'Wylosuj drużyny'}</button>
      <Teams teams={teams} />
    </section>
    <section className="panel stack">
      <h2><Icon id="clock" /> Czas tury</h2>
      <div className="times">{[60, 90, 120].map(s =>
        <button key={s} aria-pressed={seconds === s} onClick={() => setSeconds(s)}>{s} s</button>)}</div>
      <div className="rules">
        <h3>Jak grać?</h3>
        <p>Opisz postać bez podawania jej imienia, nazwiska ani <strong>3 zakazanych słów</strong>. Każdy podpowiada raz.</p>
        <div><strong>+2</strong> Odgadnięte <strong>−1</strong> Pominięte</div>
      </div>
      <button className="primary" disabled={!ready} onClick={() => start(teams)}>Rozpocznij grę <Icon id="arrow" /></button>
    </section>
  </div>
}

function Match({ game, send, back, replay }) {
  const { teams, scores, turns, turn, phase, remaining, duration, deck, history } = game
  const player = turns[turn]
  const playing = phase === 'playing'
  const difference = scores[0] - scores[1]
  return <section className="panel stack match">
    {player ? <h2>Tura {turn + 1} z {turns.length} · {player.name}</h2>
      : <h2>{difference ? 'Wygrywa drużyna ' + (difference > 0 ? 'A' : 'B') + '!' : 'Remis!'}</h2>}
    <Teams teams={teams} scores={scores} active={player?.team} />
    {phase === 'ready' ? <>
      <p>Przekaż urządzenie osobie, która podpowiada.</p>
      <button className="primary" onClick={() => send('play')}>Zaczynam · {duration / 1000} s <Icon id="arrow" /></button>
    </> : phase === 'finished' ?
      <button className="primary" onClick={replay}>Zagraj ponownie</button> : <>
      <div className={remaining <= 10000 ? 'timer urgent' : 'timer'}>
        <progress value={remaining} max={duration} aria-label="Pozostały czas" />
        {Math.ceil(remaining / 1000)} s
      </div>
      <div className="card" aria-live="polite" aria-atomic="true">
        {playing ? <>
          <h3>{deck[0]}</h3>
          <p>Zakazane słowa</p>
          <ul>{cards.get(deck[0]).map(word => <li key={word}>{word}</li>)}</ul>
        </> : <h3>Pauza</h3>}
      </div>
      <div className="pair actions">
        <button disabled={!playing} className="green" onClick={() => send('correct')}>Odgadnięte +2</button>
        <button disabled={!playing} className="yellow" onClick={() => send('skip')}>Pomiń −1</button>
      </div>
      <div className="pair">
        <button onClick={() => send(playing ? 'pause' : 'play')}>{playing ? 'Pauza' : 'Wznów'}</button>
        <button onClick={() => send('end')}>Zakończ turę</button>
      </div>
    </>}
    <details>
      <summary>Historia gry ({history.length})</summary>
      <ol>{history.map((h, i) => <li key={history.length - i}>
        {'AB'[h.team]} · {h.name} — {h.type === 'end' ? 'koniec tury' : h.word}
        {h.points && <strong>{h.points > 0 ? '+2' : '−1'}</strong>}
      </li>)}</ol>
    </details>
    <button className="link" onClick={back}>Powrót do ustawień</button>
  </section>
}

export default function KnownPersonGame() {
  const [players, setPlayers] = useState([])
  const [seconds, setSeconds] = useState(60)
  const [game, setGame] = useState(null)
  const [unused, setUnused] = useState(() => makeDeck(names))
  const deadline = game?.phase === 'playing' ? game.deadline : null
  const last = game?.deck.length === 1 ? game.deck[0] : null

  function send(type) {
    const now = Date.now()
    const refill = last ? makeDeck(names, last) : null
    setGame(current => gameReducer(current, { type, now, refill }))
  }

  useEffect(() => {
    if (!deadline) return
    const refill = last ? makeDeck(names, last) : null
    function tick() {
      const now = Date.now()
      setGame(current => current?.deadline === deadline && current.phase === 'playing'
        ? gameReducer(current, { type: 'tick', now, refill }) : current)
    }
    const timer = setInterval(tick, 100)
    return () => clearInterval(timer)
  }, [deadline, last])

  function back() {
    const shown = ['playing', 'paused'].includes(game.phase)
    setUnused(shown ? (last ? makeDeck(names, last) : game.deck.slice(1)) : game.deck)
    setGame(null)
  }

  return <main>
    {!game && <a className="more-games" href="https://rafael0oo.github.io/party_games_site/">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="2" y="2" width="6" height="6" rx="1.5" />
        <rect x="12" y="2" width="6" height="6" rx="1.5" />
        <rect x="2" y="12" width="6" height="6" rx="1.5" />
        <rect x="12" y="12" width="6" height="6" rx="1.5" />
      </svg>
      Zobacz więcej gier
    </a>}
    <header>
      <img src={Logo} alt="" />
      <h1>Zgadnij <span>postać!</span></h1>
    </header>
    {game ? <Match game={game} send={send} back={back}
      replay={() => setGame(newGame(game.deck, game.teams, seconds))} />
      : <Setup {...{ players, setPlayers, seconds, setSeconds }} start={teams => setGame(newGame(unused, teams, seconds))} />}
    {!game && <footer>Jedno urządzenie · Dwie drużyny · {names.length} postaci</footer>}
  </main>
}
