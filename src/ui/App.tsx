// The screens. All rules live in the engine. This file only shows the state and sends actions.

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CAST, castById } from '../data/cast';
import { refusalReason } from '../engine/bonds';
import { BINDING_FLOOR, DINING_FLOOR, DORM_CAP, TRACK_FLOOR, WARDEN_SAID, beds, climberBunks, dormUpgrade, firstOffer, isDead, jobRefusal, newGame, saveGame, step } from '../engine/game';
import { floorByNumber } from '../engine/floors';
import { LEVEL_CAP, xpToNext } from '../engine/leveling';
import { trackPlaces } from '../engine/progress';
import { COST, PITY_AT, RATES, canPull, poolLeft } from '../engine/summon';
import type { Action, Banner, GameState, HeroDef, HeroState, Job, SummonResult } from '../engine/types';
import { PLAYING_NAME, SLOT_KEYS, createStore, readSave, slotWriter, type KeyStore, type Slot, type Store } from '../ports/saves';
import { hasVoice, speak, type Moment } from '../ports/voice';
import { Binding } from './Binding';
import { BuildingDoors, BuildingView, MendButton, hurtLine, lostDayLine } from './Buildings';
import { Climb } from './Climb';
import { COMING_SOON, FLOOR_WORDS, PLACES, ROLE_WORD, SAVES, TITLE, WARDEN, backgroundUrl, kindWords, placeLine, type Place } from './content';
import { GiftPanel, MoodTag, QuickGift, bondFill } from './Gifts';
import { CardWords, forgetIsland, Hall, Portrait, Stars } from './Hall';
import { HallmarkPanel } from './Hallmarks';
import { Dining, Reports, Track, reportStrip, skillRows, statusWord, trainingNote } from './Island';
import { Meter, Panel, WardenSays } from './parts';
import { HallNotes, RequestNote } from './Requests';
import { Boundary, RawTexts, Saves, freshSeed, type Edges, type Opening } from './Saves';
import { RunDoor, RunScreen, StonePurse } from './StoneRun';
import { CardWaits, RiseLine, TemperDoor, TemperPanel, TemperingView, WallNote } from './Tempering';

// ----- the edges of the page, with real defaults -----

const realToday = () => new Date().toLocaleDateString('en-CA');

function realDownload(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function realCopy(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // The browser said no. The screen falls back to the selected box.
  }
  return false;
}

/** The browser's storage, or null. Even reading window.localStorage can throw, so it is read inside a try. */
function browserStorage(): KeyStore | null {
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * The storage if it can be read at all, or null. A broken browser store can throw on every read. Then no slot
 * could ever be opened or erased, so the page plays in memory instead and the Saves screen says so.
 */
function readable(storage: KeyStore | null): KeyStore | null {
  if (!storage) return null;
  try {
    storage.getItem(PLAYING_NAME);
    return storage;
  } catch {
    return null;
  }
}

/** What a slot opens as: a game and the text it was read from, or a slot whose text cannot be read. */
type Boot = { kind: 'game'; game: GameState; known: string | null } | { kind: 'unreadable' };

function boot(store: Store, slot: Slot): Boot {
  const got = store.peek(slot);
  // A slot that could not be read may hold a game. A new game in its place would write over it at the first
  // move, so the page opens on Saves with no live game, as for text it cannot read.
  if (!got.ok) return { kind: 'unreadable' };
  const text = got.text;
  if (text === null) return { kind: 'game', game: newGame(freshSeed()), known: null };
  const read = readSave(text);
  if (read.ok) return { kind: 'game', game: read.game, known: text };
  // Unreadable text is never written over: the page opens on Saves with no live game.
  if (read.reason !== 'empty') return { kind: 'unreadable' };
  return { kind: 'game', game: newGame(freshSeed()), known: text };
}

export interface AppProps {
  /** The storage to keep games in. Left out, the page uses the browser's own. Null plays in memory. */
  storage?: KeyStore | null;
  download?: Edges['download'];
  copy?: Edges['copy'];
  today?: Edges['today'];
}

/**
 * The root. It holds the store, the slot this page plays and a key for the game part. The key changes only
 * when the stored game of that slot is replaced, so no state of an old game can leak into the next.
 */
export function App(props: AppProps) {
  const [store] = useState(() => createStore(readable(props.storage !== undefined ? props.storage : browserStorage())));
  const edges: Edges = { download: props.download ?? realDownload, copy: props.copy ?? realCopy, today: props.today ?? realToday };
  // The pointer is read once. After that the page writes only to the slot it opened.
  const [slot, setSlot] = useState<Slot>(() => store.playing());
  const [epoch, setEpoch] = useState(0);
  const [opening, setOpening] = useState<Opening>({});
  const [mode, setMode] = useState<'game' | 'changed' | 'saves'>('game');
  const booted = useMemo(() => boot(store, slot), [slot, epoch]);

  const replace = (to: Slot, next: Opening) => {
    // Another game is about to be shown. Nothing on its island counts as new, whatever this page saw before.
    forgetIsland();
    if (to !== slot) store.setPlaying(to);
    setSlot(to);
    setEpoch((e) => e + 1);
    setOpening(next);
    setMode('game');
  };

  const savesWithNoGame = (line?: string, onBack?: () => void) => (
    <div class="app">
      <Boundary fallback={() => <RawTexts store={store} />}>
        <Saves slot={slot} store={store} edges={edges} line={line} onBack={onBack} onReplace={replace} />
      </Boundary>
    </div>
  );

  if (mode === 'changed') {
    return (
      <div class="app">
        <Panel title={SAVES.title}>
          <p class="plain changed-elsewhere">{SAVES.changedElsewhere}</p>
          <div class="row">
            <button class="primary" onClick={() => replace(slot, {})}>
              {SAVES.loadNewest}
            </button>
            <button onClick={() => setMode('saves')}>{SAVES.title}</button>
          </div>
        </Panel>
      </div>
    );
  }
  if (mode === 'saves') return savesWithNoGame(undefined, () => setMode('changed'));
  if (booted.kind === 'unreadable') return savesWithNoGame();
  const key = slot + '.' + epoch;
  return (
    <Boundary key={key} fallback={() => savesWithNoGame(SAVES.rescue, () => replace(slot, {}))}>
      <Game key={key} slot={slot} store={store} edges={edges} initial={booted.game} known={booted.known} opening={opening} onReplace={replace} onChanged={() => setMode('changed')} />
    </Boundary>
  );
}

type View =
  | { name: 'hall' }
  | { name: 'summon' }
  | { name: 'roster' }
  | { name: 'hero'; id: string }
  | { name: 'chat'; id: string }
  | { name: 'wall' }
  | { name: 'warden' }
  | { name: 'climb' }
  | { name: 'track' }
  | { name: 'dining' }
  | { name: 'binding' }
  | { name: 'tempering' }
  | { name: 'run' }
  | { name: 'building'; id: string }
  | { name: 'report' }
  | { name: 'note'; title: string; text: string }
  | { name: 'saves'; line?: string };

/** What the app says about its own clock. */
const DAY_NOTE = 'A day passes in your Hall when you clear a new floor, or come back on a new date. Training, rest and the Chef are counted when the day turns.';

interface GameProps {
  slot: Slot;
  store: Store;
  edges: Edges;
  initial: GameState;
  /** The exact text the game was read from, or null if the slot was empty. */
  known: string | null;
  opening: Opening;
  onReplace: (to: Slot, opening: Opening) => void;
  onChanged: () => void;
}

/** The game part: one game in one slot. It saves itself after every action, and only into its own slot. */
function Game(props: GameProps) {
  const { slot, store, edges } = props;
  const today = edges.today;
  const [game, setGame] = useState<GameState>(props.initial);
  const [view, setView] = useState<View>(props.opening.saves !== undefined ? { name: 'saves', line: props.opening.saves } : { name: 'hall' });
  const [reveal, setReveal] = useState<{ results: SummonResult[]; index: number } | null>(null);
  const [toast, setToast] = useState('');
  // True while the last write did not stick.
  const [failed, setFailed] = useState(false);
  // Every action steps from the newest state, never from the one this render happened to see.
  const latest = useRef(game);
  const [writer] = useState(() => slotWriter(store, slot, props.known));
  // Once the slot has been changed somewhere else, this page never writes to it again.
  const stopped = useRef(false);

  const stop = () => {
    stopped.current = true;
    props.onChanged();
  };

  const commit = (next: GameState) => {
    latest.current = next;
    if (!stopped.current) {
      const result = writer.write(saveGame(next));
      if (result === 'changed') stop();
      else setFailed(result === 'failed');
    }
    setGame(next);
  };

  // Another tab or window wrote to this slot. Say so before this page tries to write over it.
  useEffect(() => {
    const changed = (e: StorageEvent) => {
      if (stopped.current) return;
      // A key removed by name was erased on purpose in another tab, and this page must not bring the game back.
      // A browser that drops its storage names no key: then the next move writes the game back.
      const erased = e.key === SLOT_KEYS[slot] && writer.erasedElsewhere();
      if (erased || ((e.key === SLOT_KEYS[slot] || e.key === null) && writer.changedElsewhere())) stop();
    };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);

  const dispatch = (action: Action): GameState => {
    const next = step(latest.current, action);
    if (next !== latest.current) commit(next);
    return next;
  };

  // Coming back to the Hall on a later date turns one day. The engine ignores the same date,
  // and any moment when the Hall is not open, a climb is under way or its result card is unread.
  useEffect(() => {
    const visit = () => {
      if (document.visibilityState === 'visible') dispatch({ type: 'returnTo', today: today() });
    };
    visit();
    document.addEventListener('visibilitychange', visit);
    window.addEventListener('focus', visit);
    return () => {
      document.removeEventListener('visibilitychange', visit);
      window.removeEventListener('focus', visit);
    };
  }, [game.phase, view.name, !!game.climb, !!game.lastResult, !!game.run]);

  /** The first visit to a place that has just opened is marked, so its button can drop the New badge. */
  const visit = (place: 'track' | 'dining' | 'binding') => {
    dispatch({ type: 'setFlag', flag: 'seen.' + place });
    setView({ name: place } as View);
  };

  const say = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast((t) => (t === text ? '' : t)), 3200);
  };

  // A game that was just switched to, started or loaded says which one it is. This runs after the first visit
  // above, which may turn a day, so the toast names the day the game is on now.
  useEffect(() => {
    if (props.opening.nowPlaying) say(SAVES.nowPlaying(slot, latest.current.day));
  }, []);

  const openSaves = () => setView({ name: 'saves' });

  const doPull = (banner: Banner, count: 1 | 10) => {
    const refusal = canPull(game, banner, count);
    if (refusal) {
      say(refusal === 'no beds' ? WARDEN.noBeds : refusal === 'not enough grit' ? WARDEN.noGrit : WARDEN.noKeystones);
      return;
    }
    const next = dispatch({ type: 'pull', banner, count });
    if (next.lastSummon.length) setReveal({ results: next.lastSummon, index: 0 });
  };

  const doDaily = () => {
    const before = latest.current;
    const next = dispatch({ type: 'dailyPull', today: today() });
    if (next !== before && next.lastSummon.length) setReveal({ results: next.lastSummon, index: 0 });
    // Only blame the beds when the beds are the cause.
    else if (beds(before).used >= beds(before).total) say(WARDEN.noBeds);
  };

  const openPlace = (place: Place) => {
    if (place.opens === 'summon') setView({ name: 'summon' });
    else if (place.opens === 'roster') setView({ name: 'roster' });
    else if (place.opens === 'wall') setView({ name: 'wall' });
    else if (place.opens === 'warden') setView({ name: 'warden' });
    else if (place.opens === 'climb') setView({ name: 'climb' });
    else if (place.opens === 'tempering') setView({ name: 'tempering' });
    else if (place.opens === 'building') setView({ name: 'building', id: place.id });
    else if ((place.opens === 'track' || place.opens === 'dining' || place.opens === 'binding') && place.opensAfter !== undefined && game.highestFloor >= place.opensAfter) visit(place.opens);
    else {
      // A place opens after its floor, or, for the measurers' hall, with the first measurer.
      const open = place.opens !== 'locked' ? false : place.opensAfter !== undefined ? game.highestFloor >= place.opensAfter : place.id === 'magic' && game.roster.some((h) => h.named && h.role === 'caster');
      setView({ name: 'note', title: place.label, text: open ? COMING_SOON : (place.note ?? 'Locked.') });
    }
  };

  let screen;
  // True when the screen drawn is the Hall, which says a failed write in its own strip.
  let onHall = false;
  if (reveal) {
    screen = <Reveal reveal={reveal} onNext={() => setReveal(reveal.index + 1 < reveal.results.length ? { ...reveal, index: reveal.index + 1 } : null)} />;
  } else if (view.name === 'saves') {
    screen = (
      <Saves
        slot={slot}
        live={game}
        store={store}
        edges={edges}
        unsaved={failed}
        known={writer.known}
        onChanged={stop}
        line={view.line}
        onBack={() => setView({ name: 'hall' })}
        onReplace={props.onReplace}
      />
    );
  } else if (game.phase === 'title') {
    screen = <Title onStart={() => dispatch({ type: 'begin' })} />;
  } else if (game.phase === 'pickTutorial') {
    screen = <PickTutorial onPick={(id) => dispatch({ type: 'pickTutorial', id })} />;
  } else if (game.phase === 'offer') {
    screen = (
      <Offer
        game={game}
        onAnswer={(accept, offered) => {
          // After a real offer the warden says one bright line either way and goes straight on.
          const next = dispatch({ type: 'answerOffer', accept });
          if (offered) say(next.flags.includes('session1.acceptedBinding') ? WARDEN.offerAccepted : WARDEN.offerRefused);
        }}
      />
    );
  } else if (game.phase === 'hall' && (game.run || view.name === 'run')) {
    // A stone run under way holds the screen until it is finished, as a climb does.
    screen = <RunScreen game={game} dispatch={dispatch} onBack={() => setView({ name: 'hall' })} onHero={(id) => setView({ name: 'hero', id })} />;
  } else if (game.phase === 'hall' && (game.climb || game.lastResult || view.name === 'climb')) {
    // A climb under way, or a result not yet read, holds the screen until it is finished.
    screen = <Climb game={game} dispatch={dispatch} onBack={() => setView({ name: 'hall' })} />;
  } else if (game.phase === 'firstTen' || view.name === 'summon') {
    screen = <Summon game={game} first={game.phase === 'firstTen'} onPull={doPull} onBack={() => setView({ name: 'hall' })} />;
  } else if (view.name === 'roster') {
    screen = <Roster game={game} dispatch={dispatch} onHero={(id) => setView({ name: 'hero', id })} onBack={() => setView({ name: 'hall' })} />;
  } else if (view.name === 'hero' && game.roster.some((h) => h.id === view.id)) {
    screen = <HeroPage game={game} id={view.id} dispatch={dispatch} onTalk={() => setView({ name: 'chat', id: view.id })} onBack={() => setView({ name: 'roster' })} />;
  } else if (view.name === 'chat' && game.roster.some((h) => h.id === view.id) && hasVoice(view.id)) {
    // Only a hero with a voice file can be talked to. Without one there is no Talk button, and no way here.
    screen = <Chat game={game} id={view.id} dispatch={dispatch} onBack={() => setView({ name: 'hero', id: view.id })} />;
  } else if (view.name === 'wall') {
    screen = <Wall game={game} onBack={() => setView({ name: 'hall' })} />;
  } else if (view.name === 'warden') {
    screen = <Warden game={game} dispatch={dispatch} onBack={() => setView({ name: 'hall' })} />;
  } else if (view.name === 'track' && game.highestFloor >= TRACK_FLOOR) {
    screen = <Track game={game} dispatch={dispatch} onBack={() => setView({ name: 'hall' })} />;
  } else if (view.name === 'dining' && game.highestFloor >= DINING_FLOOR) {
    screen = <Dining game={game} dispatch={dispatch} onBack={() => setView({ name: 'hall' })} />;
  } else if (view.name === 'binding' && game.highestFloor >= BINDING_FLOOR) {
    screen = <Binding game={game} dispatch={dispatch} onBack={() => setView({ name: 'hall' })} />;
  } else if (view.name === 'tempering') {
    screen = <TemperingView game={game} dispatch={dispatch} onBack={() => setView({ name: 'hall' })} onHero={(id) => setView({ name: 'hero', id })} />;
  } else if (view.name === 'building' && PLACES.some((p) => p.id === view.id)) {
    const place = PLACES.find((p) => p.id === view.id) as Place;
    screen = <BuildingView game={game} place={place} dispatch={dispatch} onBack={() => setView({ name: 'hall' })} onHero={(id) => setView({ name: 'hero', id })} />;
  } else if (view.name === 'report') {
    screen = <Reports game={game} dispatch={dispatch} onBack={() => setView({ name: 'hall' })} />;
  } else if (view.name === 'note') {
    screen = (
      <Panel title={view.title} onBack={() => setView({ name: 'hall' })}>
        <p class="system">{view.text}</p>
      </Panel>
    );
  } else {
    const b = beds(game);
    onHall = true;
    screen = (
      <div class="hall-screen">
        <header class="bar">
          <h1>{TITLE}</h1>
          <span class="purse" title="Grit">
            <i class="coin grit" /> {game.grit}
          </span>
          <span class="purse" title="Keystones">
            <i class="coin keystone" /> {game.keystones}
          </span>
          <span class="purse" title="Beds">
            Beds {b.used} of {b.total}
          </span>
          <StonePurse game={game} />
          <button class="quiet day" onClick={() => setView({ name: 'note', title: 'Day ' + game.day, text: DAY_NOTE })}>
            Day {game.day}
          </button>
          <span class="spacer" />
          <button onClick={() => setView({ name: 'roster' })}>Roster</button>
          <button onClick={() => setView({ name: 'summon' })}>Summon</button>
          <button onClick={() => setView({ name: 'wall' })}>Hall of Rest</button>
          <button onClick={() => setView({ name: 'warden' })}>Warden</button>
          {game.lastDailyPull !== today() && (
            <button class="primary" onClick={doDaily}>
              Free daily summon
            </button>
          )}
        </header>
        {(failed || !store.kept) && (
          <button class="save-failed plain" onClick={openSaves}>
            {store.kept ? SAVES.failedWrite : SAVES.noStorage}
          </button>
        )}
        {game.reports.length > 0 && (
          <button class="report-strip system" onClick={() => setView({ name: 'report' })}>
            <span>{reportStrip(game)}</span>
            <em>Read</em>
          </button>
        )}
        <CardWaits game={game} onOpen={() => setView({ name: 'tempering' })} />
        <HallNotes game={game} dispatch={dispatch} onHero={(id) => setView({ name: 'hero', id })} />
        <Hall game={game} onPlace={openPlace} onHero={(id) => setView({ name: 'hero', id })} onTalk={(id) => setView({ name: 'chat', id })} />
        <footer class="doors">
          <button class="door open" onClick={() => setView({ name: 'climb' })}>
            Rift Gate <em>{floorByNumber(game.highestFloor + 1) ? FLOOR_WORDS.doorNext(game.highestFloor + 1) : FLOOR_WORDS.doorNone}</em>
          </button>
          {game.highestFloor >= TRACK_FLOOR && (
            <button class="door open" onClick={() => visit('track')}>
              Training{' '}
              <em>
                {game.roster.filter((h) => h.job === 'training').length} of {trackPlaces(game)}
              </em>
              {!game.flags.includes('seen.track') && <b class="badge">New</b>}
            </button>
          )}
          {game.highestFloor >= BINDING_FLOOR && (
            <button class="door open" onClick={() => visit('binding')}>
              Enhancement{!game.flags.includes('seen.binding') && <b class="badge">New</b>}
            </button>
          )}
          {game.highestFloor >= DINING_FLOOR && (
            <button class="door open" onClick={() => visit('dining')}>
              Dining Hall <em>{game.meal ? 'meal ready' : game.roster.some((h) => h.job === 'cook') ? 'Chef at work' : 'no Chef'}</em>
              {!game.flags.includes('seen.dining') && <b class="badge">New</b>}
            </button>
          )}
          <RunDoor game={game} onOpen={() => setView({ name: 'run' })} />
          <TemperDoor game={game} onOpen={() => setView({ name: 'tempering' })} />
          <BuildingDoors game={game} places={PLACES} onOpen={openPlace} />
          <span class="door">Exploration <em>{game.highestFloor >= 10 ? FLOOR_WORDS.exploreLater : 'locked until floor 10'}</em></span>
          <span class="spacer" />
          <button class="door open saves-door" onClick={openSaves}>
            {SAVES.title} <em class="saves-note">{SAVES.footer(slot, store.notes()[slot]?.day ?? null)}</em>
          </button>
        </footer>
      </div>
    );
  }

  // The screens before the Hall have one quiet way to Saves, beside the screen and never inside it.
  const beforeHall = !reveal && view.name !== 'saves' && game.phase !== 'hall';
  return (
    <div class="app">
      {failed && !onHall && view.name !== 'saves' && (
        <p class="save-failed away plain" role="status">
          {SAVES.failedAway}
        </p>
      )}
      {screen}
      {beforeHall && (
        <button class="quiet corner-saves" onClick={openSaves}>
          {SAVES.title}
        </button>
      )}
      {toast && <div class="toast system">{toast}</div>}
    </div>
  );
}

function Title({ onStart }: { onStart: () => void }) {
  return (
    <button class="title-screen" style={{ backgroundImage: `linear-gradient(rgba(8,20,26,.35), rgba(8,20,26,.8)), url(${backgroundUrl('hall-island')})` }} onClick={onStart}>
      <span class="title-name">{TITLE}</span>
      <span class="system title-line">{WARDEN.titleLine}</span>
      <span class="title-start">Touch to start</span>
    </button>
  );
}

function PickTutorial({ onPick }: { onPick: (id: string) => void }) {
  const picks = CAST.filter((h) => h.tutorialPick);
  return (
    <Panel title="Choose your first hero" backdrop="hoist-ring" wide>
      <WardenSays text={WARDEN.welcome} />
      <div class="pick-row">
        {picks.map((h) => (
          <button key={h.id} class="pick" onClick={() => onPick(h.id)}>
            <Portrait hero={{ id: h.id, name: h.name, star: h.star, named: true }} />
            <strong>{h.name}</strong>
            <Stars star={h.star} />
            {placeLine(h) && <span class="muted">{placeLine(h)}</span>}
            {h.sampleLine && <q>{h.sampleLine}</q>}
          </button>
        ))}
      </div>
    </Panel>
  );
}

function Summon(props: { game: GameState; first: boolean; onPull: (banner: Banner, count: 1 | 10) => void; onBack: () => void }) {
  const { game } = props;
  const fiveLeft = poolLeft(game, 5).length > 0;
  const banner = (b: Banner, name: string) => (
    <section class={'banner ' + b}>
      <h3>{name}</h3>
      <ul class="rates">
        {RATES[b].map((r) => (
          <li key={r.star}>
            <Stars star={r.star} /> <span>{r.percent}%</span> <span class="muted">{poolLeft(game, r.star).length} left</span>
          </li>
        ))}
      </ul>
      {b === 'premium' && <p class="muted">{fiveLeft ? `Guarantee: ${game.pity} of ${PITY_AT}. Pull ${PITY_AT} is always five stars.` : 'No five star hero is left in the pool. The guarantee is paused.'}</p>}
      <div class="row">
        <button onClick={() => props.onPull(b, 1)} disabled={props.first}>
          Summon 1 <em>{COST[b].one}</em>
        </button>
        <button class={props.first && b === 'standard' ? 'primary pulse' : 'primary'} onClick={() => props.onPull(b, 10)} disabled={props.first && b !== 'standard'}>
          Summon 10 <em>{COST[b].ten}</em>
        </button>
      </div>
    </section>
  );
  const b = beds(game);
  return (
    <Panel title="Summoning Hall" onBack={props.first ? undefined : props.onBack} backdrop="hoist-ring" wide>
      {props.first && <WardenSays text={WARDEN.gift + ' ' + WARDEN.firstTen} />}
      <p class="purse-line">
        <span class="purse">
          <i class="coin grit" /> {game.grit} Grit
        </span>
        <span class="purse">
          <i class="coin keystone" /> {game.keystones} Keystones
        </span>
        <span class="purse">
          Beds {b.used} of {b.total}
        </span>
      </p>
      <div class="banners">
        {banner('premium', 'Premium Summon')}
        {banner('standard', 'Standard Summon')}
      </div>
      <p class="muted small-print">Every hero exists once. A hero you own, or one who has died, never returns to a banner. If nobody is left at a rarity, the pull falls to the next lower one, and after that to a spare hand with no name on the wall of heroes.</p>
      <details class="pool">
        <summary>Who is still in the pool</summary>
        <ul>
          {/* A retired hero who was never called can never come, so the list leaves them out. */}
          {CAST.filter((h) => !h.retired || game.everOwned.includes(h.id)).map((h) => (
            <li key={h.id} class={isDead(game, h.id) ? 'dead' : game.everOwned.includes(h.id) ? 'owned' : ''}>
              <Stars star={h.star} /> {h.name} <span class="muted">{isDead(game, h.id) ? 'dead' : game.everOwned.includes(h.id) ? 'with you' : 'in the pool'}</span>
            </li>
          ))}
        </ul>
      </details>
    </Panel>
  );
}

function Reveal(props: { reveal: { results: SummonResult[]; index: number }; onNext: () => void }) {
  const r = props.reveal.results[props.reveal.index];
  const def = castById(r.heroId);
  const line = r.named ? (WARDEN.rarity[r.star] ?? 'Common.') : WARDEN.spare;
  return (
    <button class={'reveal star-' + r.star + (r.star >= 3 ? ' fanfare' : '')} onClick={props.onNext} key={props.reveal.index}>
      <span class="reveal-count">
        {props.reveal.index + 1} of {props.reveal.results.length}
      </span>
      <span class="reveal-card">
        <Portrait hero={{ id: r.heroId, name: r.name, star: r.star, named: r.named }} />
      </span>
      <strong class="reveal-name">{r.name}</strong>
      <Stars star={r.star} />
      {def && <CardWords def={def} spoken={hasVoice(r.heroId) ? speak({ heroId: r.heroId, moment: 'why here', turn: 0 }, def.sampleLine ?? '') : ''} />}
      <span class="system">{line}</span>
      {r.pityFired && <span class="system">Guarantee reached!</span>}
      {r.fellThrough && r.named && <span class="muted">Nobody was left at {r.rolledStar} stars, so the pull fell lower.</span>}
      <span class="title-start">Tap for the next</span>
    </button>
  );
}

function Offer({ game, onAnswer }: { game: GameState; onAnswer: (accept: boolean, offered: boolean) => void }) {
  const host = game.roster.find((h) => h.id === game.tutorialHero);
  // The same rule as answerOffer, so the screen offers who the rule would bind.
  const offered = firstOffer(game);
  const best = offered ? game.lastSummon.find((r) => r.heroId === offered) : undefined;
  // The picture follows the hero on the roster: an older save can hold a result at one or two stars.
  const pictured = offered ? game.roster.find((h) => h.id === offered) : undefined;
  if (!host || !best || !pictured) {
    return (
      <Panel title="Warden" backdrop="plaza">
        <WardenSays text={WARDEN.noOffer} />
        <button class="primary" onClick={() => onAnswer(false, false)}>
          Go to the Hall
        </button>
      </Panel>
    );
  }
  return (
    <Panel title="An efficient tip" backdrop="plaza">
      <WardenSays text={WARDEN.offer(host.name, best.name)} />
      <div class="offer-pair">
        <figure>
          <Portrait hero={host} />
          <figcaption>{host.name}</figcaption>
        </figure>
        <span class="offer-arrow">takes in</span>
        <figure>
          <Portrait hero={{ id: best.heroId, name: best.name, star: pictured.star, named: true }} />
          <figcaption>{best.name}</figcaption>
        </figure>
      </div>
      <div class="row">
        <button onClick={() => onAnswer(true, true)}>Enhance</button>
        <button class="primary" onClick={() => onAnswer(false, true)}>
          No
        </button>
      </div>
    </Panel>
  );
}

function Roster(props: { game: GameState; dispatch: (a: Action) => GameState; onHero: (id: string) => void; onBack: () => void }) {
  const b = beds(props.game);
  const bunks = climberBunks(props.game);
  const next = dormUpgrade(props.game);
  const idle = props.game.roster.filter((h) => h.named && h.job === 'none').length;
  return (
    <Panel title={`Dormitory: ${b.used} of ${b.total} beds`} onBack={props.onBack} backdrop="plaza" wide>
      <p class="system upgrade-line">
        Level {props.game.dormLevel} of {DORM_CAP}. Climber bunks taken: {bunks.used} of {bunks.total}.{' '}
        {next ? (
          <>
            Next level: {next.beds} beds.{' '}
            <button class="small" disabled={props.game[next.currency] < next.cost} onClick={() => props.dispatch({ type: 'upgradeDormitory' })}>
              Upgrade <em>{next.cost + (next.currency === 'grit' ? ' Grit' : ' Keystones')}</em>
            </button>
          </>
        ) : (
          'This is the top level.'
        )}
      </p>
      {idle > 0 && (
        <p class="system upgrade-line">
          Idle: {idle}. Idle heroes lose Mood!{' '}
          <button class="small" onClick={() => props.dispatch({ type: 'restTheIdle' })}>
            Rest the idle
          </button>
        </p>
      )}
      <div class="roster">
        {props.game.roster.map((h) => {
          const tile = (
            <button key={h.id} class={'tile' + (h.named ? '' : ' spare')} onClick={() => h.named && props.onHero(h.id)}>
              <Portrait hero={h} list />
              <strong>{h.name}</strong>
              <Stars star={h.star} birth={h.birthStar} />
              <span class="muted">
                {h.named ? (h.climber ? 'Climber' : 'Trainee') : 'Spare hand'} · Lv {h.level}
              </span>
              {h.named && <span class={'status' + (h.morale < 20 || h.refusing.length > 0 || h.hurt || h.job === 'none' ? ' warn' : '')}>{statusWord(h)}</span>}
            </button>
          );
          // A hero whose liked kind is known gets one press for a gift of it, beside the tile and not inside it.
          return QuickGift.shows(props.game, h) ? (
            <div key={h.id} class="roster-cell">
              {tile}
              <QuickGift game={props.game} hero={h} dispatch={props.dispatch} />
            </div>
          ) : (
            tile
          );
        })}
      </div>
    </Panel>
  );
}

/** Trade, town and age on the hero page, each left out when missing: "Healer, a town. Age 30." */
function heroFacts(def: HeroDef): string {
  const place = placeLine(def);
  return [place ? place + '.' : '', def.age !== undefined ? `Age ${def.age}.` : ''].filter((p) => !!p).join(' ');
}

function HeroPage(props: { game: GameState; id: string; dispatch: (a: Action) => GameState; onTalk: () => void; onBack: () => void }) {
  const hero = props.game.roster.find((h) => h.id === props.id) as HeroState;
  const def = castById(hero.id);
  const atCap = hero.level >= LEVEL_CAP[hero.star];
  const bunks = climberBunks(props.game);
  const skills = skillRows(hero, props.game);
  const refusal = refusalReason(hero);
  const jobs: { job: Job; label: string }[] = [
    { job: 'none', label: 'No job' },
    { job: 'rest', label: 'Rest' },
    { job: 'training', label: 'Training' },
    { job: 'cook', label: 'Chef' },
  ];
  return (
    <Panel title={hero.name} onBack={props.onBack} backdrop="plaza" wide>
      <div class="hero-page">
        <Portrait hero={hero} cls="portrait big" />
        <div class="hero-facts">
          <p>
            <Stars star={hero.star} birth={hero.birthStar} /> <span class="muted">born {hero.birthStar} star</span>
          </p>
          <p>
            <strong>{ROLE_WORD[hero.role]}</strong> · Level {hero.level} of {LEVEL_CAP[hero.star]}
          </p>
          {def && def.trade && kindWords(def) && <p class="muted">{kindWords(def)}</p>}
          {def && heroFacts(def) && <p class="muted">{heroFacts(def)}</p>}
          <Meter label="Experience" value={atCap ? 0 : hero.xp} max={atCap ? 1 : xpToNext(hero.level, hero.birthStar)} />
          <dl class="numbers">
            <div>
              <dt>Strength</dt>
              <dd>{hero.stats.strength}</dd>
            </div>
            <div>
              <dt>Intelligence</dt>
              <dd>{hero.stats.intelligence}</dd>
            </div>
            <div>
              <dt>Stamina</dt>
              <dd>{hero.stats.stamina}</dd>
            </div>
            <div>
              <dt>Agility</dt>
              <dd>{hero.stats.agility}</dd>
            </div>
          </dl>
          <RiseLine game={props.game} hero={hero} />
          <Meter label="Mood" value={hero.morale} max={100} tone={hero.morale < 20 ? 'bad' : ''} />
          <MoodTag game={props.game} hero={hero} />
          <Meter label="Bond" value={hero.bond} max={5} fill={bondFill(hero)} />
          <Meter label="Stress" value={hero.fracture} max={5} tone="bad" />
          {refusal && (
            <p class="plain death-line">
              <span class="system">Taking a break! </span>
              {refusal}
            </p>
          )}
          {hero.hurt && (
            <p class="plain death-line">
              <span class="system">Needs a rest! </span>
              {hurtLine(props.game, hero)}
            </p>
          )}
          <MendButton game={props.game} hero={hero} dispatch={props.dispatch} />
          <RequestNote game={props.game} hero={hero} dispatch={props.dispatch} />
          <h3>Job</h3>
          <div class="row job-row">
            {jobs.map((j) => {
              const why = j.job === hero.job ? null : jobRefusal(props.game, hero.id, j.job);
              return (
                <button key={j.job} class={'small' + (hero.job === j.job ? ' primary' : '')} disabled={!!why} title={why ?? undefined} onClick={() => props.dispatch({ type: 'setJob', id: hero.id, job: j.job })}>
                  {j.label}
                </button>
              );
            })}
            {hero.job === 'training' && (
              <label class="check" title="Double progress. 10% chance each day to need a rest.">
                <input type="checkbox" checked={hero.push} onChange={(e) => props.dispatch({ type: 'setJob', id: hero.id, job: 'training', push: (e.currentTarget as HTMLInputElement).checked })} /> Intensive
              </label>
            )}
          </div>
          <p class="muted">
            {hero.hurt && lostDayLine(props.game, hero) + ' '}
            {hero.job === 'none' && 'Idle heroes lose 2 Mood on each day they do not climb.'}
            {hero.job === 'rest' && (hero.climber ? 'Resting gives a Climber 8 Mood on each day they do not climb.' : 'Resting gives a Trainee 4 Mood each day.')}
            {hero.job === 'training' && trainingNote(hero, props.game)}
            {hero.job === 'cook' && 'The Chef makes one Climbers\' Meal each day, and stays in the Hall.'}
          </p>
          <h3>Skills</h3>
          {skills.length > 0 ? (
            <ul class="skills">
              {skills.map((s) => (
                <li key={s.id}>
                  <strong>{s.name}</strong> <span class="muted">{s.tag}</span>
                  {s.carriedFrom && <span class="plain"> carried from {s.carriedFrom}</span>}
                  {s.idle && <span class="muted"> · Not yet in the fight</span>}
                  {s.stopsAt && <span class="muted"> · Max Rank {s.stopsAt}</span>}
                  <br />
                  <span class="muted">{s.what}</span>
                  {s.progress && (
                    <>
                      <br />
                      <span class="muted">Training: {s.progress}.</span>
                    </>
                  )}
                  {s.notes?.map((n) => (
                    <span key={n} class="muted skill-note">
                      <br />
                      {n}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          ) : (
            <p class="muted">Nothing shown yet.</p>
          )}
          <HallmarkPanel game={props.game} hero={hero} dispatch={props.dispatch} />
          <TemperPanel game={props.game} hero={hero} dispatch={props.dispatch} />
          <GiftPanel game={props.game} hero={hero} dispatch={props.dispatch} />
          <p class="muted">
            Floors cleared and survived: {hero.survivedClimbs}. Scars: {hero.scars}.
          </p>
          <p class="muted">
            {hero.fracture >= 5
              ? hero.climber
                ? 'Climber. Has a bunk, but cannot climb at maximum Stress.'
                : 'Trainee. Cannot climb at maximum Stress.'
              : !hero.climber
                ? 'Trainee. Stays in the Hall until given a Climber bunk.'
                : hero.job === 'cook'
                  ? 'Climber. Has a bunk, but the Chef does not climb.'
                  : hero.refusing.length > 0 || hero.hurt
                    ? 'Climber. Has a bunk, but cannot be sent up right now.'
                    : 'Climber. Has a bunk and may be sent through the Rift Gate.'}{' '}
            Climber bunks taken: {bunks.used} of {bunks.total}.
          </p>
          <div class="row">
            {hasVoice(hero.id) && (
              <button class="primary" onClick={props.onTalk}>
                Talk
              </button>
            )}
            <button disabled={!hero.climber && bunks.used >= bunks.total} onClick={() => props.dispatch({ type: 'setClimber', id: hero.id, climber: !hero.climber })}>
              {hero.climber ? 'Move to trainees (minus 10 Mood)' : 'Make a climber'}
            </button>
          </div>
        </div>
      </div>
    </Panel>
  );
}

const PROMPTS: { label: string; moment: Moment }[] = [
  { label: 'How are you holding up?', moment: 'to the Master' },
  { label: 'Tell me about home.', moment: 'old life' },
  { label: 'Why do you think you are here?', moment: 'why here' },
  { label: 'Anything on your mind?', moment: 'any' },
];

function Chat(props: { game: GameState; id: string; dispatch: (a: Action) => GameState; onBack: () => void }) {
  const hero = props.game.roster.find((h) => h.id === props.id) as HeroState;
  const def = castById(hero.id);
  const turn = useRef(0);
  const [lines, setLines] = useState<{ who: string; text: string }[]>([]);
  const [draft, setDraft] = useState('');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.scrollTo(0, box.current.scrollHeight);
  }, [lines.length]);

  const ask = (text: string, moment: Moment) => {
    const reply = speak({ heroId: hero.id, moment, turn: turn.current++ }, def?.sampleLine ?? '...');
    setLines((l) => [...l, { who: 'Master', text }, { who: hero.name, text: reply }].slice(-24));
    // The first real talk with someone is worth one step of bond. The engine gives it once.
    props.dispatch({ type: 'firstTalk', id: hero.id });
  };

  const last = [...lines].reverse().find((l) => l.who === hero.name);
  return (
    <div class="chat-screen" style={{ backgroundImage: `linear-gradient(rgba(8,20,26,.2), rgba(8,20,26,.85)), url(${backgroundUrl('plaza')})` }}>
      <button class="quiet chat-back" onClick={props.onBack}>
        Back
      </button>
      <Portrait hero={hero} cls="portrait chat-portrait" />
      <div class="vn-box">
        <span class="name-tag">{hero.name}</span>
        <p class="vn-line">{last ? last.text : 'The bell by the bunk hums. They are listening.'}</p>
        <div class="backlog" ref={box}>
          {lines.slice(0, -1).map((l, i) => (
            <p key={i} class={l.who === 'Master' ? 'me' : ''}>
              <b>{l.who}:</b> {l.text}
            </p>
          ))}
        </div>
        <div class="chips">
          {PROMPTS.map((p) => (
            <button key={p.label} class="small" onClick={() => ask(p.label, p.moment)}>
              {p.label}
            </button>
          ))}
        </div>
        <form
          class="row"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) {
              ask(draft.trim(), turn.current % 2 ? 'any' : 'to the Master');
              setDraft('');
            }
          }}
        >
          <input id="chat-input" value={draft} onInput={(e) => setDraft((e.currentTarget as HTMLInputElement).value)} placeholder="Say something through the bell" />
          <button class="primary" type="submit">
            Send
          </button>
        </form>
        <p class="muted small-print">Stand in voice: for now each reply is one of the lines written in this hero's own file. Live voices come later.</p>
      </div>
    </div>
  );
}

function Wall({ game, onBack }: { game: GameState; onBack: () => void }) {
  return (
    <Panel title="The Plumb Wall" onBack={onBack} backdrop="plumb-wall">
      {game.ossuary.length === 0 ? (
        <p class="plain">No names yet.</p>
      ) : (
        <ol class="wall">
          {game.ossuary.map((d) => (
            <li key={d.id}>
              <strong>{d.name}</strong>
              <Stars star={d.star} />
              <WallNote game={game} dead={d} />
              <span class="plain">
                Dead.{' '}
                {d.cause === 'synthesis' ? `Bound into ${d.party[0] ?? 'another'}.` : d.cause === 'floor' ? `Killed on floor ${d.floor}${d.party.length > 1 ? ', climbing with ' + d.party.filter((n) => n !== d.name).join(', ') : ', alone'}.` : 'Lost.'}
              </span>
            </li>
          ))}
        </ol>
      )}
      <p class="muted small-print">The app calls this the Hall of Rest. The people who live here call it the Plumb Wall, and they cut the names themselves.</p>
    </Panel>
  );
}

function Warden({ game, dispatch, onBack }: { game: GameState; dispatch: (a: Action) => GameState; onBack: () => void }) {
  const day = Math.floor(Date.now() / 86400000);
  // He says the sentence that sounds wrong once: on a result card, or here if a death came some other way first.
  const [aside] = useState(() => game.ossuary.length > 0 && !game.flags.includes(WARDEN_SAID));
  useEffect(() => {
    if (aside) dispatch({ type: 'setFlag', flag: WARDEN_SAID });
  }, []);
  return (
    <Panel title="Warden Sorrel" onBack={onBack} backdrop="plaza">
      <WardenSays text={aside ? WARDEN.rest + ' ' + WARDEN.wrongOne : 'Good day, Master! Remember the board.'} />
      <ol class="tips system">
        {WARDEN.tips.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ol>
      <p class="rumor">Rumor: {WARDEN.rumors[day % WARDEN.rumors.length]}</p>
    </Panel>
  );
}
