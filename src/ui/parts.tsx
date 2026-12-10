// Small pieces that several screens share.

import type { ComponentChildren } from 'preact';
import { backgroundUrl, cardUrl } from './content';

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
