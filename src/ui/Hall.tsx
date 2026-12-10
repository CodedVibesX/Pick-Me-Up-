// The island from above: stone platforms on one sea, places to tap, and a small figure for everyone who lives there.
// The island grows. It starts as one platform that fits the screen, and every platform that comes later lies
// further out, so the map is dragged to see it all. Hovering over a figure shows that person's full art.
// On a touch screen a tap does the same.

import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { castById } from '../data/cast';
import type { GameState, HeroDef, HeroState } from '../engine/types';
import { hasVoice, speak } from '../ports/voice';
import { buildingShut } from './Buildings';
import { ROLE_WORD, THUMB_SIZE, builtLine, isleUrl, kindWords, pictureChain, placeLine, spriteUrl, type Place } from './content';
import { ISLE_WORDS, PLATE, SKIRT, bounds, bridges, comesWhen, figuresOf, gateposts, plateAt, placeBox, placesOf, standing } from './isle';
import { temperingShut } from './Tempering';
import './css/isle.css';

/** A named hero's star pips. A star under 3 is a spare hand or an old record, and draws nothing. */
export function Stars({ star, birth }: { star: number; birth?: number }) {
  if (!(star >= 3)) return null;
  return (
    <span class="stars" aria-label={star + ' star'}>
      {Array.from({ length: star }, (_, i) => (
        <i key={i} class={birth !== undefined && i >= birth ? 'pip earned' : 'pip'} />
      ))}
    </span>
  );
}

/**
 * A hero's picture. In a list (list set) it asks for the small thumb, loads only when scrolled near,
 * and keeps a set size so a long list does not jump as pictures arrive. Each failed load moves one
 * step down the chain from pictureChain and stops on the initials tile, so it cannot loop.
 * The step belongs to one hero id: when the same image is reused for someone else, it starts again at the top.
 */
export function Portrait({ hero, cls, list }: { hero: { id: string; name: string; star: number; named: boolean }; cls?: string; list?: boolean }) {
  const chain = pictureChain(hero, list ? 'thumb' : 'card');
  const [miss, setMiss] = useState({ id: hero.id, step: 0 });
  const step = miss.id === hero.id ? Math.min(miss.step, chain.length - 1) : 0;
  const sized = list ? { loading: 'lazy' as const, width: THUMB_SIZE.width, height: THUMB_SIZE.height } : {};
  return (
    <img
      class={cls ?? 'portrait'}
      // Loading lazy has to be set before src, or a browser starts the download at once.
      {...sized}
      src={chain[step]}
      alt={hero.name}
      draggable={false}
      onError={() => {
        if (step < chain.length - 1) setMiss({ id: hero.id, step: step + 1 });
      }}
    />
  );
}

/**
 * The short lines under a name on the reveal and on the hover card. Race and class words show once:
 * as their own line for a hero with a trade, in the trade's place for a hero without one, or inside
 * the built line for a hero with no voice file. A hero with a voice says the line it is given.
 */
export function CardWords({ def, spoken }: { def: HeroDef; spoken: string }) {
  const voiced = hasVoice(def.id);
  const kind = kindWords(def);
  const place = placeLine(def, voiced);
  return (
    <>
      {voiced && def.trade && kind && <span class="muted">{kind}</span>}
      {place && <span class="muted">{place}</span>}
      {voiced ? spoken && <q>{spoken}</q> : <span class="muted">{builtLine(def)}</span>}
    </>
  );
}

function HoverWords({ def }: { def: HeroDef }) {
  return <CardWords def={def} spoken={def.sampleLine ?? (hasVoice(def.id) ? speak({ heroId: def.id, moment: 'any', turn: 0 }, '') : '')} />;
}

function FigureArt({ hero }: { hero: HeroState }) {
  const [broken, setBroken] = useState(false);
  if (!hero.named || broken) return <span class="figure-blank" aria-hidden="true" />;
  return <img src={spriteUrl(hero.id)} alt="" draggable={false} onError={() => setBroken(true)} />;
}

/** True while a place is drawn as shut: locked for good, before its floor, or shut by the pack that owns it. */
function placeShut(game: GameState, p: Place): boolean {
  if (p.opens === 'locked') return true;
  if (p.opens === 'building' && buildingShut(game, p)) return true;
  if (p.opens === 'tempering' && temperingShut(game)) return true;
  return p.opensAfter !== undefined && game.highestFloor < p.opensAfter;
}

/**
 * What this page last saw of each game's island: which platforms stood, and the point of the map that was in the
 * middle of the view, in map units. It is kept only while the page is open and never saved. It tells a platform
 * that is new since the last look from one that was there, and it brings the view back to where the Master left
 * it, also when the island has grown since. A game is known by its salt.
 */
const lastLook = new Map<number, { plates: string[]; at: { x: number; y: number } | null }>();

/** Forgets every island this page has seen. For tests. */
export function forgetIsland(): void {
  lastLook.clear();
}

/** How far the mouse has to move with the button down before a press becomes a drag. */
const DRAG_START = 6;

interface Shown {
  id: string;
  pinned: boolean;
  /** Where the figure stood in the map's box when its card opened, as shares of the box from 0 to 1. */
  at: { x: number; y: number };
}

export function Hall(props: { game: GameState; onPlace: (place: Place) => void; onHero: (id: string) => void; onTalk: (id: string) => void }) {
  const { game } = props;
  const plates = standing(game);
  const ids = plates.map((p) => p.id);
  const key = ids.join(' ');
  const box = bounds(plates);
  const links = bridges(plates);
  const posts = gateposts(plates);
  const { here, later } = placesOf(plates);
  const figures = useMemo(() => figuresOf(game, plates), [game.roster, key]);

  const [shown, setShown] = useState<Shown | null>(null);
  /** Platforms that are new since this page last looked at this game. They rise, and the view goes to them. */
  const [fresh, setFresh] = useState<string[]>([]);
  const [noteShut, setNoteShut] = useState(false);
  /** True while the whole island is drawn small enough to fit the view. */
  const [all, setAll] = useState(false);
  /** A platform to bring to the middle of the view once the close view is drawn again. */
  const [goTo, setGoTo] = useState<string | null>(null);

  const wrap = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  // Remember whether the last press was a mouse or a finger. A click alone does not always say.
  const lastPointer = useRef('mouse');
  /** True right after a drag with the mouse, so the click that ends the drag opens nothing. */
  const dragged = useRef(false);
  /** True while the whole island was the last thing shown, so the way back knows it has to find its place again. */
  const wasAll = useRef(false);

  const current = shown ? figures.find((f) => f.hero.id === shown.id) : undefined;
  const def = current ? castById(current.hero.id) : undefined;

  /** Brings one platform to the middle of the view. */
  const centreOn = (id: string, smooth: boolean) => {
    const el = view.current;
    const target = el?.querySelector<HTMLElement>(`[data-plate="${id}"]`);
    if (!el || !target || typeof el.scrollTo !== 'function') return;
    const a = el.getBoundingClientRect();
    const b = target.getBoundingClientRect();
    const calm = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({
      left: el.scrollLeft + b.left + b.width / 2 - (a.left + a.width / 2),
      top: el.scrollTop + b.top + b.height / 2 - (a.top + a.height / 2),
      behavior: smooth && !calm ? 'smooth' : 'auto',
    });
  };

  /** Puts the view back where this page last left it. False when it was never moved. */
  const backToLook = (): boolean => {
    const el = view.current;
    const at = lastLook.get(game.salt)?.at;
    if (!el || !at) return false;
    el.scrollLeft = ((at.x - box.x) / box.w) * el.scrollWidth - el.clientWidth / 2;
    el.scrollTop = ((at.y - box.y) / box.h) * el.scrollHeight - el.clientHeight / 2;
    return true;
  };

  // On the first look at a game the view rests on the home platform. On a later look it is where it was left.
  // If a platform is new since then, the view travels from there to the newest one and the app says so.
  useLayoutEffect(() => {
    const was = lastLook.get(game.salt);
    const now = was ? ids.filter((id) => !was.plates.includes(id)) : [];
    lastLook.set(game.salt, { plates: ids, at: was?.at ?? null });
    setFresh(now);
    setNoteShut(false);
    if (!view.current) return;
    if (!backToLook()) centreOn('home', false);
    if (now.length > 0) centreOn(now[now.length - 1], true);
  }, [key, game.salt]);

  // Leaving the view of the whole island: go to the platform that was picked there. With none picked, go back
  // to where the close view was left, or to the home platform if it was never moved.
  useLayoutEffect(() => {
    if (all) {
      wasAll.current = true;
      return;
    }
    if (goTo !== null) {
      centreOn(goTo, false);
      setGoTo(null);
    } else if (wasAll.current && !backToLook()) centreOn('home', false);
    wasAll.current = false;
  }, [all, goTo]);

  const onScroll = () => {
    const el = view.current;
    const look = lastLook.get(game.salt);
    if (el && look && !all && el.scrollWidth > 0 && el.scrollHeight > 0) {
      look.at = {
        x: box.x + ((el.scrollLeft + el.clientWidth / 2) / el.scrollWidth) * box.w,
        y: box.y + ((el.scrollTop + el.clientHeight / 2) / el.scrollHeight) * box.h,
      };
    }
    // A card that only hovers belongs to a figure that has just moved away under it.
    setShown((s) => (s && !s.pinned ? null : s));
  };

  // A finger drags the map by itself, since the view scrolls. A mouse needs this: hold the button and pull.
  const startDrag = (e: PointerEvent) => {
    const target = e.target as Element | null;
    if (!target?.closest('.figure')) setShown((s) => (s?.pinned ? null : s));
    const el = view.current;
    if (!el || all || e.pointerType !== 'mouse' || e.button !== 0) return;
    const from = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop };
    let moving = false;
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      el.classList.remove('dragging');
      if (moving) {
        dragged.current = true;
        // The click that ends a drag comes at once or not at all.
        setTimeout(() => (dragged.current = false), 0);
      }
    };
    const move = (m: PointerEvent) => {
      // The button is up, and the release was never seen: it happened outside the window. The drag is over.
      if ((m.buttons & 1) === 0) {
        stop();
        return;
      }
      const dx = m.clientX - from.x;
      const dy = m.clientY - from.y;
      if (!moving && Math.hypot(dx, dy) < DRAG_START) return;
      moving = true;
      el.classList.add('dragging');
      el.scrollLeft = from.left - dx;
      el.scrollTop = from.top - dy;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
  };

  const afterDrag = (e: MouseEvent) => {
    if (!dragged.current) return;
    dragged.current = false;
    e.stopPropagation();
    e.preventDefault();
  };

  /** Where a figure stands in the map's box right now, as shares of the box. */
  const spotOf = (el: Element): { x: number; y: number } => {
    const outer = wrap.current?.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (!outer || !(outer.width > 0) || !(outer.height > 0)) return { x: 0.5, y: 0.5 };
    return { x: (r.left + r.width / 2 - outer.left) / outer.width, y: (r.top - outer.top) / outer.height };
  };

  const left = (x: number) => ((x - box.x) / box.w) * 100 + '%';
  const top = (y: number) => ((y - box.y) / box.h) * 100 + '%';
  const wide = (w: number) => (w / box.w) * 100 + '%';
  const tall = (h: number) => (h / box.h) * 100 + '%';
  const minRow = Math.min(...plates.map((p) => p.row));

  return (
    <>
      <div class="map" ref={wrap}>
        <div
          class={'isle-view' + (all ? ' all' : '')}
          ref={view}
          tabIndex={0}
          role="group"
          aria-label={ISLE_WORDS.view}
          onPointerDown={startDrag}
          onClickCapture={afterDrag}
          onScroll={onScroll}
        >
          <div class="isle-world" style={`--bw:${box.w};--bh:${box.h};background-image:url(${isleUrl('sea')})`}>
            <div class="isle-stage">
              {plates.map((p) => (
                <img
                  key={p.id}
                  data-plate={p.id}
                  class={'isle-plate' + (fresh.includes(p.id) ? ' fresh' : '')}
                  // Loading lazy has to be set before src, or a browser starts the download at once.
                  loading={p.id === 'home' ? 'eager' : 'lazy'}
                  src={isleUrl(p.art(game))}
                  alt={p.alt}
                  draggable={false}
                  style={{ left: left(plateAt(p).x - SKIRT), top: top(plateAt(p).y - SKIRT), width: wide(PLATE + 2 * SKIRT), zIndex: 2 + p.row - minRow }}
                />
              ))}

              {all &&
                plates.map((p) => (
                  // Seen whole, each platform is one button: a press, or Enter on it, goes close to that platform.
                  <button
                    key={p.id}
                    class="isle-pick"
                    aria-label={p.alt}
                    data-pick={p.id}
                    style={{ left: left(plateAt(p).x), top: top(plateAt(p).y), width: wide(PLATE), height: tall(PLATE) }}
                    onClick={() => {
                      setGoTo(p.id);
                      setAll(false);
                    }}
                  />
                ))}

              {links.map((b) => (
                // A bridge is one long picture seen through a box of the right length. Its two ends fade into the rims.
                <span
                  key={b.id}
                  class={'isle-bridge ' + b.kind}
                  aria-hidden="true"
                  style={`left:${left(b.x)};top:${top(b.y)};width:${wide(b.w)};height:${tall(b.h)};--fade:${(b.fade * 100).toFixed(1)}%;background-image:url(${isleUrl('bridge-' + b.kind)})`}
                />
              ))}

              {posts.map((p) => (
                <img key={p.id} class="isle-post" src={isleUrl('post')} alt="" aria-hidden="true" draggable={false} loading="lazy" style={{ left: left(p.x), top: top(p.y), width: wide(p.w) }} />
              ))}

              {here.map((p) => {
                const at = placeBox(p);
                return (
                  <button
                    key={p.id}
                    class={'place' + (placeShut(game, p) ? ' locked' : '')}
                    style={{ left: left(at.x), top: top(at.y), width: wide(at.w), height: tall(at.h) }}
                    onClick={() => props.onPlace(p)}
                  >
                    <span class="place-label">
                      {p.label}
                      {p.plain && <em>{p.plain}</em>}
                    </span>
                  </button>
                );
              })}

              {figures.map((f) => (
                <button
                  key={f.hero.id}
                  class={'figure' + (f.hero.climber || !f.hero.named ? '' : ' trainee') + (shown?.id === f.hero.id ? ' lit' : '')}
                  style={{ left: left(f.x), top: top(f.y), zIndex: 100 + Math.round(f.y - box.y) }}
                  aria-label={f.hero.name}
                  data-on={f.plate}
                  onPointerDown={(e) => (lastPointer.current = e.pointerType)}
                  onPointerEnter={(e) => {
                    if (e.pointerType !== 'mouse') return;
                    const at = spotOf(e.currentTarget);
                    setShown((s) => (s?.pinned ? s : { id: f.hero.id, pinned: false, at }));
                  }}
                  onPointerLeave={(e) => e.pointerType === 'mouse' && setShown((s) => (s && !s.pinned && s.id === f.hero.id ? null : s))}
                  onClick={(e) => {
                    // A mouse click goes straight to the page. A finger pins the card first.
                    if (lastPointer.current === 'mouse') {
                      if (f.hero.named) props.onHero(f.hero.id);
                    } else {
                      const at = spotOf(e.currentTarget);
                      setShown((s) => (s?.id === f.hero.id && s.pinned ? null : { id: f.hero.id, pinned: true, at }));
                    }
                  }}
                >
                  <FigureArt hero={f.hero} />
                </button>
              ))}
            </div>
          </div>
        </div>

        {plates.length > 1 && (
          <div class="isle-tools">
            <button
              class="small"
              onClick={() => {
                if (all) {
                  setGoTo('home');
                  setAll(false);
                } else centreOn('home', true);
              }}
            >
              {ISLE_WORDS.centre}
            </button>
            <button
              class="small isle-all"
              aria-pressed={all}
              onClick={() => {
                setShown(null);
                setAll(!all);
              }}
            >
              {all ? ISLE_WORDS.closer : ISLE_WORDS.all}
            </button>
          </div>
        )}

        {fresh.length > 0 && !noteShut && (
          <p class="isle-note" role="status">
            {ISLE_WORDS.grown}
            <button class="isle-note-shut" aria-label={ISLE_WORDS.shut} onClick={() => setNoteShut(true)}>
              ×
            </button>
          </p>
        )}

        {current && shown && (
          <aside class={'hover-card' + (shown.at.x > 0.6 ? ' left' : '') + (shown.pinned ? ' pinned' : '')} style={{ left: shown.at.x * 100 + '%' }}>
            <Portrait hero={current.hero} />
            <div class="hover-text">
              <strong>{current.hero.name}</strong>
              <Stars star={current.hero.star} birth={current.hero.birthStar} />
              {current.hero.named ? (
                <span class="muted">
                  {current.hero.climber ? 'Climber' : 'Trainee'} · {ROLE_WORD[current.hero.role]} · Level {current.hero.level}
                </span>
              ) : (
                <span class="muted">A spare hand. No file, no voice.</span>
              )}
              {def && <HoverWords def={def} />}
              {shown.pinned && current.hero.named && (
                <span class="row">
                  <button class="small" onClick={() => props.onHero(current.hero.id)}>
                    Open page
                  </button>
                  {hasVoice(current.hero.id) && (
                    <button class="small" onClick={() => props.onTalk(current.hero.id)}>
                      Talk
                    </button>
                  )}
                </span>
              )}
            </div>
          </aside>
        )}
      </div>

      {later.length > 0 && (
        <details class="isle-later">
          <summary>{ISLE_WORDS.later(later.length)}</summary>
          <div class="isle-signs">
            {later.map((p) => {
              const when = comesWhen(p, game);
              // A place that only comes with something the Master builds has no screen of its own to show before then.
              const press = p.id === 'wing' || p.id === 'far' || p.id === 'drill' ? { ...p, opens: 'locked' as const, opensAfter: undefined, note: when.charAt(0).toUpperCase() + when.slice(1) + '.' } : p;
              return (
                <button key={p.id} class={'place sign' + (placeShut(game, p) ? ' locked' : '')} onClick={() => props.onPlace(press)}>
                  <span class="place-label">
                    {p.label}
                    {p.plain && <em>{p.plain}</em>}
                  </span>
                  {when && <small>{when}</small>}
                </button>
              );
            })}
          </div>
        </details>
      )}
    </>
  );
}
