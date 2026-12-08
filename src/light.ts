/**
 * One light source for the whole dashboard.
 *
 * Every registered glass panel gets, as inherited CSS custom properties:
 *   --px / --py   where the light falls on the panel, in panel pixels (specular highlight)
 *   --ang         the angle from the panel's centre to the light (brightest part of the rim)
 *   --sx / --sy   unit vector pointing away from the light (which way the shadow falls)
 *
 * Only the light moves; panels and photos stay put (moving content is tiring to look at).
 * The light rests where the sun would be for the time of day, follows the
 * cursor on a Mac, and jumps to a fingertip on touch before drifting home.
 * Nothing animates while nothing changes, so an always-on iPad stays idle.
 */
export class Lighting {
  private panels: HTMLElement[] = [];
  private rects = new Map<HTMLElement, DOMRect>();
  private light = { x: 0, y: 0 };
  private target = { x: 0, y: 0 };
  private raf = 0;
  private dirty = true;
  private pointerInside = false;
  private release?: ReturnType<typeof setTimeout>;
  private readonly canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Low-power mode: the light is placed once and re-placed only when the layout changes. */
  private fixed = false;

  constructor(private host: HTMLElement) {
    const rest = this.restPoint();
    this.light = { ...rest };
    this.target = { ...rest };
    host.addEventListener('pointermove', this.onMove, { passive: true });
    host.addEventListener('pointerleave', this.onLeave, { passive: true });
    host.addEventListener('pointerdown', this.onDown, { passive: true });
    document.addEventListener('scroll', this.invalidate, { passive: true, capture: true });
    window.addEventListener('resize', this.onResize, { passive: true });
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.host.removeEventListener('pointermove', this.onMove);
    this.host.removeEventListener('pointerleave', this.onLeave);
    this.host.removeEventListener('pointerdown', this.onDown);
    document.removeEventListener('scroll', this.invalidate, { capture: true });
    window.removeEventListener('resize', this.onResize);
  }

  /** Mobile mode: no pointer, touch or scroll tracking, no easing; the light just sits at the sun's position. */
  setFixed(fixed: boolean) {
    if (this.fixed === fixed) return;
    this.fixed = fixed;
    this.target = this.restPoint();
    this.dirty = true;
    this.kick(true);
  }

  /** Replace the set of lit panels (after each rebuild). */
  setPanels(panels: HTMLElement[]) {
    this.panels = panels;
    this.invalidate();
  }

  /** Re-aim the resting light (called once a minute as the "sun" moves). */
  rest() {
    if (this.release) return;
    if (this.canHover && this.pointerInside) return;
    this.target = this.restPoint();
    this.kick();
  }

  /** Sun position: low on the left in the morning, overhead at noon, right in the evening. */
  private restPoint() {
    const now = new Date();
    const t = Math.max(0, Math.min(1, (now.getHours() + now.getMinutes() / 60 - 7) / 13));
    return { x: innerWidth * (0.08 + 0.84 * t), y: -innerHeight * (0.12 + 0.3 * Math.sin(Math.PI * t)) };
  }

  private invalidate = () => {
    if (this.fixed && !this.resized) return;
    this.resized = false;
    this.dirty = true;
    this.kick(true);
  };
  private resized = false;
  private onResize = () => { this.resized = true; this.invalidate(); };

  private onMove = (e: PointerEvent) => {
    if (this.fixed) return;
    if (e.pointerType === 'mouse' && this.canHover) {
      this.pointerInside = true;
      this.target = { x: e.clientX, y: e.clientY - 120 };
      this.kick();
    }
  };

  private onLeave = () => {
    this.pointerInside = false;
    this.target = this.restPoint();
    this.kick();
  };

  private onDown = (e: PointerEvent) => {
    if (this.fixed || e.pointerType === 'mouse') return;
    // A touch is a little lamp: the glass lights up where the finger lands, then the sun returns.
    this.target = { x: e.clientX, y: e.clientY - 60 };
    if (this.release) clearTimeout(this.release);
    this.release = setTimeout(() => { this.release = undefined; this.target = this.restPoint(); this.kick(); }, 1400);
    this.kick();
  };

  private rect(panel: HTMLElement) {
    let r = this.rects.get(panel);
    if (!r || this.dirty) {
      if (this.dirty) { this.rects.clear(); this.dirty = false; }
      r = panel.getBoundingClientRect();
      this.rects.set(panel, r);
    }
    return r;
  }

  private kick(once = false) {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => this.frame(once));
  }

  private frame(once: boolean) {
    this.raf = 0;
    const ease = this.still || this.fixed ? 1 : 0.16;
    this.light.x += (this.target.x - this.light.x) * ease;
    this.light.y += (this.target.y - this.light.y) * ease;
    for (const panel of this.panels) {
      if (!panel.isConnected) continue;
      const r = this.rect(panel);
      if (!this.fixed && (r.bottom < -200 || r.top > innerHeight + 200)) continue;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = cx - this.light.x;
      const dy = cy - this.light.y;
      const len = Math.hypot(dx, dy) || 1;
      const s = panel.style;
      s.setProperty('--px', `${(this.light.x - r.left).toFixed(1)}px`);
      s.setProperty('--py', `${(this.light.y - r.top).toFixed(1)}px`);
      s.setProperty('--ang', `${((Math.atan2(-dy, -dx) * 180) / Math.PI + 90).toFixed(1)}deg`);
      s.setProperty('--sx', (dx / len).toFixed(3));
      s.setProperty('--sy', (dy / len).toFixed(3));
    }
    const moving = Math.abs(this.target.x - this.light.x) + Math.abs(this.target.y - this.light.y) > 0.6;
    if (moving && !once) this.kick();
  }
}
