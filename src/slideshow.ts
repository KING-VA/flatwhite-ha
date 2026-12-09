import { el, icon, type Hass } from './types';
import css from './slideshow.css' with { type: 'text' };
import glass from './glass.css' with { type: 'text' };

/**
 * Photo slideshow from Home Assistant's Immich integration (its media source).
 * `album` is the album's name as shown in Immich, or a full media-source id
 * (`media-source://immich/<entry>|albums|<album id>`). Pictures cross-fade every `interval` seconds;
 * tap to open the album in Home Assistant's media browser. Nothing runs while the card is off screen or the tab is hidden.
 */
export interface SlideshowConfig { type?: string; album: string; interval?: number; title?: string; shuffle?: boolean; max?: number; }

interface MediaNode { title?: string; media_content_id: string; media_content_type?: string; media_class?: string; can_play?: boolean; can_expand?: boolean; }

export class FlatwhiteSlideshowCard extends HTMLElement {
  private root = this.attachShadow({ mode: 'open' });
  private config: SlideshowConfig = { album: '' };
  private data?: Hass;
  private nodes: Record<string, HTMLElement> = {};
  private imgs: HTMLImageElement[] = [];
  private front = 0;
  private items: string[] = [];
  private cursor = 0;
  private loading = false;
  private loadedAt = 0;
  private failed = '';
  private timer?: ReturnType<typeof setInterval>;
  private watcher?: IntersectionObserver;
  private onScreen = true;
  private busy = false;
  private albumId = '';

  static get observedAttributes() { return ['appearance']; }
  attributeChangedCallback() { this.applyAppearance(); }

  setConfig(config: SlideshowConfig) {
    if (!config.album) throw new Error('Set slideshow.album to an Immich album name or media-source id.');
    this.config = { ...config };
    this.nodes = {};
    this.items = [];
    this.loadedAt = 0;
    this.build();
  }
  set hass(value: Hass) { const first = !this.data; this.data = value; if (first) void this.start(); }
  get hass() { return this.data as Hass; }
  connectedCallback() {
    this.build();
    if (!this.watcher && typeof IntersectionObserver !== 'undefined') {
      this.watcher = new IntersectionObserver((entries) => { this.onScreen = entries[entries.length - 1].isIntersecting; }, { rootMargin: '100px' });
      this.watcher.observe(this);
    }
    if (!this.timer) this.timer = setInterval(() => { if (document.visibilityState === 'visible' && this.onScreen) void this.next(); }, Math.max(4, this.config.interval ?? 20) * 1000);
    if (this.data) void this.start();
  }
  disconnectedCallback() {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    this.watcher?.disconnect();
    this.watcher = undefined;
    this.onScreen = true;
  }
  getCardSize() { return 4; }

  private applyAppearance() {
    const card = this.nodes.card;
    if (!card) return;
    const dark = this.getAttribute('appearance') === 'dark';
    card.classList.toggle('dark', dark);
    card.classList.toggle('light', !dark);
  }

  private build() {
    if (this.nodes.card || !this.config.album) return;
    const style = el('style');
    style.textContent = css + glass;
    const card = el('article', 'show light');
    const stage = el('button', 'stage');
    stage.type = 'button';
    stage.setAttribute('aria-label', 'Open photos in media browser');
    stage.addEventListener('click', () => this.open());
    this.imgs = [el('img'), el('img')];
    for (const i of this.imgs) { i.alt = ''; i.decoding = 'async'; stage.append(i); }
    const note = el('div', 'note');
    note.append(icon('mdi:image-multiple'), el('span', '', 'Loading photos…'));
    const title = el('span', 'title', this.config.title || '');
    title.hidden = !this.config.title;
    card.append(stage, title, note);
    this.nodes = { card, note, noteText: note.lastElementChild as HTMLElement };
    this.root.replaceChildren(style, card);
    this.applyAppearance();
  }

  private ws<T>(message: Record<string, unknown>): Promise<T> {
    if (!this.data?.callWS) return Promise.reject(new Error('Home Assistant connection unavailable'));
    return this.data.callWS(message) as Promise<T>;
  }
  private async browse(id: string) {
    return this.ws<{ title?: string; children?: MediaNode[] }>({ type: 'media_source/browse_media', media_content_id: id });
  }

  /** Album name or id → the list of photo ids inside it. */
  private async load() {
    let id = this.config.album.trim();
    if (!id.startsWith('media-source://')) {
      const want = id.toLowerCase();
      const root = await this.browse('media-source://immich');
      let found: MediaNode | undefined;
      for (const lib of root.children || []) {
        // Each library lists Albums, People, Tags…; the Albums folder holds one entry per album.
        const folders = (await this.browse(lib.media_content_id)).children || [];
        const albums = folders.find((f) => /album/i.test(f.title || '') || /\|albums$/.test(f.media_content_id));
        if (!albums) continue;
        found = ((await this.browse(albums.media_content_id)).children || []).find((a) => (a.title || '').trim().toLowerCase() === want);
        if (found) break;
      }
      if (!found) throw new Error(`Immich album “${this.config.album}” not found`);
      id = found.media_content_id;
    }
    this.albumId = id;
    const album = await this.browse(id);
    let photos = (album.children || []).filter((c) => !c.can_expand && (c.media_class === 'image' || c.media_content_type?.startsWith('image')));
    if (!photos.length) throw new Error('No photos in that album');
    photos = photos.slice(0, Math.max(1, this.config.max ?? 500));
    const ids = photos.map((p) => p.media_content_id);
    if (this.config.shuffle !== false) for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    return ids;
  }

  /** Open Home Assistant's media browser on the Immich album (or the Immich root until it is known). */
  private open() {
    const id = this.albumId || (this.config.album.startsWith('media-source://') ? this.config.album : 'media-source://immich');
    history.pushState(null, '', `/media-browser/browser/${encodeURIComponent(`app,${id}`)}`);
    window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
  }

  private async start() {
    if (this.loading || !this.nodes.card) return;
    // Reload the album list hourly so new photos appear.
    if (this.items.length && Date.now() - this.loadedAt < 3600_000) return;
    this.loading = true;
    try {
      this.items = await this.load();
      this.loadedAt = Date.now();
      this.cursor = 0;
      this.failed = '';
      if (!this.imgs[this.front].classList.contains('on')) await this.next();
    } catch (e) {
      this.failed = e instanceof Error ? e.message : 'Could not load photos';
      this.nodes.noteText.textContent = this.failed;
      this.nodes.note.hidden = false;
    } finally { this.loading = false; }
  }

  private async resolve(id: string) {
    const res = await this.ws<{ url: string }>({ type: 'media_source/resolve_media', media_content_id: id, expires: 3600 });
    let url = res.url;
    if (url.startsWith('/') && !/[?&]authSig=/.test(url)) {
      try { url = (await this.ws<{ path: string }>({ type: 'auth/sign_path', path: url, expires: 3600 })).path; } catch { /* some views need no signature */ }
    }
    return url;
  }

  private async next() {
    if (this.busy || !this.items.length) { void this.start(); return; }
    this.busy = true;
    try {
      const id = this.items[this.cursor % this.items.length];
      this.cursor++;
      const url = await this.resolve(id);
      const back = this.imgs[1 - this.front];
      await new Promise<void>((ok, bad) => { back.onload = () => ok(); back.onerror = () => bad(new Error('image')); back.src = url; });
      back.classList.add('on');
      this.imgs[this.front].classList.remove('on');
      this.front = 1 - this.front;
      this.nodes.note.hidden = true;
      if (this.cursor >= this.items.length) { this.cursor = 0; void this.start(); }
    } catch { /* skip a photo that won't load; the next tick tries the following one */ }
    finally { this.busy = false; }
  }
}
