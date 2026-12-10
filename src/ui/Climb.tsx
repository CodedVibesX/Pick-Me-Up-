// The Leak: pick who goes, watch the climb as a log, give up to three orders, read the result.
// The climb itself lives in the saved game. This screen shows it and sends actions,
// so closing the page in the middle of a fight changes nothing.

import { useEffect, useRef, useState } from 'preact/hooks';
import { isFit, mainRefusal, refusalReason } from '../engine/bonds';
import { chargeAnswered } from '../engine/combat';
import { climbRefusal, climberBunks } from '../engine/game';
import { poolLeft } from '../engine/summon';
import { CHAPTERS, ENEMIES, FLOORS, RULE_LINES, floorByNumber, type FloorDef } from '../engine/floors';
import type { Action, ClimbReport, ClimbSetup, ClimbState, GameState, HeroState, Order, Tactic } from '../engine/types';
import { speak, speakOnly } from '../ports/voice';
import { FLOOR_WORDS, WARDEN, backgroundUrl, nameList } from './content';
import { MoodTag } from './Gifts';
import { Portrait, Stars } from './Hall';
import { PickerMarks, ResultMarks } from './Hallmarks';
import { PickerPromise, ResultPromise } from './Requests';
import { skillName } from './Island';
import { ResultSkills } from './SkillNotes';
import { ResultStones } from './StoneRun';

type Row = 'front' | 'back';
type Send = (a: Action) => GameState;

/** How many floors have a backdrop of their own. A floor past the last one keeps the last picture. */
export const FLOOR_PICTURES = 20;
/** The backdrop of a floor: every floor has its own picture. */
export const floorArt = (n: number) => backgroundUrl('floor-' + Math.min(Math.max(1, Math.floor(n)), FLOOR_PICTURES));

/** What climbers call the groups on a floor: "6 Drips, the Sounder". */
function enemyWords(enemies: FloorDef['enemies']): string {
  return enemies
    .map((g) => {
      const def = ENEMIES[g.kind];
      return g.count > 1 ? `${g.count} ${def.plural}` : `the ${def.singular}`;
    })
    .join(', ');
}

export function Climb(props: { game: GameState; dispatch: Send; onBack: () => void }) {
  const { game } = props;
  // The card comes first: a finished climb is read before anything else, whatever floor is next.
  if (game.lastResult) {
    return (
      <ResultCard
        game={game}
        report={game.lastResult}
        onDone={() => {
          props.dispatch({ type: 'clearResult' });
          props.onBack();
        }}
      />
    );
  }
  if (game.climb) return <ScryingWindow game={game} climb={game.climb} dispatch={props.dispatch} />;
  return <Gate game={game} dispatch={props.dispatch} onBack={props.onBack} />;
}

// ----- the result card ---------------------------------------------------------

function ResultCard({ game, report, onDone }: { game: GameState; report: ClimbReport; onDone: () => void }) {
  const { outcome, party } = report;
  const member = (id: string) => party.find((p) => p.id === id);
  const nameOf = (id: string) => member(id)?.name ?? id;
  const dead = outcome.checks.filter((c) => !c.survived);
  const saved = outcome.checks.filter((c) => c.survived);
  const cameBack = [...outcome.standing, ...saved.map((c) => c.id)];
  const speaker = party.find((p) => p.named && cameBack.includes(p.id));
  // A card saved before the floor system has none of these fields. Each is read with its default.
  const repeat = outcome.repeat ?? false;
  const bonus = outcome.bonus ?? 0;
  const showsFloor = outcome.showsFloor ?? null;
  const reachedSecond = outcome.reachedSecond ?? false;
  const revealsSecond = outcome.revealsSecond ?? false;
  // In party order. Experience can differ from one hero to the next, so the card says "each" only when it does not.
  const home = party.filter((p) => cameBack.includes(p.id));
  const xpOf = (id: string) => outcome.xp?.[id] ?? 0;
  const learned = home.filter((p) => xpOf(p.id) > 0);
  const sameXp = learned.length > 0 && learned.length === home.length && learned.every((p) => xpOf(p.id) === xpOf(learned[0].id));
  const xpGroups = [...new Set(learned.map((p) => xpOf(p.id)))].map((xp) => FLOOR_WORDS.xpFor(xp, nameList(learned.filter((p) => xpOf(p.id) === xp).map((p) => p.name))));
  const title = outcome.cleared
    ? repeat
      ? FLOOR_WORDS.replayDone(outcome.floor)
      : `Floor ${outcome.floor} cleared!`
    : outcome.retreated
      ? 'Returned early!'
      : `Floor ${outcome.floor} failed`;
  return (
    <div class="panel-screen" style={{ backgroundImage: `linear-gradient(rgba(8,20,26,.75), rgba(8,20,26,.92)), url(${floorArt(outcome.floor)})` }}>
      <div class="panel">
        <header class="panel-head">
          <h2 class="system">{title}</h2>
        </header>
        {outcome.cleared && !repeat && (
          <p class="system">
            +{outcome.grit} Grit{outcome.keystones ? `, +${outcome.keystones} Keystones` : ''}.{sameXp ? ` +${xpOf(learned[0].id)} experience each.` : ''}
          </p>
        )}
        {outcome.cleared && !repeat && !sameXp && xpGroups.map((line) => <p key={line} class="system">{line}</p>)}
        <ResultStones game={game} report={report} outcome={outcome} cameBack={cameBack} />
        {outcome.cleared && repeat && (
          <>
            <p class="plain repeat-line">{learned.length > 0 ? FLOOR_WORDS.learned(nameList(learned.map((p) => p.name))) : FLOOR_WORDS.nobodyLearned}</p>
            {xpGroups.map((line) => (
              <p key={line} class="system">
                {line}
              </p>
            ))}
          </>
        )}
        {bonus > 0 && dead.length === 0 && (
          <>
            <p class="system bonus-line">{FLOOR_WORDS.bonusWon(bonus)}</p>
            <p class="plain">{FLOOR_WORDS.everyoneHome}</p>
          </>
        )}
        {showsFloor !== null && home.length > 0 && <p class="plain landing-line">{FLOOR_WORDS.sawFrom(nameList(home.map((p) => p.name)), showsFloor)}</p>}
        {!outcome.cleared && reachedSecond && <p class="plain">{FLOOR_WORDS.firstDone}</p>}
        {report.scout && <p class="system">{WARDEN.scout}</p>}
        {report.ate && <p class="system">Climbers' Meal eaten!</p>}
        {(outcome.shown ?? [])
          .filter((s) => cameBack.includes(s.heroId))
          .map((s) => (
            <p key={s.skillId} class="system">
              New skill discovered! {nameOf(s.heroId)}: {skillName(s.skillId)}.
            </p>
          ))}
        <ResultSkills game={game} report={report} outcome={outcome} cameBack={cameBack} />
        <ResultMarks game={game} report={report} outcome={outcome} cameBack={cameBack} />
        <ResultPromise game={game} report={report} outcome={outcome} cameBack={cameBack} />
        <p class="plain">{outcome.mvp ? `Best of those who came back: ${nameOf(outcome.mvp)}.` : 'There is no one to name.'}</p>
        {dead.length > 0 && (
          <p class="system">
            {WARDEN.rest}
            {report.wardenAside ? ' ' + WARDEN.wrongOne : ''}
          </p>
        )}
        {dead.map((c) => {
          const m = member(c.id);
          const others = party.filter((p) => p.id !== c.id).map((p) => p.name);
          // A result card saved by an older build can hold a named hero at one or two stars: it names no count then.
          const rank = m && !m.named ? 'Spare hand. ' : m && m.star >= 3 ? `${m.star} notches. ` : '';
          return (
            <p key={c.id} class="plain death-line">
              {nameOf(c.id)}. {rank}Killed on floor {outcome.floor}, climbing {others.length ? 'with ' + others.join(', ') : 'alone'}. Dead.
            </p>
          );
        })}
        {saved.map((c) => (
          <p key={c.id} class="plain">
            {nameOf(c.id)} went down and was carried home. Alive, with a scar.
          </p>
        ))}
        {cameBack.length === 0 && <p class="plain">Nobody came back. Nothing is known about this floor except that it kills.</p>}
        {cameBack.length > 0 && !outcome.cleared && outcome.revealsFloor && <p class="plain">Someone came back. What waits on this floor is known now.</p>}
        {cameBack.length > 0 && !outcome.cleared && revealsSecond && <p class="plain">{FLOOR_WORDS.secondKnownNow}</p>}
        {speaker && dead.length > 0 && (
          <blockquote class="said">
            <b>{speaker.name}:</b> {speak({ heroId: speaker.id, moment: 'after a death', dead: nameOf(dead[0].id), turn: outcome.floor }, nameOf(dead[0].id) + ' is dead.')}
          </blockquote>
        )}
        {report.newDay !== undefined && <p class="system">A new day in your Hall: Day {report.newDay}.</p>}
        <button class="primary" onClick={onDone}>
          Return to the Hall
        </button>
      </div>
    </div>
  );
}

// ----- the scrying window ------------------------------------------------------

function ScryingWindow({ game, climb, dispatch }: { game: GameState; climb: ClimbState; dispatch: Send }) {
  const floor = floorByNumber(climb.setup.floor);
  const stage = climb.stage ?? 1;
  const pause = climb.pause ?? null;
  // The second stage is named only once someone has come home from it, as the log does.
  const known = stage === 2 ? (game.stagesKnown ?? []).includes(climb.setup.floor) : game.floorsKnown.includes(climb.setup.floor);
  // Opening this window on a fight that has already begun means the page was closed on it.
  // The fight is shown as it stands. Nothing is replayed and nothing is undone.
  const [resumed] = useState(() => climb.round > 0);
  const [shown, setShown] = useState(() => (climb.round > 0 ? climb.log.length : 0));
  const [auto, setAuto] = useState(() => climb.round === 0);
  const [order, setOrder] = useState<Order | undefined>(undefined);
  const [picking, setPicking] = useState<'focus' | 'cover' | null>(null);
  const logBox = useRef<HTMLDivElement>(null);
  const caughtUp = shown >= climb.log.length;

  // Show the log one line at a time.
  useEffect(() => {
    if (caughtUp) return;
    const timer = window.setTimeout(() => setShown((n) => n + 1), 650);
    return () => window.clearTimeout(timer);
  }, [climb, shown]);

  useEffect(() => {
    logBox.current?.scrollTo(0, logBox.current.scrollHeight);
  }, [shown]);

  const playRound = (sent: Order | undefined = order) => {
    if (climb.done) return;
    dispatch({ type: 'climbRound', order: sent });
    setOrder(undefined);
    setPicking(null);
  };

  // When the climb stops for the Master, Auto turns off. Nothing plays until the Master presses something.
  useEffect(() => {
    if (pause) setAuto(false);
  }, [pause]);

  // With auto on, the next round starts by itself once the log has caught up. Never at a pause.
  useEffect(() => {
    if (climb.done || pause || !auto || !caughtUp || order || picking) return;
    const timer = window.setTimeout(() => playRound(), 900);
    return () => window.clearTimeout(timer);
  }, [climb, auto, caughtUp, order, picking]);

  // Only the Press of the stage being played. Those of the first stage stay in the list, gone, after the break.
  const targets = climb.enemies.filter((e) => e.alive && (e.stage ?? 1) === stage && ENEMIES[e.key.split('_')[0]]?.killable);
  // At a charge pause: the keeper is whoever gave the last warning, and its words are the warning to show.
  const warning = pause === 'charge' ? [...climb.log].reverse().find((l) => l.kind === 'warn' && !!l.actor && !!ENEMIES[l.actor.split('_')[0]]?.charge) : undefined;
  const keeper = warning ? climb.enemies.find((e) => e.key === warning.actor && e.alive) : undefined;
  // At a break: how each hero stands, the second task, and what waits, as the log has it for that round.
  const roundLog = pause === 'break' ? climb.log.filter((l) => l.round === climb.round) : [];
  const standLines = roundLog.filter((l) => l.kind === 'stage' && !!l.actor);
  const taskAt = roundLog.findIndex((l) => l.kind === 'stage' && !l.actor);
  // The second task, what waits, and how long the stage gives, when the log said it.
  const taskLines = taskAt < 0 ? [] : roundLog.slice(taskAt);
  // A Focus order on the keeper still in force breaks the blow already. Then nothing more is offered.
  const answered = chargeAnswered(climb);
  const standing = climb.heroes.filter((h) => !h.downed);
  const canOrder = !climb.done && climb.ordersLeft > 0 && caughtUp;
  const targetLabel = (key: string) => {
    const i = targets.findIndex((e) => e.key === key);
    return known ? (targets[i]?.name ?? 'it') : 'shape ' + (i + 1);
  };
  const orderWords = !order
    ? ''
    : order.type === 'focus'
      ? 'everyone on ' + targetLabel(order.enemy)
      : order.type === 'cover'
        ? 'cover ' + (climb.heroes.find((h) => h.id === order.ally)?.name ?? 'them')
        : order.type === 'retreat'
          ? 'fall back'
          : 'use an item';

  return (
    <div class="climb-screen" style={{ backgroundImage: `linear-gradient(rgba(8,20,26,.45), rgba(8,20,26,.9)), url(${floorArt(climb.setup.floor)})` }}>
      <header class="bar">
        <h1>
          Floor {climb.setup.floor}
          {floor ? ': ' + floor.name : ''}
        </h1>
        <span class="purse">Round {climb.round}</span>
        {stage === 2 && <span class="purse stage-mark">{FLOOR_WORDS.secondTask}</span>}
        <span class="purse">Orders left: {climb.ordersLeft}</span>
        <span class="spacer" />
        <label class="check">
          <input id="auto-play" type="checkbox" checked={auto} disabled={!!pause} onChange={(e) => setAuto((e.currentTarget as HTMLInputElement).checked)} /> Auto
        </label>
        <button onClick={() => setShown(climb.log.length)} disabled={caughtUp}>
          Show all
        </button>
        <button
          onClick={() => {
            const next = dispatch({ type: 'climbSkip' });
            setOrder(undefined);
            setPicking(null);
            setShown(next.climb ? next.climb.log.length : 0);
          }}
          disabled={climb.done || !!pause}
        >
          Skip
        </button>
      </header>
      <div class="climb-party">
        {climb.heroes.map((h) => {
          const hero = game.roster.find((x) => x.id === h.id);
          return (
            <button
              key={h.id}
              class={'climber' + (h.downed ? ' down' : '') + (picking === 'cover' && !h.downed ? ' pickable' : '')}
              disabled={picking !== 'cover' || h.downed}
              onClick={() => {
                setOrder({ type: 'cover', ally: h.id });
                setPicking(null);
              }}
            >
              {hero && <Portrait hero={hero} />}
              <span class="climber-name">{h.name}</span>
              <span class="track">
                <span class={'fill' + (h.hp < h.maxHp * 0.35 ? ' bad' : '')} style={{ width: Math.max(0, Math.round((h.hp / h.maxHp) * 100)) + '%' }} />
              </span>
              <span class="muted">{h.downed ? 'down' : h.slot < 2 ? 'front' : 'back'}</span>
            </button>
          );
        })}
      </div>
      <div class="log" ref={logBox}>
        {resumed && <p class="log-scene">The window was closed on this climb. It stands exactly where it was left.</p>}
        {climb.log.slice(0, shown).map((l, i) => (
          <p key={i} class={'log-' + l.kind}>
            {l.text}
          </p>
        ))}
      </div>
      <div class="orders">
        {pause === 'charge' && caughtUp && (
          <div class="pause-box charge-pause" role="group" aria-label={FLOOR_WORDS.chargeTitle}>
            <p class="system">{FLOOR_WORDS.chargeTitle}</p>
            {warning && <p class="log-warn">{warning.text}</p>}
            <p class="system">Orders left: {climb.ordersLeft}</p>
            {answered && <p class="system">{FLOOR_WORDS.chargeAnswered}</p>}
            {!answered && climb.ordersLeft === 0 && <p class="plain">{FLOOR_WORDS.chargeNoOrders}</p>}
            <div class="row">
              {keeper && !answered && climb.ordersLeft > 0 && !order && (
                <button class="primary" onClick={() => playRound({ type: 'focus', enemy: keeper.key })}>
                  {FLOOR_WORDS.focusIt}
                </button>
              )}
              {/* While the Focus on it button is there, it is the bright one, and going on is plain. */}
              <button class={keeper && !answered && climb.ordersLeft > 0 && !order ? undefined : 'primary'} onClick={() => playRound()}>
                {order ? 'Send the order' : FLOOR_WORDS.goOn}
              </button>
            </div>
          </div>
        )}
        {pause === 'break' && caughtUp && (
          <div class="pause-box break-pause" role="group" aria-label={FLOOR_WORDS.breakTitle}>
            <p class="system">{FLOOR_WORDS.breakTitle}</p>
            <ul class="stand-list">
              {standLines.map((l) => l.text).map((t) => (
                <li key={t} class="log-stage">
                  {t}
                </li>
              ))}
            </ul>
            <p class="plain">{FLOOR_WORDS.breakLine}</p>
            {taskLines.map((l, i) => (
              <p key={i} class="plain">
                {l.text}
              </p>
            ))}
            <div class="row">
              {/* A scout run has seen what it came for. Its only way on is home. */}
              {!climb.setup.scout && (
                <button class="primary" onClick={() => playRound()}>
                  {order ? 'Send the order' : FLOOR_WORDS.goSecond}
                </button>
              )}
              <button class="fall-back" onClick={() => playRound({ type: 'fallBack' })}>
                {FLOOR_WORDS.fallBack}
              </button>
            </div>
            <p class="muted">{FLOOR_WORDS.fallBackNote}</p>
          </div>
        )}
        {climb.setup.scout && !climb.done &&<p class="muted">{climb.ordersLeft > 0 ? 'Scout run: after round two they come home by themselves.' : 'Scout run: no order is left to call them home.'}</p>}
        {picking === 'focus' && (
          <div class="row">
            <span class="muted">Focus on:</span>
            {targets.map((e, i) => (
              <button
                key={e.key}
                class="small"
                onClick={() => {
                  setOrder({ type: 'focus', enemy: e.key });
                  setPicking(null);
                }}
              >
                {known ? e.name : 'Shape ' + (i + 1)}
              </button>
            ))}
            <button class="small quiet" onClick={() => setPicking(null)}>
              Cancel
            </button>
          </div>
        )}
        {picking === 'cover' && (
          <p class="muted">
            Tap the ally to protect.{' '}
            <button class="small quiet" onClick={() => setPicking(null)}>
              Cancel
            </button>
          </p>
        )}
        {order && (
          <p class="system">
            Order ready: {orderWords}. It goes out with the next round.{' '}
            <button class="small quiet" onClick={() => setOrder(undefined)}>
              Take it back
            </button>
          </p>
        )}
        <div class="row">
          <button disabled={!canOrder || targets.length === 0} onClick={() => setPicking('focus')}>
            Focus
          </button>
          <button disabled={!canOrder || standing.length === 0} onClick={() => setPicking('cover')}>
            Cover
          </button>
          <button disabled title="Nobody carries anything to use yet.">
            Item
          </button>
          <button disabled={!canOrder || climb.round < 1} title={climb.round < 1 ? 'Not before the first round.' : undefined} onClick={() => setOrder({ type: 'retreat' })}>
            Retreat
          </button>
          <span class="spacer" />
          {!climb.done && !pause && (
            <button class="primary" disabled={!caughtUp} onClick={() => playRound()}>
              {order ? 'Send the order' : 'Next round'}
            </button>
          )}
          {climb.done && caughtUp && (
            <button class="primary" onClick={() => dispatch({ type: 'climbConclude' })}>
              See the result
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ----- before the gate ---------------------------------------------------------

/** The chapter a floor sits in. A chapter is only ever looked up for a floor that is next or cleared, so it is reached. */
const chapterOf = (floor: FloorDef) => CHAPTERS.find((c) => c.number === floor.chapter);

/** The most a party can put in front on this floor. */
const frontRoom = (floor: FloorDef | undefined) => (floor?.rule === 'narrow' ? 1 : 2);

/** True when the second stage of a floor holds a keeper. Only said once that stage is known. */
const hasKeeper = (floor: FloorDef) => (floor.second?.enemies ?? []).some((g) => !!ENEMIES[g.kind]?.charge);

/** The short tags of a floor: a landing, a boss floor, and an elite threat once someone has seen it. */
function FloorTags({ game, floor }: { game: GameState; floor: FloorDef }) {
  const secondKnown = (game.stagesKnown ?? []).includes(floor.number);
  const elite = secondKnown && hasKeeper(floor);
  return (
    <>
      {floor.beat === 'landing' && <span class="floor-tag landing">{FLOOR_WORDS.landing}</span>}
      {floor.second && <span class="floor-tag boss">{FLOOR_WORDS.boss}</span>}
      {elite && <span class="floor-tag elite">{FLOOR_WORDS.elite}</span>}
    </>
  );
}

/** Everything the gate may say about one floor. Nothing about a floor nobody came home from, but what anyone can see. */
function FloorCard({ game, floor, next, chosen, onChoose }: { game: GameState; floor: FloorDef; next: boolean; chosen: boolean; onChoose: () => void }) {
  const known = game.floorsKnown.includes(floor.number);
  const secondKnown = (game.stagesKnown ?? []).includes(floor.number);
  const paid = (game.cleanPaid ?? []).includes(floor.number);
  const chapter = chapterOf(floor);
  const elite = secondKnown && hasKeeper(floor);
  // The condition: unknown until someone came home, whatever the floor holds. Narrow is plain to anyone at the door.
  const condition = known ? (floor.rule ? `${FLOOR_WORDS.condition}: ${FLOOR_WORDS.ruleName[floor.rule]}` : FLOOR_WORDS.normal) : floor.rule === 'narrow' ? FLOOR_WORDS.narrowSeen : FLOOR_WORDS.unknown;
  return (
    <div class={'floor-card' + (next ? ' next' : '') + (chosen ? ' chosen' : '')} data-floor={floor.number}>
      <p class="muted floor-card-chapter">{chapter ? FLOOR_WORDS.chapter(chapter.number, chapter.name) : ''}</p>
      <h3 class="floor-card-name">
        Floor {floor.number}: {floor.name}
      </h3>
      <p class="floor-tags">
        {next && <span class="floor-tag next">{FLOOR_WORDS.next}</span>}
        <FloorTags game={game} floor={floor} />
      </p>
      {floor.second && <p class="system">{FLOOR_WORDS.bossLine}</p>}
      {floor.beat === 'landing' && <p class="system">{FLOOR_WORDS.landingLine}</p>}
      <p class="system">
        {floor.mission[0].toUpperCase() + floor.mission.slice(1)}. {floor.sentence}
      </p>
      {floor.second && <p class="system">{secondKnown ? FLOOR_WORDS.secondKnown(floor.second.sentence) : FLOOR_WORDS.secondUnknown}</p>}
      <p class="plain">{known ? FLOOR_WORDS.sawHere(enemyWords(floor.enemies)) : 'Nobody has come back from this floor. What is in there is not known.'}</p>
      {floor.second && secondKnown && <p class="plain">{FLOOR_WORDS.secondSaw(enemyWords(floor.second.enemies))}</p>}
      {elite && <p class="system">{FLOOR_WORDS.eliteLine}</p>}
      <p class="system floor-condition">{condition}</p>
      {known && floor.rule && (
        <p class="plain rule-answer">
          {FLOOR_WORDS.theySay} <q>{RULE_LINES[floor.rule].answer}</q>
        </p>
      )}
      {(floor.cleanPay ?? 0) > 0 && <p class={'system bonus' + (paid ? ' paid' : '')}>{paid ? FLOOR_WORDS.bonusPaid : FLOOR_WORDS.bonusOpen(floor.cleanPay!)}</p>}
      <p class="system">{floor.number > game.highestFloor ? FLOOR_WORDS.firstPay(floor.rewards.grit, floor.rewards.keystones, floor.rewards.xp) : FLOOR_WORDS.replayPay(floor.levelLine)}</p>
      {chosen ? (
        <p class="floor-tag chosen-mark">{FLOOR_WORDS.chosen}</p>
      ) : (
        <button class="choose-floor" onClick={onChoose}>
          {FLOOR_WORDS.choose}
        </button>
      )}
    </div>
  );
}

function Gate({ game, dispatch, onBack }: { game: GameState; dispatch: Send; onBack: () => void }) {
  const nextFloor = floorByNumber(game.highestFloor + 1);
  const cleared = FLOORS.filter((f) => f.number <= game.highestFloor).sort((a, b) => b.number - a.number);
  // Cleared floors by chapter, the newest chapter first and the newest floor first in each.
  const byChapter = CHAPTERS.slice()
    .reverse()
    .map((c) => ({ chapter: c, floors: cleared.filter((f) => f.chapter === c.number) }))
    .filter((g) => g.floors.length > 0);
  const [chosenNumber, setChosen] = useState<number | null>(() => nextFloor?.number ?? null);
  const floor = chosenNumber === null ? undefined : floorByNumber(chosenNumber);
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [leader, setLeader] = useState('');
  const [tactic, setTactic] = useState<Tactic>('steady');
  const [scout, setScout] = useState(false);
  const [error, setError] = useState('');

  const choose = (f: FloorDef) => {
    setError('');
    setChosen(f.number);
    // A narrow floor has room for one in front. Anyone past that place is taken out, never moved.
    const room = frontRoom(f);
    let fronts = 0;
    const next: Record<string, Row> = {};
    for (const [id, row] of Object.entries(rows)) {
      if (row === 'front' && ++fronts > room) continue;
      next[id] = row;
    }
    setRows(next);
  };

  const list = (
    <div class="floor-list">
      {nextFloor ? (
        <FloorCard game={game} floor={nextFloor} next chosen={floor?.number === nextFloor.number} onChoose={() => choose(nextFloor)} />
      ) : (
        <p class="system all-braced">{FLOOR_WORDS.allBraced}</p>
      )}
      {byChapter.length > 0 && (
        <>
          <h3>{FLOOR_WORDS.clearedTitle}</h3>
          <p class="muted">{FLOOR_WORDS.clearedHint}</p>
        </>
      )}
      {byChapter.map(({ chapter, floors }) => (
        <section key={chapter.number} class="chapter-group">
          <h4 class="chapter-name">{FLOOR_WORDS.chapter(chapter.number, chapter.name)}</h4>
          {floors.map((f) =>
            floor?.number === f.number ? (
              <FloorCard key={f.number} game={game} floor={f} next={false} chosen onChoose={() => choose(f)} />
            ) : (
              <button key={f.number} class="floor-row" data-floor={f.number} onClick={() => choose(f)}>
                <span class="floor-row-name">
                  Floor {f.number}: {f.name}
                </span>
                <span class="floor-tags">
                  <FloorTags game={game} floor={f} />
                  <span class="floor-tag replay">{FLOOR_WORDS.replay}</span>
                  {(game.cleanPaid ?? []).includes(f.number) && <span class="floor-tag paid">{FLOOR_WORDS.bonusPaid}</span>}
                </span>
              </button>
            ),
          )}
        </section>
      ))}
    </div>
  );

  if (!floor) {
    return (
      <div class="panel-screen gate" style={{ backgroundImage: `linear-gradient(rgba(8,20,26,.72), rgba(8,20,26,.9)), url(${backgroundUrl('leak')})` }}>
        <div class="panel wide">
          <header class="panel-head">
            <button class="quiet" onClick={onBack}>
              Back
            </button>
            <h2>{FLOOR_WORDS.gateTitle}</h2>
          </header>
          {list}
          {byChapter.length > 0 && <p class="muted">{FLOOR_WORDS.pickCleared}</p>}
        </div>
      </div>
    );
  }

  const narrow = floor.rule === 'narrow';
  // Climbers and spare hands may go. A named trainee stays in the Hall until given a bunk.
  // A climber who refuses, is hurt, or is the cook is shown apart and cannot be picked. Nobody is put in their place.
  const kept = (h: HeroState) => h.refusing.length > 0 || h.hurt || h.job === 'cook';
  const fit = game.roster.filter((h) => h.fracture < 5 && (!h.named || h.climber) && !kept(h));
  // Anyone at 5 Stress is listed with them, trainee or climber, so nobody leaves this screen without a word.
  const out = game.roster.filter((h) => h.named && (h.fracture >= 5 || (h.climber && kept(h))));
  const trainees = game.roster.filter((h) => h.named && !h.climber && h.fracture < 5);
  const bunks = climberBunks(game);
  const party = fit.filter((h) => rows[h.id]);
  // The places a party has on this floor: the front row's room and three behind.
  const places = frontRoom(floor) + 3;
  const fronts = party.filter((h) => rows[h.id] === 'front');
  const backs = party.filter((h) => rows[h.id] === 'back');
  const leaderId = party.some((h) => h.id === leader && h.named) ? leader : (party.find((h) => h.named)?.id ?? '');
  // A party needs a named leader. Say so plainly when nobody here can be one, and give the true cause.
  // A trainee is only named as a way out if one of them could lead once given a bunk.
  const ableTrainees = trainees.filter((h) => isFit(h) && h.job !== 'cook');
  const traineeHint =
    ableTrainees.length === 0
      ? ''
      : bunks.used < bunks.total
        ? ' A trainee given a bunk could lead.'
        : ' A trainee could lead, but every climber bunk is taken. Move a climber to the trainees to free one.';
  const noLeader = fit.some((h) => h.named)
    ? ''
    : out.length > 0
      ? 'No climber can lead. The reasons are below.' + (traineeHint || ' Spare hands will not go up alone.')
      : trainees.length > 0
        ? 'No climber is here to lead.' + (traineeHint || ' No trainee can lead right now either.')
        : game.roster.some((h) => h.named)
          ? 'Nobody named is fit to lead. Each has been bound into too often and has sheared. Spare hands will not go up alone.'
          : poolLeft(game).length > 0
            ? 'No named hero is left on the Plinth, and spare hands will not go up alone. Only a new named arrival can lead them.'
            : 'Every named hero is dead, and nobody is left to call. Spare hands will not go up alone. This game cannot go on. Open Saves in the Hall to start a new one.';

  const cycle = (h: HeroState) => {
    setError('');
    // One tap places them in the row their role suits, the next moves them to the other row, the next takes them out.
    // A row with no room is passed over.
    const steps: (Row | undefined)[] = h.role === 'front' ? ['front', 'back', undefined] : ['back', 'front', undefined];
    const room: Record<Row, boolean> = { front: fronts.length < frontRoom(floor), back: backs.length < 3 };
    const now = rows[h.id];
    let i = now ? steps.indexOf(now) + 1 : 0;
    while (steps[i] !== undefined && !room[steps[i] as Row]) i += 1;
    const to = steps[i];
    const next: Record<string, Row> = { ...rows };
    if (to) next[h.id] = to;
    else delete next[h.id];
    setRows(next);
  };

  const enter = () => {
    const slots: ClimbSetup['slots'] = [fronts[0]?.id ?? '', fronts[1]?.id ?? '', backs[0]?.id ?? '', backs[1]?.id ?? '', backs[2]?.id ?? ''];
    const setup: ClimbSetup = { floor: floor.number, slots, leader: leaderId, tactic, scout };
    const problem = climbRefusal(game, setup);
    if (problem) setError(problem);
    else dispatch({ type: 'enterClimb', setup });
  };

  return (
    <div class="panel-screen gate" style={{ backgroundImage: `linear-gradient(rgba(8,20,26,.6), rgba(8,20,26,.9)), url(${backgroundUrl('leak')})` }}>
      <div class="panel wide">
        <header class="panel-head">
          <button class="quiet" onClick={onBack}>
            Back
          </button>
          <h2>
            Floor {floor.number}: {floor.name}
          </h2>
        </header>
        {list}
        {noLeader && <p class="plain death-line">{noLeader}</p>}
        {game.meal && <p class="system">Climbers' Meal ready! Climbers in this party start with +5 Mood. Any climb eats it, a scout run too.</p>}
        {!game.meal && game.roster.some((h) => h.job === 'cook') && <p class="muted">No meal yet. The Chef serves when the day turns.</p>}
        <PickerPromise game={game} />
        <h3 class="who-goes">{FLOOR_WORDS.whoGoes(floor.number)}</h3>
        <p class="muted">{narrow ? FLOOR_WORDS.rowsNarrow : 'Tap a person to place them. Tap again to change rows, and once more to take them out. Two in front, three behind. Empty places stay empty.'}</p>
        <div class="roster compact pickable-roster">
          {fit.map((h) => (
            <button key={h.id} class={'tile' + (rows[h.id] ? ' chosen ' + rows[h.id] : '')} onClick={() => cycle(h)}>
              <Portrait hero={h} list />
              <strong>{h.name}</strong>
              <Stars star={h.star} birth={h.birthStar} />
              <span class="muted">{rows[h.id] ? rows[h.id] + ' row' : h.named ? 'Climber' : 'Spare hand'}</span>
              <MoodTag game={game} hero={h} />
              <PickerMarks game={game} hero={h} />
            </button>
          ))}
        </div>
        {out.length > 0 && (
          <>
            <h3 class="system">Staying behind!</h3>
            <ul class="out-list">
              {out.map((h) => {
                const sheared = h.fracture >= 5;
                const first = sheared ? undefined : mainRefusal(h);
                const said = first ? speakOnly({ heroId: h.id, moment: first.why === 'grief' ? 'grieving' : 'worn down', dead: first.over, turn: game.day }) : null;
                const reason = refusalReason(h);
                const plain = sheared
                  ? `${h.name} has sheared and cannot climb.`
                  : reason
                    ? reason + (h.hurt ? ` ${h.name} is hurt as well.` : '')
                    : h.hurt
                      ? `${h.name} is hurt and cannot go up today.`
                      : `${h.name} is the cook. The cook does not climb.`;
                // A day lost to a strain gives no rest, so rest is not offered as the way back on that day.
                const rest = h.hurt ? ' A day lost to a strain gives no rest.' : ' Rest helps.';
                // When they are back, said truly for each cause. A cook has to leave the kitchen as well.
                const when = sheared
                  ? 'Stress is at 5 of 5. Nothing brings a hero back from that yet.'
                  : first?.why === 'low'
                    ? 'Mood is under 20. Back on a new day, once Mood is 20 or more.' + rest
                    : first || h.hurt
                      ? h.refusing.some((r) => r.why === 'low')
                        ? 'Mood is under 20 as well. Back on a new day, once Mood is 20 or more.' + rest
                        : 'Back when a new day comes: clear a new floor, or return on a new date.'
                      : '';
                const chef = h.job !== 'cook' ? '' : when ? ' The Chef does not climb either: change the Chef in the Dining Hall.' : 'Change the Chef in the Dining Hall.';
                return (
                  <li key={h.id}>
                    <Portrait hero={h} cls="portrait thumb" list />
                    <span>
                      <span class="plain">{plain}</span>
                      {said && (
                        <q class="said-line">
                          {said}
                        </q>
                      )}
                      <span class="muted">{when + chef}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {trainees.length > 0 && (
          <>
            <h3>Trainees</h3>
            <p class="muted">
              Trainees stay in the Hall. Climber bunks taken: {bunks.used} of {bunks.total}. {bunks.used < bunks.total ? 'Tap a trainee to give them a bunk.' : 'No bunk is free. Upgrade the Dormitory, or move a climber back to the trainees from their page.'}
            </p>
            <div class="roster compact">
              {trainees.map((h) => (
                <button key={h.id} class="tile benched" disabled={bunks.used >= bunks.total} onClick={() => dispatch({ type: 'setClimber', id: h.id, climber: true })}>
                  <Portrait hero={h} list />
                  <strong>{h.name}</strong>
                  <Stars star={h.star} birth={h.birthStar} />
                  <span class="muted">Trainee</span>
                </button>
              ))}
            </div>
          </>
        )}
        <div class="row setup-row">
          <label for="leader-pick">Leader</label>
          <select id="leader-pick" value={leaderId} onChange={(e) => setLeader((e.currentTarget as HTMLSelectElement).value)}>
            {party
              .filter((h) => h.named)
              .map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
          </select>
          <label for="tactic-pick">Tactic</label>
          <select id="tactic-pick" value={tactic} onChange={(e) => setTactic((e.currentTarget as HTMLSelectElement).value as Tactic)}>
            <option value="aggressive">Aggressive: more damage, worse odds for the fallen</option>
            <option value="steady">Steady</option>
            <option value="cautious">Cautious: less experience, better odds for the fallen</option>
          </select>
          <label class="check">
            <input id="scout-run" type="checkbox" checked={scout} onChange={(e) => setScout((e.currentTarget as HTMLInputElement).checked)} /> Scout run
          </label>
        </div>
        {scout && <p class="muted">A scout run looks for two rounds and then comes home by itself. Calling them home uses one order, so keep one.</p>}
        {error && <p class="plain death-line">{error}</p>}
        <div class="row">
          <span class="muted">{party.length === 0 ? 'Nobody is going yet.' : !leaderId ? 'A party needs a named leader.' : FLOOR_WORDS.going(party.length, Math.max(0, places - party.length)) + ' You will have 3 orders.'}</span>
          <span class="spacer" />
          <button class="primary" disabled={party.length === 0 || !leaderId} onClick={enter}>
            Send them through
          </button>
        </div>
      </div>
    </div>
  );
}
