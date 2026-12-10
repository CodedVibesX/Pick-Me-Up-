// The screens of the stone run: the door in the Hall footer, the run itself, stones in hand and stones a clear
// paid. The app calls it the Daily Expedition. The log is the people's own, in their plain words.

import { useState } from 'preact/hooks';
import { RUN_FLOOR, RUN_LINES, RUN_STONES, canRun, hurtChance, runChances, runRefusal, secondChance, standingOf, stoneOfDay, type RunRefusal } from '../engine/stoneRun';
import type { GameState, HeroState, RunState, Stone } from '../engine/types';
import { STONE_PICTURE, nameList } from './content';
import { Stars } from './Hall';
import { Panel, ThingPicture } from './parts';
import type { DoorSlot, GameSlot, ReportWords, ResultSlot, ViewSlot } from './slots';
import './css/stoneRun.css';

const STONE_NAME: Record<Stone, string> = { ember: 'Ember', tide: 'Tide', gale: 'Gale' };
const plural = (n: number) => (n === 1 ? '' : 's');

/** Every sentence of the stone run on screen. A test runs the dash check over every string here. */
export const RUN_WORDS = {
  /** What the app calls the door. */
  door: 'Daily Expedition',
  /** The note on the door before its floor is cleared. */
  locked: (floor: number) => `locked until floor ${floor}`,
  /** The names of the three stones, as the app says them. */
  stones: STONE_NAME,
  /** The note on the door once it is open: today's stone, and whether today's trip is still to do. */
  doorNote: (stone: string, open: boolean) => (open ? `${stone} stone today!` : `${stone} stone today, done`),
  todayStone: (stone: string) => `Today's stone: ${stone}.`,
  pitch: 'Pick one to three heroes. If anyone stays on their feet, they bring home a stone, and each of them gets a little skill practice too!',
  pickHint: 'Tap a hero to pick them. Tap again to take them out.',
  whoStays: 'Heroes who are hurt, taking a break or at full Stress stay home, and so do the Chef and spare hands.',
  nobodyFit: 'Nobody is fit to go today.',
  climber: 'Climber',
  trainee: 'Trainee',
  picked: 'Picked',
  level: (n: number) => `Level ${n}`,
  chanceHead: 'Chance to come back hurt:',
  chance: (name: string, n: number) => `${name}: ${n} in 100`,
  hurtMeans: 'Hurt means no climbs and no training for two days.',
  start: 'Set out',
  refused: {
    shut: `The Daily Expedition opens after floor ${RUN_FLOOR}.`,
    spent: "Today's expedition is done! A new one opens when the day turns.",
    busy: 'Finish the climb or the card that is open first.',
    party: 'Pick one to three heroes.',
    unfit: 'Someone picked cannot go today.',
  } as Record<RunRefusal, string>,
  /** The refusal while a Promotion card was left open, naming it. */
  cardOpen: (name: string) => `Finish ${name}'s Promotion card first! It waits in the Hall.`,
  inHand: (n: number, stone: string) => (n === 0 ? 'Nothing in hand yet.' : `In hand: ${n} ${stone} stone${plural(n)}.`),
  choiceHead: 'Keep going, or come home?',
  secondChance: (n: number) => `Keep going: ${n} in 100 to find a second stone.`,
  onChanceHead: 'Chance to come back hurt if they keep going:',
  keepGoing: 'Keep going',
  comeHome: 'Come home',
  cardTitle: 'Expedition complete!',
  brought: (n: number, stone: string) => (n === 0 ? 'Brought home: nothing this time.' : `Brought home: ${n} ${stone} stone${plural(n)}!`),
  learned: (names: string) => `Skill practice for ${names}!`,
  hurtOut: (names: string) => `Hurt: ${names}. No climbs and no training for two days.`,
  close: 'Close',
  purseTitle: 'Stones',
  /** The result card line for stones a first clear paid, such as "+1 Ember stone, +1 Tide stone, +1 Gale stone." */
  paid: (parts: string) => `${parts}.`,
  paidOne: (n: number, stone: string) => `+${n} ${stone} stone${plural(n)}`,
  /** The hall report line on the clear that opens the door. */
  opened: 'The Daily Expedition is open! One trip a day, for stones.',
  /** The people's log lines, kept in the engine, here so the dash check reads them too. */
  log: RUN_LINES,
};

const runOpen = (game: GameState) => game.highestFloor >= RUN_FLOOR;

/** The Daily Expedition door in the Hall footer. Before its floor, the words it has always had. */
export function RunDoor(props: DoorSlot) {
  const { game } = props;
  if (!runOpen(game)) {
    return (
      <span class="door">
        {RUN_WORDS.door} <em>{RUN_WORDS.locked(RUN_FLOOR)}</em>
      </span>
    );
  }
  const stone = STONE_NAME[stoneOfDay(game.day)];
  return (
    <button class="door open run-door" onClick={props.onOpen}>
      {RUN_WORDS.door} <em>{RUN_WORDS.doorNote(stone, game.runDay !== game.day)}</em>
    </button>
  );
}

const nameOf = (game: GameState, id: string) => game.roster.find((h) => h.id === id)?.name ?? id;

/** Choosing who goes, with each one's chance shown before the press. */
function Choose(props: ViewSlot) {
  const { game, dispatch } = props;
  const [picked, setPicked] = useState<string[]>([]);
  const stone = STONE_NAME[stoneOfDay(game.day)];
  const why = runRefusal(game, ['?']);
  const blocked = why === 'shut' || why === 'spent' || why === 'busy' ? why : null;
  // An open Promotion card is the only thing that can stop a run from the Hall with nothing in sight: name it.
  const cardHero = game.temperCard && !game.climb && !game.lastResult && !game.run ? nameOf(game, game.temperCard.id) : null;
  const fit = game.roster.filter(canRun);
  const live = picked.filter((id) => fit.some((h) => h.id === id));
  const toggle = (h: HeroState) => setPicked(live.includes(h.id) ? live.filter((id) => id !== h.id) : live.length >= 3 ? live : [...live, h.id]);
  const chances = runChances(game, live);
  return (
    <Panel title={RUN_WORDS.door} onBack={props.onBack}>
      <div class="stone-run">
        {blocked ? (
          <p class="system">{blocked === 'busy' && cardHero ? RUN_WORDS.cardOpen(cardHero) : RUN_WORDS.refused[blocked]}</p>
        ) : (
          <>
            <p class="system run-today">
              <ThingPicture id={STONE_PICTURE[stoneOfDay(game.day)]} size={40} />
              {RUN_WORDS.todayStone(stone)}
            </p>
            <p class="system">{RUN_WORDS.pitch}</p>
            {fit.length === 0 ? (
              <p class="muted">{RUN_WORDS.nobodyFit}</p>
            ) : (
              <>
                <p class="muted">{RUN_WORDS.pickHint}</p>
                <div class="roster compact run-pick">
                  {fit.map((h) => {
                    const on = live.includes(h.id);
                    return (
                      <button key={h.id} class={'tile' + (on ? ' chosen' : '')} aria-pressed={on} onClick={() => toggle(h)}>
                        <strong>{h.name}</strong>
                        <Stars star={h.star} birth={h.birthStar} />
                        <span class="muted">
                          {RUN_WORDS.level(h.level)}, {h.climber ? RUN_WORDS.climber : RUN_WORDS.trainee}
                        </span>
                        {on && <span class="run-picked">{RUN_WORDS.picked}</span>}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            <p class="muted">{RUN_WORDS.whoStays}</p>
            {live.length > 0 && (
              <div class="run-chances">
                <p class="system">{RUN_WORDS.chanceHead}</p>
                <ul>
                  {chances.heroes.map((c) => (
                    <li key={c.id}>{RUN_WORDS.chance(nameOf(game, c.id), c.out)}</li>
                  ))}
                </ul>
                <p class="muted">{RUN_WORDS.hurtMeans}</p>
              </div>
            )}
            <button class="primary run-start" disabled={runRefusal(game, live) !== null} onClick={() => dispatch({ type: 'runStart', ids: live })}>
              {RUN_WORDS.start}
            </button>
          </>
        )}
      </div>
    </Panel>
  );
}

function Log({ run }: { run: RunState }) {
  return (
    <div class="run-log">
      {run.lines.map((line, i) => (
        <p key={i} class="plain">
          {line}
        </p>
      ))}
    </div>
  );
}

/** Out on the run, at the choice: the log, what is in hand, and both numbers before either press. */
function Choice(props: ViewSlot & { run: RunState }) {
  const { game, run, dispatch } = props;
  const stone = STONE_NAME[run.stone];
  const standing = standingOf(game, run);
  return (
    <Panel title={RUN_WORDS.door}>
      <div class="stone-run">
        <Log run={run} />
        <p class="system">{RUN_WORDS.inHand(run.stones, stone)}</p>
        <h3 class="system">{RUN_WORDS.choiceHead}</h3>
        <p class="system run-second">{RUN_WORDS.secondChance(secondChance(game, standing))}</p>
        <p class="system">{RUN_WORDS.onChanceHead}</p>
        <ul class="run-chances">
          {standing.map((h) => (
            <li key={h.id}>{RUN_WORDS.chance(h.name, hurtChance(game, h, run.party, 2, standing.map((s) => s.id)))}</li>
          ))}
        </ul>
        <p class="muted">{RUN_WORDS.hurtMeans}</p>
        <div class="run-buttons">
          <button class="primary" onClick={() => dispatch({ type: 'runOn' })}>
            {RUN_WORDS.keepGoing}
          </button>
          <button onClick={() => dispatch({ type: 'runHome' })}>{RUN_WORDS.comeHome}</button>
        </div>
      </div>
    </Panel>
  );
}

/** The card once they are home. The stones were already paid; Close only closes it. */
function Card(props: ViewSlot & { run: RunState }) {
  const { game, run, dispatch } = props;
  const stone = STONE_NAME[run.stone];
  const grew = run.grew.map((g) => nameOf(game, g.id));
  const hurt = run.hurt.map((id) => nameOf(game, id));
  return (
    <Panel title={RUN_WORDS.cardTitle}>
      <div class="stone-run">
        <Log run={run} />
        <p class="system run-brought">
          {run.stones > 0 && <ThingPicture id={STONE_PICTURE[run.stone]} size={48} />}
          {RUN_WORDS.brought(run.stones, stone)}
        </p>
        {grew.length > 0 && <p class="system">{RUN_WORDS.learned(nameList(grew))}</p>}
        {hurt.length > 0 && <p class="system run-hurt">{RUN_WORDS.hurtOut(nameList(hurt))}</p>}
        <button
          class="primary"
          onClick={() => {
            dispatch({ type: 'runHome' });
            props.onBack();
          }}
        >
          {RUN_WORDS.close}
        </button>
      </div>
    </Panel>
  );
}

/** The run's own screen. While a run is open it holds the screen, as a climb does. */
export function RunScreen(props: ViewSlot) {
  const run = props.game.run;
  if (run && run.done) return <Card {...props} run={run} />;
  if (run) return <Choice {...props} run={run} />;
  return <Choose {...props} />;
}

/** In the Hall bar: the stones in hand, once the door is open. Each count is named, not only coloured. */
export function StonePurse(props: GameSlot) {
  const { game } = props;
  if (!runOpen(game)) return null;
  return (
    <span class="purse stone-purse" title={RUN_WORDS.purseTitle}>
      {RUN_STONES.map((s) => (
        <span key={s} class={'stone-count ' + s}>
          <ThingPicture id={STONE_PICTURE[s]} size={20} />
          {STONE_NAME[s]} {game.stones[s]}
        </span>
      ))}
    </span>
  );
}

/** On the result card: the stones this clear paid. */
export function ResultStones(props: ResultSlot) {
  const paid = props.outcome.stones;
  if (!paid) return null;
  const parts = RUN_STONES.filter((s) => (paid[s] ?? 0) > 0).map((s) => RUN_WORDS.paidOne(paid[s]!, STONE_NAME[s]));
  if (parts.length === 0) return null;
  return <p class="system stones-line">{RUN_WORDS.paid(parts.join(', '))}</p>;
}

/** The words for the run's own lines of the hall report. */
export const reportText: ReportWords = (_game, line) => (line.kind === 'opens' && line.what === 'run' ? RUN_WORDS.opened : '');
