// SS Valencia. Timed to words.json (224 words, 68.283 s). Respectful memorial/rescue focus.
export const FPS = 30;
export const TOTAL = 2049;
export const D0 = 0.0;
export const PARK: V3 = [150, D0, -150];
export const POND_AT: V3 = [150, D0, -150];
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const EXPLODE = 17.407; // struck the reef (gentle kick)
export const HIT = 30.633; // surf overturns empty lifeboats (gentle kick)
export const FLAK = 58.178; // lighthouse
export const PATCH = 36.538; // Luckily
export const KETTLE = 50.884; // lost (plain, respectful)
export type Light = "day" | "golden";
export type Crowd = "none";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 115, light: "day", crowd: "none", tau: (t) => t },
  { id: 2, a: 115, b: 363, light: "day", crowd: "none", tau: (t) => t },
  { id: 3, a: 363, b: 479, light: "day", crowd: "none", tau: (t) => t },
  { id: 4, a: 479, b: 605, light: "day", crowd: "none", tau: (t) => t },
  { id: 5, a: 605, b: 827, light: "day", crowd: "none", tau: (t) => t },
  { id: 6, a: 827, b: 985, light: "day", crowd: "none", tau: (t) => t },
  { id: 7, a: 985, b: 1096, light: "day", crowd: "none", tau: (t) => t },
  { id: 8, a: 1096, b: 1220, light: "day", crowd: "none", tau: (t) => t },
  { id: 9, a: 1220, b: 1339, light: "day", crowd: "none", tau: (t) => t },
  { id: 10, a: 1339, b: 1472, light: "golden", crowd: "none", tau: (t) => t },
  { id: 11, a: 1472, b: 1596, light: "golden", crowd: "none", tau: (t) => t },
  { id: 12, a: 1596, b: 1697, light: "day", crowd: "none", tau: (t) => t },
  { id: 13, a: 1697, b: 1817, light: "day", crowd: "none", tau: (t) => t },
  { id: 14, a: 1817, b: 1945, light: "day", crowd: "none", tau: (t) => t },
  { id: 15, a: 1945, b: 2049, light: "golden", crowd: "none", tau: (t) => t },
];
export const XFADE: Record<number, number> = { 2: 8, 8: 8, 11: 8, 13: 8, 14: 8, 15: 8 };
export const FLASH_AT = 115;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const S1a=(f:number)=>dolly([15,9,30],[0,4,-2],pushK(f,0,0.0017),{fov:45,roll:0});
const S1b=(f:number)=>dolly([-14,10,29],[0,4.2,-2],pushK(f,57,0.0017),{fov:43,roll:0.035});
const S2a=(f:number)=>dolly([-16,8.5,30],[0,3.8,0],pushK(f,115,0.0017),{fov:45,roll:0});
const S2b=(f:number)=>dolly([14,8,28],[0,3.6,0],pushK(f,239,0.0017),{fov:43,roll:-0.035});
const S3a=(f:number)=>dolly([11,7,24],[-1,4,0],pushK(f,363,0.0017),{fov:45,roll:0});
const S3b=(f:number)=>dolly([-11,7.5,23],[0,3.8,0],pushK(f,421,0.0017),{fov:43,roll:0.035});
const S4a=(f:number)=>dolly([-15,8.5,29],[0,3.8,0],pushK(f,479,0.0017),{fov:45,roll:0});
const S4b=(f:number)=>dolly([13,7.5,26],[1,3.4,0],pushK(f,542,0.0017),{fov:43,roll:-0.035});
const S5a=(f:number)=>dolly([16,11,32],[0,4.6,-3],pushK(f,605,0.0017),{fov:45,roll:0});
const S5b=(f:number)=>dolly([-15,12,31],[0,5,-4],pushK(f,716,0.0017),{fov:43,roll:0.035});
const S6a=(f:number)=>dolly([-13,8,26],[0,3,1],pushK(f,827,0.0017),{fov:45,roll:0});
const S6b=(f:number)=>dolly([12,7,24],[1,2.4,2],pushK(f,906,0.0017),{fov:43,roll:-0.035});
const S7a=(f:number)=>dolly([10.5,9,22],[0,4.8,0],pushK(f,985,0.0017),{fov:45,roll:0});
const S7b=(f:number)=>dolly([-10,8.5,21],[0,4.6,0],pushK(f,1040,0.0017),{fov:43,roll:0.035});
const S8a=(f:number)=>dolly([-11,7,21],[0,3,-2],pushK(f,1096,0.0017),{fov:45,roll:0});
const S8b=(f:number)=>dolly([10,7.5,20],[0,3.2,-2],pushK(f,1158,0.0017),{fov:43,roll:-0.035});
const S9a=(f:number)=>dolly([17,10,33],[-1,4,-2],pushK(f,1220,0.0017),{fov:45,roll:0});
const S9b=(f:number)=>dolly([-16,10.5,32],[-1,4.2,-2],pushK(f,1279,0.0017),{fov:43,roll:0.035});
const S10a=(f:number)=>dolly([-15,9.5,30],[0,4.2,-2],pushK(f,1339,0.0017),{fov:45,roll:0});
const S10b=(f:number)=>dolly([14,8.5,28],[0,4,-2],pushK(f,1405,0.0017),{fov:43,roll:-0.035});
const S11a=(f:number)=>dolly([12,7.5,26],[0,3.6,-3],pushK(f,1472,0.0017),{fov:45,roll:0});
const S11b=(f:number)=>dolly([-11,8,25],[0,3.8,-3],pushK(f,1534,0.0017),{fov:43,roll:0.035});
const S12a=(f:number)=>dolly([0,34,22],[0,0,-5],pushK(f,1596,0.0017),{fov:45,roll:0});
const S12b=(f:number)=>dolly([8,30,24],[0,0,-5],pushK(f,1646,0.0017),{fov:43,roll:-0.035});
const S13a=(f:number)=>dolly([-14,13,28],[-3,9.5,-8],pushK(f,1697,0.0017),{fov:45,roll:0});
const S13b=(f:number)=>dolly([12,13.5,27],[-3,9.8,-8],pushK(f,1757,0.0017),{fov:43,roll:0.035});
const S14a=(f:number)=>dolly([-11,7,21],[0,3,-2],pushK(f,1817,0.0017),{fov:45,roll:0});
const S14b=(f:number)=>dolly([10,7.5,20],[0,3.2,-2],pushK(f,1881,0.0017),{fov:43,roll:-0.035});
const S15a=(f:number)=>dolly([15,12.5,30],[-3,9,-7],pushK(f,1945,0.0017),{fov:45,roll:0});
const S15b=(f:number)=>dolly([-14,13,29],[-3,9.2,-7],pushK(f,1997,0.0017),{fov:43,roll:0.035});
const CAMS: Record<number, Key[]> = {
 1:[{f:0,s:S1a},{f:57,dur:26,s:S1b}],
 2:[{f:115,s:S2a},{f:239,dur:26,s:S2b}],
 3:[{f:363,s:S3a},{f:421,dur:26,s:S3b}],
 4:[{f:479,s:S4a},{f:542,dur:26,s:S4b}],
 5:[{f:605,s:S5a},{f:716,dur:26,s:S5b}],
 6:[{f:827,s:S6a},{f:906,dur:26,s:S6b}],
 7:[{f:985,s:S7a},{f:1040,dur:26,s:S7b}],
 8:[{f:1096,s:S8a},{f:1158,dur:26,s:S8b}],
 9:[{f:1220,s:S9a},{f:1279,dur:26,s:S9b}],
 10:[{f:1339,s:S10a},{f:1405,dur:26,s:S10b}],
 11:[{f:1472,s:S11a},{f:1534,dur:26,s:S11b}],
 12:[{f:1596,s:S12a},{f:1646,dur:26,s:S12b}],
 13:[{f:1697,s:S13a},{f:1757,dur:26,s:S13b}],
 14:[{f:1817,s:S14a},{f:1881,dur:26,s:S14b}],
 15:[{f:1945,s:S15a},{f:1997,dur:26,s:S15b}],
};
const KICKS: [number, number][] = [[HIT, 0.45], [EXPLODE, 0.7]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(SHOTS[id - 1].tau(T(f)));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
{f:0,cInf:6,focus:()=>[0,3,0]}, {f:115,cInf:6,focus:()=>[0,3,0]}, {f:363,cInf:6,focus:()=>[0,3,0]}, {f:479,cInf:6,focus:()=>[0,3,0]}, {f:605,cInf:0,focus:()=>[0,3,0]}, {f:827,cInf:6,focus:()=>[0,3,0]}, {f:985,cInf:6,focus:()=>[0,3,0]}, {f:1096,cInf:6,focus:()=>[0,3,0]}, {f:1220,cInf:0,focus:()=>[0,3,0]}, {f:1339,cInf:6,focus:()=>[0,3,0]}, {f:1472,cInf:6,focus:()=>[0,3,0]}, {f:1596,cInf:0,focus:()=>[0,3,0]}, {f:1697,cInf:6,focus:()=>[0,3,0]}, {f:1817,cInf:6,focus:()=>[0,3,0]}, {f:1945,cInf:6,focus:()=>[0,3,0]},
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
