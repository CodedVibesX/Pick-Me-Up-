// The Binding House. The app calls it Enhancement and sells it in its own bright words.
// The numbers it shows are real. The plain lines at the end say what was done.

import { useEffect, useState } from 'preact/hooks';
import { isTiedTo } from '../engine/bonds';
import { bindPreview } from '../engine/game';
import { hiddenSkills } from '../engine/island';
import type { Action, GameState, HeroState, Inherited } from '../engine/types';
import { speak, speakOnly } from '../ports/voice';
import { WARDEN } from './content';
import { Portrait, Stars } from './Hall';
import { skillName } from './Island';
import { Panel, WardenSays } from './parts';

type Send = (a: Action) => GameState;

/** What the screen shows once a binding is done. */
interface Done {
  host: HeroState;
  donors: HeroState[];
  xp: number;
  gained: Inherited[];
  hostLine: string | null;
  witness: { name: string; line: string } | null;
}

function Tile(props: { hero: HeroState; chosen?: boolean; disabled?: boolean; note: string; onPick: () => void }) {
  return (
    <button class={'tile' + (props.chosen ? ' chosen front' : '')} disabled={props.disabled} onClick={props.onPick}>
      <Portrait hero={props.hero} list />
      <strong>{props.hero.name}</strong>
      <Stars star={props.hero.star} birth={props.hero.birthStar} />
      <span class="muted">{props.note}</span>
    </button>
  );
}

export function Binding(props: { game: GameState; dispatch: Send; onBack: () => void }) {
  const { game } = props;
  const [hostId, setHostId] = useState('');
  const [donorIds, setDonorIds] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  // The last button wakes a moment after it appears, and sits away from the one before it,
  // so two quick taps cannot kill anyone.
  const [awake, setAwake] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  useEffect(() => {
    if (!confirming) return;
    setAwake(false);
    const timer = window.setTimeout(() => setAwake(true), 1000);
    return () => window.clearTimeout(timer);
  }, [confirming]);

  const host = game.roster.find((h) => h.id === hostId);
  const donors = donorIds.map((id) => game.roster.find((h) => h.id === id)).filter((h): h is HeroState => !!h);
  const preview = host && donors.length > 0 ? bindPreview(game, host.id, donors.map((d) => d.id)) : null;

  const reset = () => {
    setHostId('');
    setDonorIds([]);
    setConfirming(false);
    setDone(null);
  };

  const toggle = (id: string) => setDonorIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : ids.length < 3 ? [...ids, id] : ids));

  const commit = () => {
    if (!host || !preview) return;
    const before = game;
    const next = props.dispatch({ type: 'bind', hostId: host.id, donorIds: donors.map((d) => d.id) });
    if (next === before) {
      setConfirming(false);
      return;
    }
    const after = next.roster.find((h) => h.id === host.id) ?? host;
    const gained = after.inherited.filter((p) => !host.inherited.some((q) => q.id === p.id && q.from === p.from));
    const turn = next.ossuary.length;
    const firstNamed = donors.find((d) => d.named);
    // The host speaks only if their own file has a line for carrying someone. No everyday line stands in.
    const hostLine = after.named && firstNamed ? speakOnly({ heroId: after.id, moment: 'carrying', dead: firstNamed.name, turn }) : null;
    // One named witness who was tied to a donor says the name and that they are dead.
    let witness: Done['witness'] = null;
    for (const w of next.roster) {
      if (!w.named || w.id === after.id) continue;
      const lost = donors.find((d) => d.named && isTiedTo(before, w.id, d.id));
      if (!lost) continue;
      witness = { name: w.name, line: speak({ heroId: w.id, moment: 'after a binding', dead: lost.name, turn }, `${lost.name} is dead.`) };
      break;
    }
    setDone({ host: after, donors, xp: preview.xp, gained, hostLine, witness });
    setConfirming(false);
  };

  // ----- after -----
  if (done) {
    return (
      <Panel title="Enhancement" backdrop="plaza">
        <p class="system">Enhancement complete!</p>
        <p class="system">
          +{done.xp} EXP! {done.host.name} is now Level {done.host.level}.
        </p>
        {done.gained.map((p) => (
          <p key={p.id} class="system">
            Inherited: {skillName(p.id)}!
          </p>
        ))}
        {done.donors.map((d) => (
          <p key={d.id} class="plain death-line">
            {d.name}. {d.named ? `${d.star} ${d.star === 1 ? 'notch' : 'notches'}.` : 'Spare hand.'} Bound into {done.host.name}. Dead.
          </p>
        ))}
        {done.hostLine && (
          <blockquote class="said">
            <b>{done.host.name}:</b> {done.hostLine}
          </blockquote>
        )}
        {done.witness && (
          <blockquote class="said">
            <b>{done.witness.name}:</b> {done.witness.line}
          </blockquote>
        )}
        <div class="row">
          <button onClick={reset}>Enhance again</button>
          <span class="spacer" />
          <button class="primary" onClick={props.onBack}>
            Back to the Hall
          </button>
        </div>
      </Panel>
    );
  }

  // ----- the last step -----
  if (confirming && host && preview) {
    return (
      <Panel title="Confirm Enhancement?" backdrop="plaza">
        <div class="row confirm-top">
          <p class="system">This cannot be undone.</p>
          <span class="spacer" />
          <button class="danger" disabled={!awake} onClick={commit}>
            Confirm
          </button>
        </div>
        <p class="system">
          {host.name} gains {preview.xp} EXP. Used as Enhancement materials:
        </p>
        <div class="roster compact">
          {donors.map((d) => (
            <div key={d.id} class="tile">
              <Portrait hero={d} list />
              <strong>{d.name}</strong>
              <Stars star={d.star} birth={d.birthStar} />
              <span class="muted">{d.named ? 'Named hero' : 'Spare hand'}</span>
            </div>
          ))}
        </div>
        <div class="row">
          <button onClick={() => setConfirming(false)}>Cancel</button>
        </div>
      </Panel>
    );
  }

  // ----- choosing -----
  const others = game.roster.filter((h) => h.id !== hostId);
  const spares = others.filter((h) => !h.named);
  const named = others.filter((h) => h.named);
  const full = donorIds.length >= 3;
  const halved = host ? donors.filter((d) => host.star - d.star >= 2) : [];

  return (
    <Panel title="Enhancement" onBack={props.onBack} backdrop="plaza" wide>
      <WardenSays text={WARDEN.bindingPitch} />
      {!host && (
        <>
          <p class="system">Choose a hero to Enhance!</p>
          <div class="roster compact">
            {game.roster.map((h) => (
              <Tile key={h.id} hero={h} disabled={h.fracture >= 5} note={h.fracture >= 5 ? 'Stress at maximum' : h.named ? `Level ${h.level} · Stress ${h.fracture} of 5` : `Level ${h.level} · Spare hand`} onPick={() => setHostId(h.id)} />
            ))}
          </div>
        </>
      )}
      {host && (
        <>
          <div class="row bind-host">
            <Portrait hero={host} cls="portrait thumb" list />
            <span>
              <strong>{host.name}</strong> <Stars star={host.star} birth={host.birthStar} />
              <span class="muted"> Level {host.level}</span>
            </span>
            <span class="spacer" />
            <button class="small" onClick={reset}>
              Change
            </button>
          </div>
          <p class="system">Choose up to 3 heroes as Enhancement materials!</p>
          {spares.length > 0 && (
            <>
              <h3>Spare hands</h3>
              <div class="roster compact">
                {spares.map((h) => (
                  <Tile key={h.id} hero={h} chosen={donorIds.includes(h.id)} disabled={full && !donorIds.includes(h.id)} note={`Level ${h.level}`} onPick={() => toggle(h.id)} />
                ))}
              </div>
            </>
          )}
          {named.length > 0 && (
            <>
              <h3>Named heroes</h3>
              <div class="roster compact">
                {named.map((h) => (
                  <Tile key={h.id} hero={h} chosen={donorIds.includes(h.id)} disabled={full && !donorIds.includes(h.id)} note={`Level ${h.level}`} onPick={() => toggle(h.id)} />
                ))}
              </div>
            </>
          )}
          {preview && (
            <div class="bind-preview system">
              <p>
                {host.name} gains {preview.xp} EXP! Level {preview.levelBefore} to {preview.levelAfter}.
              </p>
              {donors.length > 1 && <p>EXP is split among {donors.length} heroes.</p>}
              {halved.some((d) => d.named) && <p>Rarity gap: EXP halved for {halved.filter((d) => d.named).map((d) => d.name).join(', ')}.</p>}
              {halved.some((d) => !d.named) && <p>Spare hand: half EXP.</p>}
              {host.named && (
                <p>
                  Stress +1. Now {preview.fractureAfter} of 5.{preview.fractureAfter >= 5 ? ' At maximum Stress a hero cannot climb!' : ''}
                </p>
              )}
              {preview.mayPassOn.map((m) => {
                const donor = donors.find((d) => d.id === m.donorId);
                // A skill nobody has seen is not named here, or the House would be a free look at every hidden one.
                // What was passed on is named after the binding.
                if (donor && hiddenSkills(donor).length > 0) return <p key={m.donorId}>Inherit chance from {donor.name}: unknown. Not every skill has been seen.</p>;
                return <p key={m.donorId}>{m.passives.length > 0 ? `Inherit chance: 25% from ${donor?.name}: ${m.passives.map(skillName).join(', ')}.` : `${donor?.name}: nothing to inherit.`}</p>;
              })}
            </div>
          )}
          <div class="row">
            <span class="muted">{donors.length === 0 ? 'Nobody chosen yet.' : `${donors.length} chosen.`}</span>
            <span class="spacer" />
            <button class="primary" disabled={!preview} onClick={() => setConfirming(true)}>
              Enhance
            </button>
          </div>
        </>
      )}
    </Panel>
  );
}
