import { el, icon, moreInfo, type Hass } from './types';
import css from './camera.css' with { type: 'text' };
import glass from './glass.css' with { type: 'text' };

/**
 * Cameras: a glass card of snapshot tiles (any HA camera entity: Qubo via RTSP / go2rtc / generic camera).
 * Snapshots refresh every `refresh` seconds while the page is visible; tap a tile for HA's live view.
 * An optional motion binary_sensor per camera lights a badge on its tile.
 */
export interface CameraItem { entity: string; name?: string; room?: string; motion?: string; }
export interface CameraConfig { type?: string; cameras: CameraItem[]; title?: string; refresh?: number; /** Set false to always fetch full-size snapshots in mobile mode. */ scale?: boolean; }

interface Tile { item: CameraItem; root: HTMLButtonElement; img: HTMLImageElement; empty: HTMLElement; badge: HTMLElement; meta: HTMLElement; }

export class FlatwhiteCameraCard extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' });
  private config: CameraConfig = { cameras: [] };
  private data?: Hass;
  private nodes: Record<string, HTMLElement> = {};
  private tiles: Tile[] = [];
  private timer?: ReturnType<typeof setInterval>;
  private watcher?: IntersectionObserver;
  private onScreen = true;
  private tick = 0;

  static get observedAttributes() { return ['appearance']; }
  attributeChangedCallback() { this.applyAppearance(); }

  setConfig(config: CameraConfig) {
    if (!config.cameras?.length) throw new Error('Add at least one camera under cameras:.');
    this.config = { ...config };
    this.nodes = {};
    this.build();
    this.update();
  }
  set hass(value: Hass) { this.data = value; this.update(); }
  get hass() { return this.data as Hass; }
  connectedCallback() {
    this.build();
    this.update();
    // Snapshots are only fetched while the card is actually on screen; the interval itself is unchanged.
    if (!this.watcher && typeof IntersectionObserver !== 'undefined' && this.nodes.card) {
      this.watcher = new IntersectionObserver((entries) => {
        const seen = entries[entries.length - 1].isIntersecting;
        if (seen === this.onScreen) return;
        this.onScreen = seen;
        if (seen) { this.tick++; this.update(); }
      }, { rootMargin: '100px' });
      this.watcher.observe(this);
    }
    if (!this.timer) this.timer = setInterval(() => { if (document.visibilityState === 'visible' && this.onScreen) { this.tick++; this.update(); } }, Math.max(3, this.config.refresh ?? 10) * 1000);
  }
  disconnectedCallback() {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    this.watcher?.disconnect();
    this.watcher = undefined;
    this.onScreen = true;
  }
  getCardSize() { return 5; }

  private applyAppearance() {
    const card = this.nodes.card;
    if (!card) return;
    const dark = this.getAttribute('appearance') === 'dark';
    card.classList.toggle('dark', dark);
    card.classList.toggle('light', !dark);
  }

  /** Pixel width worth fetching for a tile: its on-screen size, rounded up to 160 so the URL stays stable. */
  private snapshotWidth(tile: HTMLElement) {
    const w = tile.clientWidth * Math.min(window.devicePixelRatio || 1, 2);
    return w ? Math.min(800, Math.max(320, Math.ceil(w / 160) * 160)) : 0;
  }

  private build() {
    if (this.nodes.card || !this.config.cameras?.length) return;
    const style = el('style');
    style.textContent = css + glass;
    const card = el('article', 'cams light');
    this.nodes.card = card;
    const head = el('header');
    head.append(el('h2', '', this.config.title || 'Cameras'));
    this.nodes.summary = el('span', 'summary');
    head.append(this.nodes.summary);
    const grid = el('div', 'grid');
    grid.style.setProperty('--count', String(this.config.cameras.length));
    this.tiles = this.config.cameras.map((item) => {
      const root = el('button', 'tile');
      root.type = 'button';
      root.setAttribute('aria-label', `Open ${item.name || item.entity} live view`);
      root.addEventListener('click', () => moreInfo(this, item.entity));
      const img = el('img');
      img.alt = '';
      img.decoding = 'async';
      img.hidden = true;
      img.addEventListener('load', () => { img.hidden = false; empty.hidden = true; });
      img.addEventListener('error', () => { img.hidden = true; empty.hidden = false; });
      const empty = el('span', 'empty');
      empty.append(icon('mdi:cctv'));
      const label = el('span', 'label');
      const meta = el('span', 'meta');
      label.append(el('span', 'name', item.name || item.entity.replace(/^camera\./, '').replace(/_/g, ' ')), meta);
      const badge = el('span', 'motion');
      badge.append(icon('mdi:motion-sensor'), el('span', '', 'Motion'));
      badge.hidden = true;
      root.append(img, empty, badge, label);
      grid.append(root);
      return { item, root, img, empty, badge, meta };
    });
    card.append(head, grid);
    this.root.replaceChildren(style, card);
    this.applyAppearance();
  }

  private update() {
    if (!this.nodes.card || !this.data) return;
    let live = 0;
    let motion = 0;
    for (const t of this.tiles) {
      const e = this.data.states[t.item.entity];
      const online = !!e && e.state !== 'unavailable' && e.state !== 'unknown';
      if (online) live++;
      const pic = online ? e!.attributes.entity_picture as string | undefined : undefined;
      if (pic) {
        // A fresh query string per tick so the browser fetches a new snapshot.
        // In mobile mode ask Home Assistant for a tile-sized frame (it ignores this if the camera can't scale),
        // so each decoded snapshot is a fraction of the camera's full resolution.
        const scaled = this.hasAttribute('compact') && this.config.scale !== false && pic.startsWith('/api/camera_proxy') && !/[?&]width=/.test(pic) ? this.snapshotWidth(t.root) : 0;
        const base = scaled ? `${pic}${pic.includes('?') ? '&' : '?'}width=${scaled}` : pic;
        const src = `${base}${base.includes('?') ? '&' : '?'}_t=${this.tick}`;
        if (t.img.dataset.src !== src) { t.img.dataset.src = src; t.img.src = src; }
      } else { t.img.hidden = true; t.empty.hidden = false; delete t.img.dataset.src; }
      const moving = !!t.item.motion && this.data.states[t.item.motion]?.state === 'on';
      if (moving) motion++;
      t.badge.hidden = !moving;
      t.root.classList.toggle('moving', moving);
      t.root.classList.toggle('offline', !online);
      t.meta.textContent = !online ? 'Offline' : e!.state === 'recording' ? 'Recording' : 'Live';
    }
    this.nodes.summary.textContent = motion ? `Motion on ${motion}` : `${live} of ${this.tiles.length} online`;
    this.nodes.summary.classList.toggle('alert', motion > 0);
  }
}