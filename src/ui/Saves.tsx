// The Saves screen: three games, a backup of each as plain text, and a way to bring a backup back.
// The game being played is read from memory, never from storage. Every other slot is read from storage.
// Only one confirm is open on the whole screen at a time.

import { Component, type ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { newGame, saveGame } from '../engine/game';
import type { GameState } from '../engine/types';
import { MAX_SAVE, SLOTS, hasBegun, infoOf, markOf, readSave, samePeek, slotInfo, summaryFacts, type Peek, type ReadReason, type Slot, type SlotInfo, type Store } from '../ports/saves';
import { SAVES, TITLE } from './content';

/** The edges of the page that a test replaces with fakes. */
export interface Edges {
  download: (name: string, text: string) => void;
  /** True if the text reached the clipboard. */
  copy: (text: string) => Promise<boolean>;
  /** The local date, such as 2026-12-09. */
  today: () => string;
}

/**
 * What a freshly mounted game opens on: a toast that says which game is playing, or the Saves screen with a
 * line at the top. The toast is made by the game once it has opened, so it names the day the game is on.
 */
export interface Opening {
  nowPlaying?: boolean;
  saves?: string;
}

export const freshSeed = () => (Date.now() % 2147483647) | 0;

/** The words a card says about what a slot holds. Never throws: on any error it reads as a game that cannot be read. */
export function summaryOf(info: SlotInfo): string {
  try {
    if (info.kind === 'empty') return SAVES.empty;
    if (info.kind === 'unreadable') return SAVES.unreadable;
    return SAVES.summary(summaryFacts(info.game));
  } catch {
    return SAVES.unreadable;
  }
}

/** The name of a backup file. It is never shown on screen. */
export function fileName(slot: Slot, day: number | null): string {
  return `${TITLE} game ${slot}${day === null ? '' : ' day ' + day}.txt`;
}

/** The last copy step: the selected box and the browser's own copy command. */
function copySelected(): boolean {
  try {
    return typeof document.execCommand === 'function' && document.execCommand('copy') === true;
  } catch {
    return false;
  }
}

type Pending = { act: 'play' | 'new' | 'erase' | 'load'; slot: Slot };
type Open =
  | { kind: 'backup'; slot: Slot }
  | { kind: 'load'; slot: Slot }
  | { kind: 'erase'; slot: Slot }
  | { kind: 'ask'; slot: Slot; then: Pending };

export interface SavesProps {
  /** The slot this page plays. */
  slot: Slot;
  /** The live game, or undefined when the page has none to show. */
  live?: GameState;
  store: Store;
  edges: Edges;
  /** True while the last write of the live game has failed. */
  unsaved?: boolean;
  /** The text the game part last read from or wrote to its slot. Given with a live game. */
  known?: () => string | null;
  /** Says that the slot being played was changed somewhere else. The game part then stops saving. */
  onChanged?: () => void;
  /** A line at the top, such as the one after an erase. */
  line?: string;
  onBack?: () => void;
  /** Replace the game this page plays: another slot, or a new stored game in this one. */
  onReplace: (to: Slot, opening: Opening) => void;
}

export function Saves(props: SavesProps) {
  const { slot, live, store, edges } = props;
  const [open, setOpen] = useState<Open | null>(null);
  const [message, setMessage] = useState('');
  // Bumped after a write, so the cards read storage again.
  const [, setRound] = useState(0);
  // What each card was drawn from: the read of its key, or null for the live game, which is read from memory.
  // With no live game, the slot this page plays is read from storage like the rest.
  const drawn = Object.fromEntries(SLOTS.map((s) => [s, s === slot && live ? null : store.peek(s)])) as Record<Slot, Peek | null>;
  const infos = Object.fromEntries(SLOTS.map((s) => [s, s === slot && live ? slotInfo(store, s, live) : infoOf(drawn[s] as Peek)])) as Record<Slot, SlotInfo>;
  const notes = store.notes();
  const allInUse = SLOTS.every((s) => infos[s].kind !== 'empty');

  // Another tab or window wrote to storage. Read the cards again, so none of them shows what is gone.
  useEffect(() => {
    const changed = () => setRound((r) => r + 1);
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);

  const show = (next: Open | null) => {
    setMessage('');
    setOpen(next);
  };

  /**
   * Look before a write. True if a slot read from storage still holds what its card was drawn from. If not,
   * another tab or window has changed it: nothing is written, and the cards are drawn again.
   */
  const unchanged = (s: Slot): boolean => {
    const before = drawn[s];
    if (before === null) {
      // The slot being played is drawn from memory. Its key must still hold the text the game part last read
      // or wrote. If it does not, another tab or window has put a newer game there: say so, and write nothing.
      // A read that fails goes on, as every write does.
      if (!props.known) return true;
      const now = store.peek(s);
      if (!now.ok || now.text === props.known()) return true;
      setOpen(null);
      if (props.onChanged) props.onChanged();
      return false;
    }
    if (samePeek(store.peek(s), before)) return true;
    setOpen(null);
    setMessage(SAVES.changedOther(s));
    setRound((r) => r + 1);
    return false;
  };

  /** Drop the note of a slot before it is replaced, and put it back if the browser would not make the change. */
  const replacing = (s: Slot, change: () => boolean): boolean => {
    const note = notes[s];
    store.dropNote(s);
    if (change()) return true;
    if (note) store.setNote(s, note);
    return false;
  };

  /** A step that would lose the live game's unkept moves asks for a backup first. */
  const guard = (then: Pending, go: () => void) => {
    // A game that has not reached the Hall counts as empty, so there is nothing of it to back up.
    const risky = props.unsaved && !!live && hasBegun(live) && (then.act === 'play' || then.act === 'new' || then.slot === slot);
    if (risky) show({ kind: 'ask', slot: then.act === 'play' || then.act === 'new' ? then.slot : slot, then });
    else go();
  };

  const play = (to: Slot) => props.onReplace(to, { nowPlaying: true });

  const startHere = (to: Slot) => {
    if (!unchanged(to)) return;
    if (!replacing(to, () => store.write(to, saveGame(newGame(freshSeed()))))) {
      setOpen(null);
      setMessage(SAVES.noRoom);
      return;
    }
    props.onReplace(to, { nowPlaying: true });
  };

  const erase = (s: Slot) => {
    if (!unchanged(s)) return;
    if (!replacing(s, () => store.erase(s))) {
      setOpen(null);
      setMessage(SAVES.notChanged);
      return;
    }
    if (s === slot) {
      props.onReplace(s, { saves: SAVES.erased(s) });
      return;
    }
    setOpen(null);
    setRound((r) => r + 1);
  };

  /** Put a game read from a backup into a slot. False if the browser would not keep it. */
  const put = (s: Slot, game: GameState): boolean => {
    if (!unchanged(s)) return true;
    if (!replacing(s, () => store.write(s, saveGame(game)))) return false;
    if (s === slot) props.onReplace(s, { nowPlaying: true });
    else {
      setOpen(null);
      setMessage(SAVES.loaded(s));
      setRound((r) => r + 1);
    }
    return true;
  };

  const go = (p: Pending) => {
    if (p.act === 'play') play(p.slot);
    else if (p.act === 'new') startHere(p.slot);
    else show({ kind: p.act, slot: p.slot });
  };

  const request = (p: Pending) => guard(p, () => go(p));

  return (
    <div class="panel-screen saves-screen">
      <div class="panel saves">
        <header class="panel-head">
          {props.onBack && (
            <button class="quiet" onClick={props.onBack}>
              {SAVES.back}
            </button>
          )}
          <h2>{SAVES.title}</h2>
        </header>
        {props.line && <p class="system saves-line">{props.line}</p>}
        <p class="muted">{SAVES.intro}</p>
        {!store.kept && <p class="plain death-line">{SAVES.noStorage}</p>}
        {message && <p class="system saves-message">{message}</p>}
        {allInUse && <p class="muted all-in-use">{SAVES.allInUse}</p>}
        {SLOTS.map((s) => {
          const info = infos[s];
          const current = s === slot;
          const note = notes[s];
          const mine = open && open.slot === s ? open : null;
          const asking = mine && mine.kind === 'ask' ? mine : null;
          const askAt = asking ? (asking.then.act === 'erase' ? 'erase' : 'actions') : null;
          const canPlay = !current && info.kind === 'game';
          const canStart = !current && info.kind === 'empty';
          // A slot whose key could not be read has no text to back up.
          const canBackup = info.kind === 'game' || (info.kind === 'unreadable' && info.text !== '');
          const canLoad = info.kind !== 'unreadable';
          const canErase = info.kind !== 'empty';
          return (
            <section key={s} class={'save-card' + (current ? ' current' : '')} data-slot={s}>
              <header class="save-card-head">
                <h3>{SAVES.game(s)}</h3>
                {current && <span class="badge playing">{SAVES.playingNow}</span>}
              </header>
              <p class="plain save-summary">{summaryOf(info)}</p>
              {info.kind === 'game' && (
                <p class="muted backup-line">
                  {note ? SAVES.backupLine(note.date, note.day) : SAVES.noBackup}
                  {note && note.mark !== markOf(info.text) && <> {SAVES.changedSince}</>}
                </p>
              )}
              {askAt === 'actions' && asking ? (
                <Ask slot={slot} onBackup={() => show({ kind: 'backup', slot })} onGoOn={() => (setOpen(null), go(asking.then))} />
              ) : (
                (canPlay || canStart || canBackup || canLoad) && (
                  <div class="row card-actions">
                    {canPlay && (
                      <button class="primary" onClick={() => request({ act: 'play', slot: s })}>
                        {SAVES.play}
                      </button>
                    )}
                    {canStart && <button onClick={() => request({ act: 'new', slot: s })}>{SAVES.startHere}</button>}
                    {canBackup && <button onClick={() => show(mine && mine.kind === 'backup' ? null : { kind: 'backup', slot: s })}>{SAVES.makeBackup}</button>}
                    {canLoad && <button onClick={() => (mine && mine.kind === 'load' ? show(null) : request({ act: 'load', slot: s }))}>{SAVES.loadHere}</button>}
                  </div>
                )
              )}
              {mine && mine.kind === 'backup' && info.kind !== 'empty' && (
                <Backup
                  key={'backup' + s}
                  slot={s}
                  text={info.text}
                  day={info.kind === 'game' ? info.game.day : null}
                  edges={edges}
                  onKept={() => {
                    if (info.kind === 'game') store.setNote(s, { date: edges.today(), day: info.game.day, mark: markOf(info.text) });
                    setRound((r) => r + 1);
                  }}
                />
              )}
              {mine && mine.kind === 'load' && <Load key={'load' + s} slot={s} holds={info.kind === 'game' ? info : null} onPut={(game) => put(s, game)} onNoRoom={() => (setOpen(null), setMessage(SAVES.noRoom))} />}
              {askAt === 'erase' && asking ? (
                <Ask slot={slot} onBackup={() => show({ kind: 'backup', slot })} onGoOn={() => (setOpen(null), go(asking.then))} />
              ) : mine && mine.kind === 'erase' ? (
                <div class="confirm erase-confirm">
                  <p class="plain">
                    {SAVES.eraseAsk(s)}
                    {summaryOf(info)} {SAVES.eraseWarning}
                    {current && <> {SAVES.eraseCurrent}</>}
                  </p>
                  <div class="row">
                    <button onClick={() => show(null)}>{SAVES.goBack}</button>
                    <button class="danger" onClick={() => erase(s)}>
                      {SAVES.eraseYes(s)}
                    </button>
                  </div>
                </div>
              ) : (
                canErase && (
                  <div class="row erase-row">
                    <button class="danger" onClick={() => request({ act: 'erase', slot: s })}>
                      {SAVES.erase}
                    </button>
                  </div>
                )
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** The ask before a step that would lose moves the browser did not keep. */
function Ask(props: { slot: Slot; onBackup: () => void; onGoOn: () => void }) {
  return (
    <div class="confirm unsaved-ask">
      <p class="plain">{SAVES.unsaved(props.slot)}</p>
      <div class="row">
        <button class="primary" onClick={props.onBackup}>
          {SAVES.makeBackupOf(props.slot)}
        </button>
        <button onClick={props.onGoOn}>{SAVES.goOn}</button>
      </div>
    </div>
  );
}

type Stage = 'menu' | 'fileAsk' | 'noFile' | 'copying' | 'copied' | 'refused';

/** The backup of one slot: a file, the clipboard, or the text itself. The text is exactly the save text. */
function Backup(props: { slot: Slot; text: string; day: number | null; edges: Edges; onKept: () => void }) {
  const [stage, setStage] = useState<Stage>('menu');
  const [shown, setShown] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);

  const selectBox = () => {
    const el = box.current;
    if (!el) return;
    el.value = props.text;
    el.focus();
    el.select();
  };

  // The clipboard said no: show the box, select it, and try the browser's own copy on it.
  useEffect(() => {
    if (stage !== 'copying') return;
    selectBox();
    if (copySelected()) {
      setStage('copied');
      props.onKept();
    } else setStage('refused');
  }, [stage]);

  const copy = async () => {
    let ok = false;
    try {
      ok = (await props.edges.copy(props.text)) === true;
    } catch {
      ok = false;
    }
    if (ok) {
      setStage('copied');
      props.onKept();
    } else {
      setShown(true);
      setStage('copying');
    }
  };

  return (
    <div class="backup-panel">
      <div class="row">
        <button
          onClick={() => {
            props.edges.download(fileName(props.slot, props.day), props.text);
            setStage('fileAsk');
          }}
        >
          {SAVES.asFile}
        </button>
        <button onClick={copy}>{SAVES.copyText}</button>
        <button onClick={() => setShown(true)}>{SAVES.showText}</button>
      </div>
      {stage === 'fileAsk' && (
        <div class="confirm">
          <p class="plain">{SAVES.fileAsk}</p>
          <div class="row">
            <button
              class="primary"
              onClick={() => {
                setStage('menu');
                props.onKept();
              }}
            >
              {SAVES.fileYes}
            </button>
            <button onClick={() => setStage('noFile')}>{SAVES.fileNo}</button>
          </div>
        </div>
      )}
      {stage === 'noFile' && <p class="system">{SAVES.afterNoFile}</p>}
      {stage === 'copied' && <p class="system">{SAVES.copied}</p>}
      {stage === 'refused' && <p class="plain death-line">{SAVES.copyRefused}</p>}
      {shown && (
        <div class="backup-text">
          <textarea
            ref={box}
            class="save-text"
            rows={6}
            aria-label={SAVES.textLabel}
            value={props.text}
            spellcheck={false}
            onFocus={(e) => (e.currentTarget as HTMLTextAreaElement).select()}
            // The box can be edited so a phone lets it be selected, but an edit is put back at once.
            onInput={(e) => ((e.currentTarget as HTMLTextAreaElement).value = props.text)}
          />
          <button onClick={selectBox}>{SAVES.selectAll}</button>
        </div>
      )}
    </div>
  );
}

type Found = { ok: true; game: GameState } | { ok: false; reason: ReadReason };

/** Bringing a backup into one slot: from a file or from pasted text, read by the one reader. */
function Load(props: { slot: Slot; holds: Extract<SlotInfo, { kind: 'game' }> | null; onPut: (game: GameState) => boolean; onNoRoom: () => void }) {
  const [paste, setPaste] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const [confirm, setConfirm] = useState(false);

  const take = (result: Found) => {
    setConfirm(false);
    setFound(result);
  };

  // A new text in the box, or a new file, drops the old read, so Put it in can only store what is read now.
  const forget = () => {
    setConfirm(false);
    setFound(null);
  };

  const fromFile = async (input: HTMLInputElement) => {
    forget();
    const file = input.files && input.files[0];
    if (!file) return;
    if (file.size > MAX_SAVE) {
      take({ ok: false, reason: 'too large' });
      return;
    }
    try {
      take(readSave(await file.text()));
    } catch {
      take({ ok: false, reason: 'not a save' });
    }
  };

  const putIt = (game: GameState) => {
    if (!props.onPut(game)) props.onNoRoom();
  };

  return (
    <div class="load-panel">
      <label class="file-pick">
        <span>{SAVES.chooseFile}</span>
        <input type="file" onChange={(e) => void fromFile(e.currentTarget as HTMLInputElement)} />
      </label>
      <label class="paste">
        <span>{SAVES.pasteLabel}</span>
        <textarea
          class="paste-text"
          rows={6}
          value={paste}
          spellcheck={false}
          onInput={(e) => {
            setPaste((e.currentTarget as HTMLTextAreaElement).value);
            forget();
          }}
        />
      </label>
      <button onClick={() => take(readSave(paste))}>{SAVES.readIt}</button>
      {found && !found.ok && <p class="plain death-line read-reason">{SAVES.reasons[found.reason]}</p>}
      {found && found.ok && (
        <div class="found">
          <p class="plain">
            {SAVES.found}
            {summaryOf({ kind: 'game', game: found.game, text: '' })}
          </p>
          {confirm && props.holds ? (
            <div class="confirm replace-confirm">
              <p class="plain">
                {SAVES.holds(props.slot)}
                {summaryOf(props.holds)} {SAVES.replaceWarning}
              </p>
              <div class="row">
                <button onClick={() => setConfirm(false)}>{SAVES.goBack}</button>
                <button class="danger" onClick={() => putIt(found.game)}>
                  {SAVES.replace(props.slot)}
                </button>
              </div>
            </div>
          ) : (
            <button class="primary" onClick={() => (props.holds ? setConfirm(true) : putIt(found.game))}>
              {SAVES.putIn(props.slot)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Catches an error while drawing its children and shows the fallback in their place. */
export class Boundary extends Component<{ fallback: () => ComponentChildren; children?: ComponentChildren }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback() : this.props.children;
  }
}

/** The last fallback, if the Saves screen itself cannot be drawn: the raw stored text of each slot. */
export function RawTexts({ store }: { store: Store }) {
  return (
    <div class="panel-screen saves-screen">
      <div class="panel saves raw-texts">
        <h2>{SAVES.rawTitle}</h2>
        {SLOTS.map((s) => {
          let text = '';
          try {
            text = store.text(s) ?? '';
          } catch {
            text = '';
          }
          return (
            <label key={s} class="paste">
              <span>{SAVES.game(s)}</span>
              <textarea class="save-text" rows={6} readOnly value={text} />
            </label>
          );
        })}
      </div>
    </div>
  );
}
