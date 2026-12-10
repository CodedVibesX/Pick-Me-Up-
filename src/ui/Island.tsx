// Life on the island between climbs: the training track, the dining hall, and the hall report.
// These screens are the app speaking, so they use the app's words. Plain lines are marked plain.

import { CAST, castById } from '../data/cast';
import { playOf } from '../data/skills';
import { jobRefusal } from '../engine/game';
import { BASE_RANK_CAP, MAX_RANK, rankCap, trackPlaces } from '../engine/progress';
import { UNREAD_CAP, daysToNextRank, hiddenSkills, topRank, trainingTarget } from '../engine/island';
import { GROWTH_FLOOR, growthAwake, isSeasoned, seasonedKind } from '../engine/skillGrowth';
import type { Action, DayReport, GameState, HeroState, ReportLine } from '../engine/types';
import { WARDEN, kindWords } from './content';
import { Portrait, Stars } from './Hall';
import { TrackUpgrade } from './Buildings';
import { Panel, WardenSays } from './parts';
import { extraReportText } from './reportWords';
import { SKILL_WORDS, nextGain, passiveNotes, rankTag, skillNotes } from './SkillNotes';
import { REQUEST_WORDS } from './Requests';
import { TEMPER_WORDS } from './Tempering';

type Send = (a: Action) => GameState;

/** The name of a skill, from the cast data. */
export function skillName(id: string): string {
  for (const def of CAST) {
    const skill = def.skills.find((s) => s.id === id);
    if (skill) return skill.name;
  }
  return id;
}

/** The name of someone on the roster, or on the wall if they have died since. */
export function nameOf(game: GameState, id: string): string {
  return game.roster.find((h) => h.id === id)?.name ?? game.ossuary.find((d) => d.id === id)?.name ?? id;
}

const list = (names: string[]) => (names.length <= 1 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]);

/** One or two words for what a hero is doing, in the app's voice. Shown on every tile. */
export function statusWord(hero: HeroState): string {
  if (!hero.named) return 'Spare hand';
  if (hero.fracture >= 5) return 'Max Stress!';
  if (hero.hurt) return 'Needs a rest!';
  if (hero.refusing.length > 0) return 'Taking a break!';
  if (hero.job === 'cook') return 'Chef';
  if (hero.job === 'training') return hero.push ? 'Intensive Training' : 'Training';
  if (hero.job === 'rest') return 'Resting';
  return 'Idle';
}

/** What the day at the track will do for this hero, as the app would put it. The game sets the top rank; with none, it is 5. */
export function trainingNote(hero: HeroState, game?: GameState): string {
  if (hiddenSkills(hero).length > 0) return 'Next: the Training Ground takes a look.';
  const cap = game ? rankCap(game) : BASE_RANK_CAP;
  const target = trainingTarget(hero, cap);
  if (!target) {
    // Something is held at the top rank and a higher Training Ground would take it further.
    const held = Object.entries(hero.skillRanks).some(([id, rank]) => rank >= cap && topRank(id, MAX_RANK) > cap);
    return held ? SKILL_WORDS.allTop(cap) : 'Nothing left to learn here.';
  }
  const rank = hero.skillRanks[target];
  const effect = playOf(target)?.effect;
  const ripe = !!effect && isSeasoned(rank) && seasonedKind(effect) !== null;
  const line = `${skillName(target)}${ripe ? ' (' + SKILL_WORDS.seasoned + ')' : ''}, Rank ${rank}: ${hero.skillProgress[target] ?? 0} of ${daysToNextRank(rank)} points to Rank ${rank + 1}. ${SKILL_WORDS.topNow(cap)}`;
  // What the next rank gives, when the very next rank gives something besides bigger numbers.
  const next = effect ? nextGain(effect, rank, rank + 1) : null;
  return next ? `${line} ${next}` : line;
}

// ----- the hall report -----------------------------------------------------------

/** One line of a report, in the app's voice. */
export function reportText(game: GameState, line: ReportLine): string {
  const names = (ids: string[]) => list(ids.map((id) => nameOf(game, id)));
  switch (line.kind) {
    case 'opened':
      return WARDEN.opened[line.place];
    case 'rested':
      return `Rested: ${names(line.ids)}.`;
    case 'idle':
      return `Idle: ${names(line.ids)}. Idle heroes lose Mood!`;
    case 'trained':
      return `Training: ${nameOf(game, line.id)}, ${skillName(line.skillId)} ${line.progress} of ${line.need} points.`;
    case 'rankUp':
      return `Rank up! ${nameOf(game, line.id)}: ${skillName(line.skillId)} is now Rank ${line.rank}!`;
    case 'shown':
      return `New skill discovered at the Training Ground! ${nameOf(game, line.id)}: ${skillName(line.skillId)}.`;
    case 'strained':
      return `${nameOf(game, line.id)} needs a rest! Training paused.`;
    case 'lifted':
      return `Feeling better! ${names(line.ids)} ${line.ids.length > 1 ? 'are' : 'is'} back at 20 Mood.`;
    case 'mended':
      return `Rested up! ${names(line.ids)} ${line.ids.length > 1 ? 'have' : 'has'} recovered.`;
    case 'leftDown':
      return `${names(line.ids)} would like a Climber bunk!`;
    case 'meal':
      return "Climbers' Meal ready! Climbers only.";
    case 'refusing':
      return `Taking a break: ${names(line.ids)}.`;
    default:
      // The kinds that growth adds are said by the pack that owns them.
      return extraReportText(game, line);
  }
}

/** The day's feedback, in the app's voice. It never says what really happened. */
export function complaintText(game: GameState, report: DayReport): string | null {
  const c = report.complaint;
  if (!c) return null;
  const name = nameOf(game, c.id);
  if (c.about === 'death') return `${name} has feedback: misses ${c.other ?? 'someone'}.`;
  if (c.about === 'idle') return `${name} has feedback: nothing to do.`;
  const hero = game.roster.find((h) => h.id === c.id);
  return `${name} has feedback: the ${hero && !hero.climber ? 'trainee beds' : 'beds'} are hard.`;
}

/** The short form for the strip on the Hall: the day and what matters most. */
export function reportStrip(game: GameState): string {
  const report = game.reports[game.reports.length - 1];
  if (!report) return '';
  const parts: string[] = [];
  const count = (kind: ReportLine['kind']) => report.lines.filter((l) => l.kind === kind);
  const ids = (kind: 'rested' | 'idle' | 'leftDown' | 'refusing' | 'mended' | 'lifted') => (report.lines.find((l) => l.kind === kind) as { ids: string[] } | undefined)?.ids.length ?? 0;
  if (count('opened').length || count('opens').length) parts.push('a new place opened');
  if (count('lit').length) parts.push(TEMPER_WORDS.litStrip);
  if (count('rankUp').length) parts.push(`${count('rankUp').length} rank up`);
  if (count('shown').length) parts.push(`${count('shown').length} new skill`);
  if (ids('refusing')) parts.push(`${ids('refusing')} taking a break`);
  if (ids('mended')) parts.push(`${ids('mended')} rested up`);
  if (ids('lifted')) parts.push(`${ids('lifted')} feeling better`);
  if (ids('idle')) parts.push(`${ids('idle')} idle`);
  if (ids('leftDown')) parts.push(`${ids('leftDown')} want a bunk`);
  if (count('meal').length) parts.push('meal ready');
  if (count('request').length) parts.push('a new request');
  if (count('requestLapsed').length) parts.push('a request lapsed');
  if (count('promise').length) parts.push(REQUEST_WORDS.stripPromise);
  if (parts.length === 0 && ids('rested')) parts.push(`${ids('rested')} rested`);
  const more = game.reports.length > 1 ? ` (${game.reports.length} reports)` : '';
  return `Day ${report.day}: ${parts.length ? parts.join(', ') : 'a quiet day'}.${more}`;
}

export function Reports(props: { game: GameState; dispatch: Send; onBack: () => void }) {
  const { game } = props;
  const done = () => {
    props.dispatch({ type: 'readReports' });
    props.onBack();
  };
  return (
    <Panel title="Hall Report" backdrop="plaza">
      {game.reports.length === 0 && <p class="system">Nothing new, Master!</p>}
      {game.reports.map((report) => {
        const complaint = complaintText(game, report);
        return (
          <section key={report.day} class="report">
            <h3 class="system">{report.cause === 'away' ? `Welcome back, Master! Here is your Hall Report for Day ${report.day}.` : `Back in the Hall, Master! Day ${report.day}.`}</h3>
            <ul class="report-lines system">
              {report.lines.map((line, i) => (
                <li key={i}>{reportText(game, line)}</li>
              ))}
              {report.lines.length === 0 && <li>A quiet day.</li>}
            </ul>
            {complaint && report.complaint && (
              <>
                <p class="system">{complaint}</p>
                <WardenSays text={WARDEN.feedbackTip[report.complaint.about]} />
              </>
            )}
          </section>
        );
      })}
      <p class="muted small-print">
        A day passes when you clear a new floor, or come back on a new date.{game.reports.length >= UNREAD_CAP ? ` Only the last ${UNREAD_CAP} reports are kept.` : ''}
      </p>
      <button class="primary" onClick={done}>
        Done
      </button>
    </Panel>
  );
}

// ----- the training track --------------------------------------------------------

export function Track(props: { game: GameState; dispatch: Send; onBack: () => void }) {
  const { game } = props;
  const named = game.roster.filter((h) => h.named);
  const taken = named.filter((h) => h.job === 'training').length;
  return (
    <Panel title="Training Ground" onBack={props.onBack} backdrop="training-track" wide>
      <p class="system">
        Up to {trackPlaces(game)} heroes. A day of training gives 1 point, or 2 with Intensive. Training does not raise levels. {TEMPER_WORDS.trackHint}
      </p>
      <p class="muted">
        Places taken: {taken} of {trackPlaces(game)}. A day passes when you clear a new floor, or come back on a new date. A hero who climbs that day does not train.
      </p>
      <p class="muted skill-cap">
        {SKILL_WORDS.capLine(rankCap(game))} {growthAwake(game) ? SKILL_WORDS.awake : SKILL_WORDS.asleep(GROWTH_FLOOR)}
      </p>
      <TrackUpgrade game={game} dispatch={props.dispatch} />
      <ul class="job-list">
        {named.map((h) => {
          const here = h.job === 'training';
          const refusal = here ? null : jobRefusal(game, h.id, 'training');
          return (
            <li key={h.id} class={here ? 'on' : ''}>
              <Portrait hero={h} cls="portrait thumb" list />
              <span class="job-who">
                <strong>{h.name}</strong> <Stars star={h.star} birth={h.birthStar} />
                <span class="muted">{here ? trainingNote(h, game) : statusWord(h)}</span>
              </span>
              {here && (
                <label class="check" title="Double progress. 10% chance each day to need a rest: no progress that day or the next, minus 5 Mood, and no climbing until the next day.">
                  <input type="checkbox" checked={h.push} onChange={(e) => props.dispatch({ type: 'setJob', id: h.id, job: 'training', push: (e.currentTarget as HTMLInputElement).checked })} /> Intensive
                </label>
              )}
              {here ? (
                <button class="small" onClick={() => props.dispatch({ type: 'setJob', id: h.id, job: 'rest' })}>
                  Stop
                </button>
              ) : (
                <button class="small" disabled={!!refusal} title={refusal ?? undefined} onClick={() => props.dispatch({ type: 'setJob', id: h.id, job: 'training' })}>
                  Train
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p class="muted small-print">Intensive Training: double progress. 10% chance each day to need a rest. A hero who needs a rest gets no progress that day or the next, loses 5 Mood, and cannot climb until the next day.</p>
    </Panel>
  );
}

// ----- the dining hall -----------------------------------------------------------

/** What a cook candidate did before: the trade, or race and class words for a hero without one. */
function kitchenWords(id: string): string {
  const def = castById(id);
  const what = def ? (def.trade ?? kindWords(def)) : '';
  return what ? ' · ' + what : '';
}

export function Dining(props: { game: GameState; dispatch: Send; onBack: () => void }) {
  const { game } = props;
  const named = game.roster.filter((h) => h.named);
  const chef = named.find((h) => h.job === 'cook');
  return (
    <Panel title="Dining Hall" onBack={props.onBack} backdrop="plaza" wide>
      <p class="system">Assign a Chef. Each new day the Chef makes one Climbers' Meal: Climbers in your next party start with +5 Mood. Climbers only.</p>
      <p class="system">{game.meal ? "Climbers' Meal ready!" : chef ? 'No meal yet. The Chef serves when the day turns.' : 'No Chef, no meal.'}</p>
      <p class="muted">The Chef stays in the Hall and cannot climb. Changing the Chef throws away a meal that is ready.</p>
      <ul class="job-list">
        {named.map((h) => {
          const here = h.job === 'cook';
          const refusal = here ? null : jobRefusal(game, h.id, 'cook');
          return (
            <li key={h.id} class={here ? 'on' : ''}>
              <Portrait hero={h} cls="portrait thumb" list />
              <span class="job-who">
                <strong>{h.name}</strong> <Stars star={h.star} birth={h.birthStar} />
                <span class="muted">
                  {statusWord(h)}
                  {kitchenWords(h.id)}
                </span>
              </span>
              {here ? (
                <button class="small" onClick={() => props.dispatch({ type: 'setJob', id: h.id, job: 'rest' })}>
                  Relieve
                </button>
              ) : (
                <button class="small" disabled={!!refusal} title={refusal ?? undefined} onClick={() => props.dispatch({ type: 'setJob', id: h.id, job: 'cook' })}>
                  Make Chef
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

// ----- what a hero page says about skills -----------------------------------------

export interface SkillRow {
  id: string;
  name: string;
  what: string;
  /** "Rank 2", "Passive" or "Inherited!". */
  tag: string;
  /** For a passive taken on in a binding: the name it was carried from, in the people's words. */
  carriedFrom?: string;
  /** True if the fight does not use it yet. */
  idle: boolean;
  /** The highest rank the track can take it to, if that is under the usual top rank. No skill stops short of the cap now, so it is left out. */
  stopsAt?: number;
  /** Days toward the next rank, if it is being trained. */
  progress?: string;
  /** What being seasoned adds, and what the next rank with a change gives. */
  notes?: string[];
}

/** The skills a hero page may show. A low star's skill stays off the page until it has shown itself. The game sets the top rank; with none, it is 5. */
export function skillRows(hero: HeroState, game?: GameState): SkillRow[] {
  const def = castById(hero.id);
  const cap = game ? rankCap(game) : BASE_RANK_CAP;
  const rows: SkillRow[] = [];
  for (const s of def?.skills ?? []) {
    const rank = hero.skillRanks[s.id];
    if (rank === undefined) continue;
    const top = topRank(s.id, cap);
    const passive = s.kind === 'passive';
    const progress = !passive && rank < top && (hero.skillProgress[s.id] ?? 0) > 0 ? `${hero.skillProgress[s.id]} of ${daysToNextRank(rank)} points to Rank ${rank + 1}` : undefined;
    const row: SkillRow = { id: s.id, name: s.name, what: s.what, tag: passive ? 'Passive' : rankTag(s.id, rank, cap), idle: !playOf(s.id), progress };
    const notes = passive ? passiveNotes(s.id) : skillNotes(s.id, rank, cap);
    if (notes.length) row.notes = notes;
    rows.push(row);
  }
  for (const p of hero.inherited) {
    const from = CAST.flatMap((d) => d.skills).find((s) => s.id === p.id);
    rows.push({ id: p.id, name: from?.name ?? p.id, what: from?.what ?? '', tag: 'Inherited!', carriedFrom: p.from, idle: !playOf(p.id) });
  }
  return rows;
}
