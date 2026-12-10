// The Plinth from above: a still picture, places to tap, and a small figure for everyone who lives there.
// Hovering over a figure shows that person's full art. On a touch screen a tap does the same.

import { useMemo, useRef, useState } from 'preact/hooks';
import { castById } from '../data/cast';
import type { GameState, HeroDef, HeroState } from '../engine/types';
import { hasVoice, speak } from '../ports/voice';
import { buildingShut } from './Buildings';
import { PLACES, ROLE_WORD, SPOTS, THUMB_SIZE, backgroundUrl, builtLine, kindWords, pictureChain, placeLine, spriteUrl, type Place } from './content';
import { temperingShut } from './Tempering';

const W = 1280;
const H = 720;

interface Figure {
  hero: HeroState;
  x: number;
  y: number;
}

function layoutFigures(roster: HeroState[]): Figure[] {
  const used: Record<string, number> = {};
  return roster
    .map((hero) => {
      const group = !hero.named ? 'spare' : !hero.climber ? 'trainee' : hero.role;
      const spots = SPOTS[group] ?? SPOTS.back;
      const n = (used[group] = (used[group] ?? 0) + 1) - 1;
      const [x, y] = spots[n % spots.length];
      const lap = Math.floor(n / spots.length);
      return { hero, x: x + lap * 22, y: y + lap * 14 };
    })
    .sort((a, b) => a.y - b.y);
}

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

export function Hall(props: { game: GameState; onPlace: (place: Place) => void; onHero: (id: string) => void; onTalk: (id: string) => void }) {
  const { game } = props;
  const [shown, setShown] = useState<{ id: string; pinned: boolean } | null>(null);
  const figures = useMemo(() => layoutFigures(game.roster), [game.roster]);
  // Remember whether the last press was a mouse or a finger. A click alone does not always say.
  const lastPointer = useRef('mouse');
  const current = shown ? figures.find((f) => f.hero.id === shown.id) : undefined;
  const def = current ? castById(current.hero.id) : undefined;

  return (
    <div class="map" onPointerDown={(e) => e.target === e.currentTarget && setShown(null)}>
      <img class="plate" src={backgroundUrl('hall-island')} alt="The Plinth, seen from above" draggable={false} onPointerDown={() => setShown(null)} />

      {PLACES.map((p) => (
        <button
          key={p.id}
          class={'place' + (placeShut(game, p) ? ' locked' : '')}
          style={{ left: (p.x / W) * 100 + '%', top: (p.y / H) * 100 + '%', width: (p.w / W) * 100 + '%', height: (p.h / H) * 100 + '%' }}
          onClick={() => props.onPlace(p)}
        >
          <span class="place-label">
            {p.label}
            {p.plain && <em>{p.plain}</em>}
          </span>
        </button>
      ))}

      {figures.map((f) => (
        <button
          key={f.hero.id}
          class={'figure' + (f.hero.climber || !f.hero.named ? '' : ' trainee') + (shown?.id === f.hero.id ? ' lit' : '')}
          style={{ left: (f.x / W) * 100 + '%', top: (f.y / H) * 100 + '%', zIndex: 10 + Math.round(f.y) }}
          aria-label={f.hero.name}
          onPointerDown={(e) => (lastPointer.current = e.pointerType)}
          onPointerEnter={(e) => e.pointerType === 'mouse' && setShown((s) => (s?.pinned ? s : { id: f.hero.id, pinned: false }))}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setShown((s) => (s && !s.pinned && s.id === f.hero.id ? null : s))}
          onClick={() => {
            // A mouse click goes straight to the page. A finger pins the card first.
            if (lastPointer.current === 'mouse') {
              if (f.hero.named) props.onHero(f.hero.id);
            } else {
              setShown((s) => (s?.id === f.hero.id && s.pinned ? null : { id: f.hero.id, pinned: true }));
            }
          }}
        >
          <FigureArt hero={f.hero} />
        </button>
      ))}

      {current && (
        <aside
          class={'hover-card' + (current.x > W * 0.6 ? ' left' : '') + (shown?.pinned ? ' pinned' : '')}
          style={{ left: (current.x / W) * 100 + '%', top: Math.min(66, Math.max(36, (current.y / H) * 100)) + '%' }}
        >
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
            {shown?.pinned && current.hero.named && (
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
  );
}
