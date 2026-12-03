import { el, icon, moreInfo, type Hass, type Entity } from './types';
import css from './airpurifier.css' with { type: 'text' };
import glass from './glass.css' with { type: 'text' };

/**
 * Air purifier card: an on/off switch plus the purifier's sensors (gas sensor and its level, filter life,
 * ambient brightness). Only `entity` is required; each sensor hides when it is not configured or missing.
 */
export interface AirPurifierConfig {
  type?: string;
  name?: string;
  /** The purifier's fan entity, e.g. fan.air_purifier. Its preset modes become the mode selector. */
  entity: string;
  /** Optional select entity to use for modes instead of the fan's preset modes. */
  mode?: string;
  /** Filter life sensor (%). */
  filter?: string;
  /** Gas sensor reading. */
  gas?: string;
  /** Gas sensor level sensor, a word such as Good / Moderate / Poor. */
  gas_level?: string;
  /** Ambient brightness sensor. */
  brightness?: string;
}

type Quality = 'good' | 'fair' | 'poor' | '';

function quality(level?: string): Quality {
  const v = (level || '').toLowerCase();
  if (/excellent|good|fresh|clean|great/.test(v)) return 'good';
  if (/moderate|fair|medium|normal|ok/.test(v)) return 'fair';
  if (/poor|bad|unhealthy|high|heavy|severe/.test(v)) return 'poor';
  return '';
}

export class FlatwhiteAirPurifierCard extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' });
  private config: AirPurifierConfig = { entity: '' };
  private data?: Hass;
  private nodes: Record<string, HTMLElement> = {};
  private busy = false;

  static get observedAttributes() { return ['appearance']; }
  attributeChangedCallback() { this.applyAppearance(); }

  setConfig(config: AirPurifierConfig) {
    if (!config?.entity) throw new Error('entity is required');
    this.config = { ...config };
    this.nodes = {};
    this.build();
    this.update();
  }
  set hass(value: Hass) { this.data = value; this.update(); }
  get hass() { return this.data as Hass; }
  connectedCallback() { this.build(); this.update(); }
  getCardSize() { return 3; }
  getGridOptions() { return { columns: 6, rows: 3, min_columns: 4, min_rows: 2 }; }

  private s(id?: string): Entity | undefined { return id ? this.data?.states[id] : undefined; }

  private applyAppearance() {
    const card = this.nodes.card;
    if (!card) return;
    const dark = this.getAttribute('appearance') === 'dark';
    card.classList.toggle('dark', dark);
    card.classList.toggle('light', !dark);
  }

  private build() {
    if (this.nodes.card) return;
    const style = el('style');
    style.textContent = css + glass;
    const card = el('article', 'airpurifier light');
    this.nodes.card = card;

    const head = el('header');
    const titles = el('div', 'titles');
    this.nodes.name = el('h2');
    const status = el('button', 'status');
    (status as HTMLButtonElement).type = 'button';
    status.addEventListener('click', () => moreInfo(this, this.config.entity));
    this.nodes.statusText = el('span');
    status.append(el('span', 'dot'), this.nodes.statusText);
    titles.append(this.nodes.name, status);
    const toggle = el('button', 'toggle') as HTMLButtonElement;
    toggle.type = 'button';
    toggle.setAttribute('role', 'switch');
    toggle.append(el('span', 'knob'));
    toggle.addEventListener('click', () => void this.toggle());
    this.nodes.toggle = toggle;
    head.append(titles, toggle);

    const readings = el('section', 'readings');
    const defs = [
      ['gas', 'Gas sensor', 'mdi:eye-outline', ''],
      ['filter', 'Filter life', 'mdi:air-filter', '%'],
      ['brightness', 'Brightness', 'mdi:brightness-5', ''],
    ] as const;
    for (const [key, label, glyph, unit] of defs) {
      const b = el('button', 'reading') as HTMLButtonElement;
      b.type = 'button';
      b.addEventListener('click', () => moreInfo(this, this.config[key]!));
      const l = el('span', 'reading-label');
      l.append(icon(glyph), el('span', '', label));
      this.nodes[`${key}Value`] = el('span', 'reading-value');
      this.nodes[`${key}Unit`] = el('span', 'reading-unit', unit);
      const v = el('span', 'reading-line');
      v.append(this.nodes[`${key}Value`], this.nodes[`${key}Unit`]);
      b.append(l, v);
      if (key === 'filter') {
        const bar = el('span', 'bar');
        this.nodes.filterBar = el('span');
        bar.append(this.nodes.filterBar);
        b.append(bar);
      }
      this.nodes[key] = b;
      readings.append(b);
    }

    this.nodes.readings = readings;
    this.nodes.modes = el('div', 'modes');
    this.nodes.modes.setAttribute('role', 'radiogroup');
    this.nodes.modes.setAttribute('aria-label', 'Mode');
    card.append(head, this.nodes.modes, readings);
    this.root.replaceChildren(style, card);
    this.applyAppearance();
  }

  private async toggle() {
    const e = this.s(this.config.entity);
    if (this.busy || !e || !this.data) return;
    this.busy = true;
    this.update();
    try {
      const domain = this.config.entity.split('.')[0];
      await this.data.callService(domain === 'fan' || domain === 'switch' ? domain : 'homeassistant', e.state === 'on' ? 'turn_off' : 'turn_on', { entity_id: this.config.entity });
    } catch { /* the state shows the outcome */ }
    finally { this.busy = false; this.update(); }
  }

  /** The mode options and current mode: a select entity if configured, else the fan's preset modes. */
  private modeInfo() {
    const sel = this.s(this.config.mode);
    if (sel) return { options: (sel.attributes.options as string[]) || [], current: sel.state, select: true };
    const fan = this.s(this.config.entity);
    return { options: (fan?.attributes.preset_modes as string[]) || [], current: (fan?.attributes.preset_mode as string) || '', select: false };
  }

  private async setMode(option: string) {
    if (this.busy || !this.data) return;
    this.busy = true;
    this.update();
    try {
      if (this.config.mode && this.s(this.config.mode)) await this.data.callService('select', 'select_option', { entity_id: this.config.mode, option });
      else await this.data.callService('fan', 'set_preset_mode', { entity_id: this.config.entity, preset_mode: option });
    } catch { /* the state shows the outcome */ }
    finally { this.busy = false; this.update(); }
  }

  private update() {
    if (!this.nodes.card || !this.data) return;
    const n = this.nodes;
    const c = this.config;
    const sw = this.s(c.entity);
    n.name.textContent = c.name || 'Air purifier';
    const on = sw?.state === 'on';
    const unavailable = !sw || sw.state === 'unavailable';
    n.card.classList.toggle('off', !on);
    n.toggle.classList.toggle('on', on);
    n.toggle.setAttribute('aria-checked', String(on));
    n.toggle.setAttribute('aria-label', n.name.textContent);
    (n.toggle as HTMLButtonElement).disabled = this.busy || unavailable;

    const mode = this.modeInfo();
    n.modes.hidden = !mode.options.length;
    const sig = mode.options.join('|');
    if (n.modes.dataset.sig !== sig) {
      n.modes.dataset.sig = sig;
      n.modes.replaceChildren(...mode.options.map((o) => {
        const b = el('button', 'mode', o.replace(/_/g, ' ').replace(/^./, (ch) => ch.toUpperCase())) as HTMLButtonElement;
        b.type = 'button';
        b.dataset.option = o;
        b.setAttribute('role', 'radio');
        b.addEventListener('click', () => void this.setMode(o));
        return b;
      }));
    }
    for (const b of n.modes.children as Iterable<HTMLButtonElement>) {
      const active = b.dataset.option === mode.current;
      b.classList.toggle('on', active);
      b.setAttribute('aria-checked', String(active));
      b.disabled = this.busy || unavailable;
    }

    const level = this.s(c.gas_level);
    const levelText = level && !['unknown', 'unavailable'].includes(level.state) ? level.state : '';
    const q = quality(levelText);
    n.card.dataset.quality = q;
    n.statusText.textContent = unavailable ? 'Unavailable' : [on ? 'On' : 'Off', levelText && `Air ${levelText.toLowerCase()}`].filter(Boolean).join(' · ');

    const num = (id?: string) => {
      const e = this.s(id);
      const v = Number(e?.state);
      return { e, v, ok: !!e && e.state !== '' && Number.isFinite(v) };
    };
    const set = (key: 'gas' | 'filter' | 'brightness') => {
      const { e, v, ok } = num(c[key]);
      n[key].hidden = !e;
      n[`${key}Value`].textContent = ok ? String(Math.round(v * 10) / 10) : '–';
      const unit = e?.attributes.unit_of_measurement as string | undefined;
      if (key !== 'filter') n[`${key}Unit`].textContent = ok && unit ? unit : '';
      return { ok, v };
    };
    set('gas');
    if (!n.gas.hidden && levelText) n.gasUnit.textContent = levelText;
    n.gas.classList.toggle('warn', q === 'poor');
    const filter = set('filter');
    n.filterBar.style.setProperty('--v', `${filter.ok ? Math.max(0, Math.min(100, filter.v)) : 0}%`);
    n.filter.classList.toggle('warn', filter.ok && filter.v <= 10);
    set('brightness');
    n.readings.hidden = [n.gas, n.filter, n.brightness].every((b) => b.hidden);
  }
}
