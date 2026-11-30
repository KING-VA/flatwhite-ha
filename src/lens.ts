/**
 * Liquid Glass lensing: the backdrop behind a glass shape is bent at its rim, the way a thick
 * piece of glass compresses what's behind it near the edge, instead of only being blurred.
 *
 * Built from an SVG filter used as `backdrop-filter: url(#…)`: blur → displace with a map drawn
 * for the element's exact size and corner radius → saturate. Only Chromium (Chrome, Edge, the
 * Android companion app) can use an SVG filter as a backdrop filter; elsewhere, and with
 * "Reduce transparency" on, nothing changes and the regular frosted glass stays.
 */
const SVG = 'http://www.w3.org/2000/svg';
let seq = 0;

export function canLens() {
  const brands = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }).userAgentData?.brands;
  // userAgentData only exists on HTTPS pages; Home Assistant on a LAN address is plain http, so fall back to the UA
  // string. ("CriOS" — Chrome on iPhone — is WebKit and correctly doesn't match "Chrome/".)
  const chromium = brands ? brands.some((b) => /Chromium/.test(b.brand)) : /\bChrome\/\d/.test(navigator.userAgent);
  return chromium && !matchMedia('(prefers-reduced-transparency: reduce)').matches;
}

export interface LensOptions {
  /** Width of the bending rim, px. */
  bezel?: number;
  /** Strongest displacement at the very edge, px. */
  scale?: number;
  /** Frost under the bend, px. */
  blur?: number;
  saturate?: number;
}

/** Displacement map: R/G = x/y offset (128 = none), pointing inward, strongest at the rim. */
function drawMap(w: number, h: number, r: number, bezel: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const hx = w / 2, hy = h / 2, rr = Math.min(r, hx, hy);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Signed distance to the rounded rectangle, and its outward normal.
      const px = x + .5 - hx, py = y + .5 - hy;
      const qx = Math.abs(px) - (hx - rr), qy = Math.abs(py) - (hy - rr);
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0), out = Math.hypot(ox, oy);
      const inside = rr - out - Math.min(Math.max(qx, qy), 0);
      let nx: number, ny: number;
      if (out > 0) { nx = ox / out; ny = oy / out; } else if (qx > qy) { nx = 1; ny = 0; } else { nx = 0; ny = 1; }
      nx *= Math.sign(px) || 1; ny *= Math.sign(py) || 1;
      const t = Math.max(0, 1 - inside / bezel);
      const k = t * t * (3 - 2 * t); // smoothstep: flat in the middle, bending only at the rim
      const i = (y * w + x) * 4;
      img.data[i] = 128 - nx * k * 127;      // inward
      img.data[i + 1] = 128 - ny * k * 127;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

/** Lens `el` (inside `root`). Returns a cleanup function. */
export function lens(el: HTMLElement, root: ShadowRoot, opts: LensOptions = {}) {
  if (!canLens() || /[?&]nolens/.test(location.search)) return () => {};
  const { bezel = 16, scale = 34, blur = 10, saturate = 1.7 } = opts;
  const id = `fw-lens-${++seq}`;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  const filter = document.createElementNS(SVG, 'filter');
  filter.id = id;
  filter.setAttribute('filterUnits', 'userSpaceOnUse');
  filter.setAttribute('primitiveUnits', 'userSpaceOnUse');
  filter.setAttribute('color-interpolation-filters', 'sRGB');
  filter.setAttribute('x', '0'); filter.setAttribute('y', '0');
  const fBlur = document.createElementNS(SVG, 'feGaussianBlur');
  fBlur.setAttribute('in', 'SourceGraphic'); fBlur.setAttribute('stdDeviation', String(blur)); fBlur.setAttribute('result', 'frost');
  const fMap = document.createElementNS(SVG, 'feImage');
  fMap.setAttribute('x', '0'); fMap.setAttribute('y', '0'); fMap.setAttribute('preserveAspectRatio', 'none'); fMap.setAttribute('result', 'map');
  const fDisp = document.createElementNS(SVG, 'feDisplacementMap');
  fDisp.setAttribute('in', 'frost'); fDisp.setAttribute('in2', 'map'); fDisp.setAttribute('scale', String(scale));
  fDisp.setAttribute('xChannelSelector', 'R'); fDisp.setAttribute('yChannelSelector', 'G'); fDisp.setAttribute('result', 'bent');
  const fSat = document.createElementNS(SVG, 'feColorMatrix');
  fSat.setAttribute('in', 'bent'); fSat.setAttribute('type', 'saturate'); fSat.setAttribute('values', String(saturate));
  filter.append(fBlur, fMap, fDisp, fSat);
  svg.append(filter);
  root.append(svg);

  let size = '';
  const redraw = () => {
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
    if (!w || !h || `${w}x${h}` === size) return;
    size = `${w}x${h}`;
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    for (const n of [filter, fMap]) { n.setAttribute('width', String(w)); n.setAttribute('height', String(h)); }
    fMap.setAttribute('href', drawMap(w, h, radius, bezel));
    el.style.setProperty('backdrop-filter', `url(#${id})`);
    el.style.setProperty('-webkit-backdrop-filter', `url(#${id})`);
    el.classList.add('lensed');
  };
  const ro = new ResizeObserver(() => requestAnimationFrame(redraw));
  ro.observe(el);
  redraw();
  return () => { ro.disconnect(); svg.remove(); el.classList.remove('lensed'); el.style.removeProperty('backdrop-filter'); el.style.removeProperty('-webkit-backdrop-filter'); };
}
