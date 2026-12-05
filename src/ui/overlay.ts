export interface StatusLine {
  name: string;
  what: string;
  pct: number;
}

type Where = () => { x: number; y: number } | null;

/**
 * Text that sits on top of the game: the status panel and speech bubbles.
 * These are ordinary web page elements, so the words stay sharp at any zoom.
 */
export class Overlay {
  private readonly status = document.getElementById('status')!;
  private readonly layer = document.getElementById('bubbles')!;
  private readonly live = new Map<number, { el: HTMLDivElement; left: number; where: Where }>();
  private lastStatus = '';

  constructor(onSpeed: (n: number) => void) {
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('#hud [data-speed]'));
    for (const b of buttons) {
      b.addEventListener('click', () => {
        for (const other of buttons) other.classList.toggle('on', other === b);
        onSpeed(Number(b.dataset.speed));
      });
    }
    document.getElementById('restart')?.addEventListener('click', () => window.location.reload());
  }

  setStatus(lines: StatusLine[]): void {
    const key = JSON.stringify(lines);
    if (key === this.lastStatus) return;
    this.lastStatus = key;
    const nodes = lines.map((l) => {
      const site = document.createElement('div');
      site.className = 'site';
      const name = document.createElement('div');
      name.className = 'name';
      const title = document.createElement('span');
      title.textContent = l.name;
      const pct = document.createElement('span');
      pct.textContent = `${Math.round(l.pct * 100)}%`;
      name.append(title, pct);
      const what = document.createElement('div');
      what.className = 'what';
      what.textContent = l.what;
      const bar = document.createElement('div');
      bar.className = 'bar';
      const fill = document.createElement('i');
      fill.style.width = `${Math.round(l.pct * 100)}%`;
      bar.append(fill);
      site.append(name, what, bar);
      return site;
    });
    this.status.replaceChildren(...nodes);
  }

  /** Show a speech bubble that follows whoever is talking. */
  say(id: number, text: string, seconds: number, where: Where): void {
    this.live.get(id)?.el.remove();
    const el = document.createElement('div');
    el.className = 'bubble';
    el.textContent = text;
    el.style.visibility = 'hidden';
    this.layer.append(el);
    this.live.set(id, { el, left: seconds, where });
  }

  update(dt: number): void {
    for (const [id, b] of this.live) {
      b.left -= dt;
      if (b.left <= 0) {
        b.el.remove();
        this.live.delete(id);
        continue;
      }
      const p = b.where();
      if (!p) {
        b.el.style.visibility = 'hidden';
        continue;
      }
      b.el.style.visibility = 'visible';
      b.el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`;
    }
  }
}
