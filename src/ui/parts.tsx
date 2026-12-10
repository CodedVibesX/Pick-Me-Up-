// Small pieces that several screens share.

import type { ComponentChildren } from 'preact';
import { ROOM_SIZE, backgroundUrl, cardUrl, thingUrl } from './content';
import './css/pictures.css';

export function Panel(props: { title: string; onBack?: () => void; children: ComponentChildren; backdrop?: string; wide?: boolean }) {
  return (
    <div class="panel-screen" style={props.backdrop ? { backgroundImage: `linear-gradient(rgba(8,20,26,.72), rgba(8,20,26,.9)), url(${backgroundUrl(props.backdrop)})` } : undefined}>
      <div class={'panel' + (props.wide ? ' wide' : '')}>
        <header class="panel-head">
          {props.onBack && (
            <button class="quiet" onClick={props.onBack}>
              Back
            </button>
          )}
          <h2>{props.title}</h2>
        </header>
        {props.children}
      </div>
    </div>
  );
}

export function WardenSays({ text }: { text: string }) {
  return (
    <div class="warden-says">
      <img src={cardUrl('warden')} alt="Warden Sorrel" />
      <p class="system">{text}</p>
    </div>
  );
}

/** `fill`, from 0 to 1, draws the bar to that share in place of value over max. The number shown stays the value. */
export function Meter({ label, value, max, tone, fill }: { label: string; value: number; max: number; tone?: string; fill?: number }) {
  return (
    <div class="meter">
      <span>{label}</span>
      <span class="track">
        <span class={'fill ' + (tone ?? '')} style={{ width: Math.round((fill ?? value / Math.max(1, max)) * 100) + '%' }} />
      </span>
      <span class="num">
        {value} of {max}
      </span>
    </div>
  );
}

/**
 * A thing's small picture, drawn at this size. With no name it stands beside the thing's name in words, so screen
 * readers skip it. With a name it stands alone, and the name is what a screen reader says.
 */
export function ThingPicture(props: { id: string; size: number; name?: string; class?: string }) {
  const alone = !!props.name;
  return (
    <img
      class={'thing-picture' + (props.class ? ' ' + props.class : '')}
      src={thingUrl(props.id)}
      width={props.size}
      height={props.size}
      loading="lazy"
      decoding="async"
      draggable={false}
      alt={alone ? props.name : ''}
      aria-hidden={alone ? undefined : 'true'}
    />
  );
}

/** A room's picture as a wide banner at the top of its screen. The screen's title names the room, so readers skip it. */
export function RoomBanner(props: { id: string; class?: string }) {
  return (
    <img
      class={'room-banner' + (props.class ? ' ' + props.class : '')}
      src={backgroundUrl(props.id)}
      width={ROOM_SIZE.width}
      height={ROOM_SIZE.height}
      loading="lazy"
      decoding="async"
      draggable={false}
      alt=""
      aria-hidden="true"
    />
  );
}
