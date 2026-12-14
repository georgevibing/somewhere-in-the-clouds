import type { Settings } from '../../core/settings';
import type { Player } from '../player/player';
import { bearing, wrap } from '../player/player';

const gold = '#ecc37c',
  ivory = '#ffedc5',
  ink = '#211817',
  tau = Math.PI * 2;
const brass = ['#ffdf97', '#a06d38', '#573522', '#d29a55', '#6c4026', '#dfb373'];
const enamel = ['#392d29', '#181921', '#2d2726'];
type Paint = string | CanvasGradient | CanvasPattern;

/** All measurements in design pixels. Preserve the edge anchors at wider aspect ratios. */
export function instruments(
  canvas: HTMLCanvasElement,
  p: Player,
  settings: Settings,
  portraitArt: HTMLImageElement,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No 2D context');
  const c = ctx;
  // A single, tileable fleck and scratch glaze, reused on the painted metal.
  const tile = document.createElement('canvas');
  tile.width = tile.height = 192;
  const g = tile.getContext('2d');
  if (!g) throw new Error('No instrument texture context');
  let seed = 136;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 11000; i++) {
    const x = rand() * 192,
      y = rand() * 192;
    g.fillStyle = rand() < 0.62 ? '#170f0e26' : '#fff4bf13';
    g.fillRect(x, y, 0.5 + rand() ** 5 * 2.35, 0.44 + rand() * 0.98);
    if (i % 30 === 0) g.fillRect(x, y + 0.98, 3 * rand(), 0.55);
  }
  const wear = c.createPattern(tile, 'repeat') ?? 'transparent';
  const face = '#dfb774';

  let width = 0,
    height = 0,
    scale = 1;
  function resize() {
    const ratio = Math.min(2, devicePixelRatio);
    canvas.width = innerWidth * ratio;
    canvas.height = innerHeight * ratio;
    scale = Math.min(canvas.width / 1672, canvas.height / 941) * settings.hudScale;
    width = canvas.width / scale;
    height = canvas.height / scale;
  }
  resize();
  function grad(y: number, h: number, colors: string[] = brass) {
    const paint = c.createLinearGradient(0, y, 0, y + h);
    for (const [i, v] of colors.entries()) paint.addColorStop(i / (colors.length - 1), v);
    return paint;
  }
  function finish(fill: Paint, stroke: Paint = '', thick = 1) {
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.lineWidth = thick;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }
  function box(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: Paint,
    stroke: Paint = '',
    thick = 1,
  ) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    finish(fill, stroke, thick);
  }
  function oval(
    x: number,
    y: number,
    w: number,
    h: number,
    fill: Paint,
    stroke: Paint = '',
    thick = 1,
  ) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, tau);
    finish(fill, stroke, thick);
  }
  function path(d: string, fill: Paint, stroke: Paint = '', thick = 1) {
    const shape = new Path2D(d);
    c.fillStyle = fill;
    c.fill(shape);
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = thick;
      c.stroke(shape);
    }
  }
  function line(x: number, y: number, u: number, v: number, tint: Paint, thick = 2) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.strokeStyle = tint;
    c.lineWidth = thick;
    c.stroke();
  }
  function local(x: number, y: number, rotation: number, fn: () => void) {
    c.save();
    c.translate(x, y);
    c.rotate(rotation);
    fn();
    c.restore();
  }
  function shadow(on = true) {
    c.shadowColor = on ? '#080402db' : 'transparent';
    c.shadowOffsetY = on ? 3 * scale : 0;
    c.shadowBlur = on ? 4.3 * scale : 0;
  }
  function label(
    text: string,
    x: number,
    y: number,
    size: number,
    align: CanvasTextAlign = 'center',
    color = ivory,
  ) {
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.font = `bold ${size}px Georgia, serif`;
    c.lineWidth = 2.85;
    c.strokeStyle = '#1f130eb0';
    c.strokeText(text, x, y);
    c.fillStyle = color;
    c.fillText(text, x, y);
  }
  function bolt(x: number, y: number, r = 3.1) {
    oval(x, y + 1, r + 0.6, r + 0.6, '#201711');
    oval(x, y, r, r, grad(y - r, 2 * r, ['#ffebc3', '#a07443', '#55311e']));
    line(x - r * 0.5, y + r * 0.5, x + r * 0.5, y - r * 0.5, '#4e3124', 1.25);
  }
  function plaque(x: number, y: number, w: number, h: number, r = 12) {
    shadow();
    box(x, y, w, h, r, grad(y, h), ink, 2.4);
    shadow(false);
    box(x + 3, y + 3, w - 6, h - 6, r - 2, '#674325', '#edc887', 1);
    box(x + 6, y + 6, w - 12, h - 12, r - 4, grad(y, h, enamel), '#281915', 2);
    box(x + 0.5, y + 0.5, w - 1, h - 1, r, wear);
    line(x + r, y + 1.5, x + w - r, y + 1.5, '#ffecb286', 1.25);
    if (h > 40) {
      for (const u of [x + 6, x + w - 6]) for (const v of [y + 6, y + h - 6]) bolt(u, v, 1.95);
    }
  }
  function rim(r: number) {
    shadow();
    oval(0, 0, r, r, grad(-r, 2 * r), ink, 3);
    shadow(false);
    oval(0, 0, r - 3, r - 3, '#57412d', '#f1c885', 1.6);
    oval(0, 0, r - 6, r - 6, grad(-r, 2 * r), ink, 2);
    oval(0, 0, r - 11, r - 11, grad(-r, 2 * r, enamel), '#130e0b', 2);
    oval(0, 0, r, r, wear);
    for (let i = 0; i < 8; i++) {
      c.beginPath();
      c.arc(0, 0, r - 6.25, ((i + 0.17) * tau) / 8, ((i + 0.74) * tau) / 8);
      c.strokeStyle = grad(-r, r * 2, ['#ffedbc', '#b17d49', '#432d20', '#cca068']);
      c.lineWidth = 2.7;
      c.stroke();
    }
    for (let i = 0; i < 8; i++)
      local(0, 0, (i * tau) / 8, () => {
        if (i % 2 === 0) box(-9, -r - 4, 18, 14, 2, grad(-r - 4, 18), ink, 1);
        bolt(0, -r + 4, 3.8);
      });
  }
  function cog(x: number, y: number, r: number) {
    local(x, y, 0, () => {
      for (let i = 0; i < 10; i++)
        local(0, 0, (i * tau) / 10, () =>
          box(-r * 0.145, -r, r * 0.29, r * 0.3, 1, grad(-r, r * 0.3), ink, 0.8),
        );
      oval(0, 0, 0.83 * r, 0.83 * r, grad(-r, 2 * r), ink);
      oval(0, 0, 0.57 * r, 0.57 * r, ink);
      oval(0, 0, 0.81 * r, 0.81 * r, wear);
      for (let j = 0; j < 5; j++) local(0, 0, (j * tau) / 5, () => bolt(0, 0.702 * r, 1.64));
    });
  }
  function diamond(x: number, y: number, s = 1) {
    local(x, y, Math.PI / 4, () => {
      c.scale(s, s);
      box(-10, -10, 20, 20, 1, '#ffb731', ink, 2);
      box(-6.5, -6.5, 13, 13, 1, ink);
      box(-3, -3, 6, 6, 0.5, '#ffe390');
    });
  }
  function portrait() {
    rim(65);
    c.save();
    c.beginPath();
    c.arc(0, 0, 54, 0, tau);
    c.clip();
    c.imageSmoothingQuality = 'high';
    c.drawImage(portraitArt, -64, -59, 128, 128);
    const shade = c.createRadialGradient(3, 3, 36, 0, 0, 55);
    shade.addColorStop(0, '#2d120700');
    shade.addColorStop(0.82, '#160d0936');
    shade.addColorStop(1, '#0c0907d1');
    oval(0, 0, 55, 55, shade);
    c.restore();
  }
  function gauges() {
    local(100, height - 83, 0, () => {
      plaque(62, -15, 170, 59);
      label('↥', 105, 14, 30);
      label(`${Math.round(1542 + p.pos.y).toLocaleString('en-US')} m`, 167, 16, 24);
      rim(81);
      oval(0, 0, 67, 67, grad(-67, 135, ['#282225', '#171718', '#302921']), face, 1);
      oval(0, 0, 67, 67, wear);
      for (let i = 0; i < 12; i++) {
        const a = 0.81 * Math.PI + i * 0.115 * Math.PI;
        c.beginPath();
        c.arc(0, 0, 57, a, a + 0.34);
        c.strokeStyle = i < 3 ? '#33869a' : i < 5 ? '#91b88b' : i < 8 ? '#e1b152' : '#bd492b';
        c.lineWidth = 10;
        c.stroke();
        local(0, 0, a, () => {
          line(45, 0, 54, 0, gold);
          line(53, 7, 57, 7, '#221914cc', 1);
          line(51, 13, 55, 14, '#221914cc', 1);
          bolt(45, 0, 1.9);
        });
      }
      local(0, 0, 0.81 * Math.PI + Math.min(1, (p.speed * 3.6) / 225) * Math.PI * 1.38, () => {
        path(
          'M -12 -4 L 53 0 L -12 4 Z',
          grad(-4, 8, ['#ffe8ad', '#d09955', '#6c4026']),
          '#2d160f',
          1.6,
        );
      });
      bolt(0, 0, 9);
      label(String(Math.round(p.velocity.length() * 3.6)), 0, 25, 30);
      label('km/h', 0, 48, 17);
      cog(-64, 52, 29);
      bolt(-64, 52, 8);
    });
  }
  function compass() {
    const x = width / 2;
    const range = p.destination.distanceTo(p.pos);
    const delta = wrap(bearing(p.destination.x - p.pos.x, p.destination.z - p.pos.z) - p.heading);
    const names = ['N', 'E', 'S', 'W'];
    shadow();
    line(x - 228, 37, x + 228, 37, '#e7c791', 1.9);
    for (let i = -20; i <= 20; i++) {
      const offset = i * 41 - (p.heading * 205) / (Math.PI / 2);
      if (Math.abs(offset) > 220) continue;
      if (i % 5 === 0) label(names[(i / 5 + 4) % 4] ?? '', x + offset, 18, 24);
      line(x + offset, 33, x + offset, 40, gold, i % 5 === 0 ? 3 : 1.75);
    }
    path(`M${x - 6} 29 l6 6 6 -6 Z`, gold);
    if (!p.cleared) {
      const mx = x + Math.max(-224, Math.min(224, (delta * 205) / (Math.PI / 2)));
      diamond(mx, 37, 0.9);
      label(range > 999 ? `${(range / 1000).toFixed(1)} km` : `${Math.round(range)} m`, mx, 63, 21);
    }
    shadow(false);
  }
  function map() {
    local(width - 115, 111, 0, () => {
      rim(94);
      c.save();
      c.beginPath();
      c.arc(0, 0, 82, 0, tau);
      c.clip();
      box(-83, -83, 166, 166, 0, grad(-83, 166, ['#1e2c32', '#34474a', '#293c41']));
      box(-83, -83, 166, 166, 0, wear);
      for (const r of [37, 64]) {
        c.setLineDash([1.5, 4]);
        oval(0, 0, r, r, 'transparent', '#d9be894d', 0.85);
        c.setLineDash([]);
      }
      for (let i = 0; i < 36; i++)
        local(0, 0, (tau * i) / 36, () =>
          line(0, -81, 0, i % 9 === 0 ? -74 : -78, i % 9 === 0 ? face : '#eac7916a', 1),
        );
      for (let i = 0; i < 8; i++)
        local(0, 0, (tau * i) / 8, () => {
          path('M-3 -3 L0 -32 L3 -3 Z', '#e0cb9233');
          path('M0 -3 V-32 L3 -3 Z', '#20141450');
        });
      for (let i = -3; i <= 3; i++) {
        line(-85, i * 26, 85, i * 26, '#d6b17c1c', 1);
        line(i * 26, -85, i * 26, 85, '#d6b17c1c', 1);
      }
      c.rotate(-p.heading);
      const unit = 80 / Math.max(310, p.destination.distanceTo(p.pos) * 1.25);
      for (const [x, z, r] of [
        [165, -1140, 172],
        [-123, -1020, 75],
        [165, -942, 67],
        [270, -920, 104],
        [-260, -650, 63],
        [-53, -687, 62],
        [73, -687, 41],
        [610, -1380, 127],
        [-1010, -1710, 129],
        [-900, 90, 153],
        [610, 570, 102],
        [1240, -380, 160],
      ] as const) {
        const size = Math.max(9, r * unit);
        const cx = (x - p.x) * unit,
          cy = (z - p.pos.z) * unit;
        if (Math.abs(cx) > size + 84 || Math.abs(cy) > size + 84) continue;
        c.beginPath();
        for (let i = 0; i < 33; i++) {
          const a = (i / 32) * tau,
            rad = size * (1 + 0.095 * Math.cos(a * 7 + x) + 0.085 * Math.sin(a * 4 + z));
          c.lineTo(cx + rad * Math.sin(a), cy + rad * 0.84 * Math.cos(a));
        }
        c.closePath();
        finish('#785034', '#d5a261', 1.2);
        oval(cx, cy, size * 0.76, size * 0.63, '#92643f', '#583824', 0.86);
        oval(cx, cy, size * 0.85, size * 0.74, wear);
      }
      for (const obstacle of p.boxes) {
        const { min, max } = obstacle;
        if (min.y < -300) continue;
        const x = (min.x - p.pos.x) * unit,
          z = (min.z - p.pos.z) * unit;
        if (x > 83 || z > 83 || x < -132 || z < -132) continue;
        box(
          x,
          z,
          Math.max(2, (max.x - min.x) * unit),
          Math.max(2, (max.z - min.z) * unit),
          1,
          '#765136',
          '#c28952',
          0.8,
        );
      }
      const dx = (p.destination.x - p.x) * unit,
        dz = (p.destination.z - p.pos.z) * unit;
      c.setLineDash([2, 4]);
      line(0, 0, dx, dz, '#e8c884b0', 1.5);
      c.setLineDash([]);
      if (!p.cleared) diamond(dx, dz, 1);
      c.restore();
      shadow();
      path('M0 -13 L11 12 L0 7 L-11 12 Z', ivory, ink, 2);
      shadow(false);
    });
  }
  function actions() {
    const icons = [
      'M -17 13 L3 -7 A11 11 0 0 1 17 -18 L10 -10 L14 -6 L21 -12 A11 11 0 0 1 7 -2 L-12 18 Q-20 21 -17 13Z',
      'M-18 17 L-5 -6 L17 -18 L6 5 Z M-7 6 L3 1 L0 -2 Z',
      'M-20 -10 H-9 L-6 -15 H6 L10 -10 H20 V14 H-20 Z M-9 2 A9 9 0 1 0 9 2 A9 9 0 1 0 -9 2',
      '',
    ];
    for (let i = 0; i < 4; i++)
      local(width - 263 + i * 68, height - 75, 0, () => {
        plaque(-32, -32, 64, 64, 10);
        if (i === 3) cog(0, 0, 22);
        else
          path(
            icons[i] ?? '',
            i === 1 && p.assist
              ? '#ffb527'
              : i === 0 && p.repair
                ? '#705d43'
                : grad(-20, 40, [ivory, '#bc9466']),
            ink,
            1.5,
          );
        box(-15, 31, 30, 22, 4, '#c7a677', ink, 2);
        c.fillStyle = ink;
        c.font = 'bold 17px Georgia';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(['1', '2', '3', 'Esc'][i] ?? '', 0, 43);
      });
  }
  function draw(camera: import('three/webgpu').PerspectiveCamera) {
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, width, height);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    if (p.impact > 0) {
      const flash = c.createRadialGradient(
        width / 2,
        height / 2,
        80,
        width / 2,
        height / 2,
        width * 0.57,
      );
      flash.addColorStop(0, '#ca300000');
      flash.addColorStop(1, `rgba(211,43,0,${p.impact * 0.63})`);
      c.fillStyle = flash;
      c.fillRect(0, 0, width, height);
    }
    cog(167, 82, 28);
    for (const [y, w, value, palette] of [
      [26, 247, p.health, ['#ed8769', '#b3392c', '#6a201a']],
      [55, 220, p.steam, ['#75cce1', '#2487a8', '#164356']],
    ] as const) {
      plaque(126, y, w, 30, 13);
      box(133, y + 7, Math.max(0, (w - 14) * value), 16, 7, grad(y + 7, 16, [...palette]));
      box(133, y + 7, w - 14, 16, 7, wear);
      line(138, y + 8.8, w + 112, y + 8.8, '#ffe99957', 1);
      bolt(121 + w, y + 15);
    }
    local(82, 71, 0, portrait);
    shadow();
    cog(37, 182, 19);
    label('i', 37, 182, 20);
    label(
      p.touring ? 'Scenic flight' : p.cleared ? 'Free flight' : 'The Brasswick Run',
      66,
      184,
      26,
      'left',
    );
    box(55, 207, 16, 16, 2, '#180f0ba0', ivory, 2);
    label(
      p.outside
        ? 'Strong winds · Turn back'
        : p.touring
          ? p.leg
          : p.health <= 0
            ? 'Rebuilding airframe…'
            : p.docked
              ? 'Docked · W to take off'
              : p.cleared
                ? 'Explore the outer islands'
                : p.distance < 150
                  ? p.speed > 14
                    ? 'Slow to 50 km/h at the ring'
                    : 'Align with the landing ring'
                  : 'Land at Brasswick Docks',
      84,
      216,
      20,
      'left',
    );
    shadow(false);
    compass();
    map();
    gauges();
    actions();
    if (p.active && !p.cleared && !p.touring) {
      const tip = p.destination.clone();
      if (!p.touring) tip.y -= 2.45;
      tip.project(camera);
      if (tip.z < 1 && tip.z > 0 && Math.abs(tip.x) < 0.94 && Math.abs(tip.y) < 0.77)
        diamond(((tip.x + 1) * width) / 2, ((1 - tip.y) * height) / 2, 0.67);
    }
    if (!p.active || p.assist) {
      const hint = p.assist
        ? 'Autopilot engaged   ·   Steer to take control'
        : p.launching
          ? 'Turning for departure…'
          : p.docked
            ? 'W   Take off     ·     Esc   Controls'
            : p.canTour
              ? 'W   Fly     ·     E   Autopilot     ·     T   Scenic flight     ·     Esc   Controls'
              : 'W   Fly     ·     E   Autopilot     ·     Esc   Controls';
      shadow();
      label(hint, width / 2, height - 34, 18);
      shadow(false);
    }
  }
  return {
    resize,
    draw,
    action(x: number, y: number) {
      const u = (x * width) / innerWidth,
        v = (y * height) / innerHeight;
      if (v < height - 109 || v > height - 19) return -1;
      const index = Math.round((u - width + 263) / 68);
      return index >= 0 && index <= 3 ? index : -1;
    },
  };
}
