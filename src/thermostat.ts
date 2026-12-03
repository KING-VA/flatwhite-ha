import { el, icon, moreInfo, button, type Hass, type Entity } from './types';
import css from './thermostat.css' with { type: 'text' };
import glass from './glass.css' with { type: 'text' };

/**
 * Thermostats: a quick-glance strip of glass capsules, one per climate entity.
 * Each shows the current temperature and humidity, what the system is doing, and a − / + stepper
 * for the setpoint. In mobile mode (`compact`) it shrinks to just temperature and humidity.
 */
export interface ThermostatItem { entity: string; name?: string; humidity?: string; }
export interface ThermostatConfig { type?: string; thermostats: (ThermostatItem | string)[]; }

interface Unit {
  item: ThermostatItem; root: HTMLElement; main: HTMLButtonElement; glyph: HTMLElement; name: HTMLElement; temp: HTMLElement; hum: HTMLElement;
  humText: HTMLElement; status: HTMLElement; target: HTMLElement; minus: HTMLButtonElement; plus: HTMLButtonElement; stepper: HTMLElement;
  pending?: number; timer?: ReturnType<typeof setTimeout>;
}

const ACTION: Record<string, [string, string, string]> = {
  // hvac_action: [label, icon, tone]
  heating: ['Heating', 'mdi:fire', '#ff7a2f'],
  cooling: ['Cooling', 'mdi:snowflake', '#2f9bff'],
  drying: ['Drying', 'mdi:water-percent', '#2f9bff'],
  fan: ['Fan', 'mdi:fan', '#7fd1c7'],
  idle: ['Idle', 'mdi:thermostat', '#8e8e93'],
  off: ['Off', 'mdi:power', '#8e8e93'],
};
const MODE: Record<string, string> = { heat: 'Heat', cool: 'Cool', heat_cool: 'Auto', auto: 'Auto', dry: 'Dry', fan_only: 'Fan', off: 'Off' };

const num = (v: unknown) => { const n = typeof v === 'string' && v.trim() === '' ? NaN : Number(v); return Number.isFinite(n) ? n : undefined; };

export class FlatwhiteThermostatCard extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' });
  private config: ThermostatConfig = { thermostats: [] };
  private data?: Hass;
  private nodes: Record<string, HTMLElement> = {};
  private units: Unit[] = [];

  static get observedAttributes() { return ['appearance']; }
  attributeChangedCallback() { this.applyAppearance(); }

  setConfig(config: ThermostatConfig) {
    const list = (config.thermostats || []).map((t) => typeof t === 'string' ? { entity: t } : t).filter((t) => t.entity?.startsWith('climate.'));
    if (!list.length) throw new Error('Add at least one climate entity under thermostats:.');
    this.config = { ...config, thermostats: list };
    this.nodes = {};
    this.build();
    this.update();
  }
  set hass(value: Hass) { this.data = value; this.update(); }
  get hass() { return this.data as Hass; }
  connectedCallback() { this.build(); this.update(); }
  getCardSize() { return 1; }

  private applyAppearance() {
    const card = this.nodes.card;
    if (!card) return;
    const dark = this.getAttribute('appearance') === 'dark';
    card.classList.toggle('dark', dark);
    card.classList.toggle('light', !dark);
  }

  private build() {
    if (this.nodes.card || !this.config.thermostats.length) return;
    const style = el('style');
    style.textContent = css + glass;
    const card = el('section', 'thermo light');
    card.setAttribute('aria-label', 'Thermostats');
    this.nodes.card = card;
    this.units = (this.config.thermostats as ThermostatItem[]).map((item) => {
      const root = el('div', 'unit');
      const main = el('button', 'unit-main');
      main.type = 'button';
      main.addEventListener('click', () => moreInfo(this, item.entity));
      const glyph = el('span', 'glyph');
      const text = el('span', 'text');
      const name = el('span', 'name', item.name || item.entity.replace(/^climate\./, '').replace(/_/g, ' '));
      const row = el('span', 'row');
      const temp = el('span', 'temp');
      const hum = el('span', 'hum');
      const humText = el('span');
      hum.append(icon('mdi:water-percent'), humText);
      row.append(temp, hum);
      const status = el('span', 'status');
      text.append(row, status, name);
      main.append(glyph, text);
      const stepper = el('div', 'stepper');
      stepper.setAttribute('role', 'group');
      const target = el('span', 'target');
      const minus = button(`Lower ${name.textContent} temperature`, 'mdi:minus', () => this.nudge(unit, -1), 'step');
      const plus = button(`Raise ${name.textContent} temperature`, 'mdi:plus', () => this.nudge(unit, 1), 'step');
      stepper.append(minus, plus);
      root.append(main, stepper);
      card.append(root);
      const unit: Unit = { item, root, main, glyph, name, temp, hum, humText, status, target, minus, plus, stepper };
      return unit;
    });
    this.root.replaceChildren(style, card);
    this.applyAppearance();
  }

  private unitOf(e: Entity | undefined) {
    const raw = this.data?.config?.unit_system?.temperature || '°C';
    return String(e?.attributes.temperature_unit || raw).replace(/^(?!°)/, '°');
  }
  private step(e: Entity) {
    return num(e.attributes.target_temp_step) ?? (this.unitOf(e).includes('F') ? 1 : 0.5);
  }
  private fmt(n: number | undefined) { return n === undefined ? '–' : `${Math.round(n * 10) / 10}`; }

  private nudge(u: Unit, dir: number) {
    const e = this.data?.states[u.item.entity];
    if (!e || !this.data) return;
    const base = u.pending ?? num(e.attributes.temperature);
    if (base === undefined) return;
    const step = this.step(e);
    const lo = num(e.attributes.min_temp) ?? -Infinity;
    const hi = num(e.attributes.max_temp) ?? Infinity;
    const next = Math.min(hi, Math.max(lo, Math.round((base + dir * step) / step) * step));
    u.pending = Math.round(next * 100) / 100;
    this.update();
    // Batch rapid taps into one service call.
    if (u.timer) clearTimeout(u.timer);
    u.timer = setTimeout(() => {
      const value = u.pending;
      u.timer = undefined;
      if (value === undefined) return;
      Promise.resolve(this.data?.callService('climate', 'set_temperature', { entity_id: u.item.entity, temperature: value }))
        .catch(() => this.dispatchEvent(new CustomEvent('hass-notification', { detail: { message: 'Could not change the temperature.' }, bubbles: true, composed: true })))
        .finally(() => { u.pending = undefined; this.update(); });
    }, 700);
  }

  private update() {
    if (!this.nodes.card || !this.data) return;
    for (const u of this.units) {
      const e = this.data.states[u.item.entity];
      const ok = !!e && e.state !== 'unavailable' && e.state !== 'unknown';
      const unit = this.unitOf(e);
      const cur = num(e?.attributes.current_temperature);
      const sensor = u.item.humidity ? num(this.data.states[u.item.humidity]?.state) : undefined;
      const hum = sensor ?? num(e?.attributes.current_humidity);
      const action = ok ? (e!.attributes.hvac_action as string | undefined) || (e!.state === 'off' ? 'off' : 'idle') : 'off';
      const [label, glyph, tone] = ACTION[action] || ACTION.idle;
      const set = u.pending ?? num(e?.attributes.temperature);
      u.root.classList.toggle('offline', !ok);
      u.root.classList.toggle('active', ok && (action === 'heating' || action === 'cooling'));
      u.root.style.setProperty('--tone', tone);
      u.glyph.replaceChildren(icon(glyph));
      u.temp.textContent = ok ? `${this.fmt(cur)}${unit.startsWith('°') ? '°' : unit}` : '–';
      u.hum.hidden = hum === undefined;
      u.humText.textContent = hum === undefined ? '' : `${Math.round(hum)}%`;
      const nm = u.name.textContent || '';
      const what = !ok ? 'Unavailable' : e!.state === 'off' ? 'Off' : action === 'heating' || action === 'cooling' ? `${label} to ${this.fmt(set)}°` : `${MODE[e!.state] || label}${set !== undefined ? ` · set ${this.fmt(set)}°` : ''}`;
      u.status.textContent = nm ? `${nm} · ${what}` : what;
      u.main.setAttribute('aria-label', `${u.name.textContent}: ${u.temp.textContent}${hum !== undefined ? `, ${Math.round(hum)}% humidity` : ''}. Open details`);
      const adjustable = ok && e!.state !== 'off' && set !== undefined;
      u.stepper.hidden = !adjustable;
      const lo = num(e?.attributes.min_temp), hi = num(e?.attributes.max_temp);
      u.minus.disabled = set !== undefined && lo !== undefined && set <= lo;
      u.plus.disabled = set !== undefined && hi !== undefined && set >= hi;
    }
  }
}
