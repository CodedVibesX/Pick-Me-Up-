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

export function Meter({ label, value, max, tone }: { label: string; value: number; max: number; tone?: string }) {
  return (
    <div class="meter">
      <span>{label}</span>
      <span class="track">
        <span class={'fill ' + (tone ?? '')} style={{ width: Math.round((value / Math.max(1, max)) * 100) + '%' }} />
      </span>
      <span class="num">
        {value} of {max}
      </span>
    </div>
  );
}
