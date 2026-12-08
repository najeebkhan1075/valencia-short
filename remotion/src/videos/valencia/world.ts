// SS Valencia (1906): wreck on reef off Vancouver Island, empty lifeboats
// lost in surf, survivors trek for help, rescue ships cannot approach,
// 136 lost (never shown), Pachena Point lighthouse + lifesaving trail.
// Respectful memorial/rescue focus, no bodies.
// update(id,f,camera) poses all (pure). Bridge look values unchanged.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 128 - 128, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 165, el: 20 }, 2: { az: 162 }, 3: { az: 162 }, 4: { az: 162 }, 5: { az: 162 },
  6: { az: 162 }, 7: { az: 162 }, 8: { az: 162 }, 9: { az: 162 }, 10: { az: 162 },
  11: { az: 165, el: 20 }, 12: { az: 165, el: 18 }, 13: { az: 165, el: 20 }, 14: { az: 162 }, 15: { az: 165, el: 18 },
};
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.045) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private surface = new THREE.Group(); private underwater = new THREE.Group();
  private interior = new THREE.Group(); private deck = new THREE.Group();
  private home = new THREE.Group(); private dock = new THREE.Group();
  private sub = new THREE.Group(); private sub2 = new THREE.Group();
  private chamber = new THREE.Group(); private chamberDoor = new THREE.Group();
  private buoy = new THREE.Group(); private cup = new THREE.Group();
  private prop1 = new THREE.Group(); private flag = new THREE.Group();
  private valveWheel = new THREE.Group(); private flood = new THREE.Group();
  private hatchGlow: THREE.Mesh | null = null;
  private bubbles: THREE.Mesh[] = []; private kelp: THREE.Mesh[] = [];
  private confetti: THREE.Mesh[] = []; private rays: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const steelD = M("steelDark", "#3d444c"), black = M("nearBlack", "#23262e");
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#7e8894", specular: "#d8dde2", shininess: 45 }), 0.15);
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const glassSolid = M("glassSolid", "#7fb6c9");
    const red = M("signalRed", "#c0353a"), yellow = M("ochre", "#e8b93a"), gold = M("medalGold", "#e8b93a");
    const navyHull = M("navyHull", "#38506b"), navyHull2 = M("navyHull2", "#2e435c");
    const teal = M("seaTeal", "#2f7fa3"), seaDeep = M("seaDeep", "#1d5a7a"), sandM = M("seabed", "#c9b183");
    const brass = M("brass", "#b07a3a"), rubber = M("rubber", "#2a2a30");
    const chamberPaint = M("chamberYellow", "#e8a13a"), chamberTrim = M("chamberRed", "#c0353a");

    // SS Valencia world. Field mapping from scaffold: surface=coast,
    // underwater=trail set, interior=memorial, deck=compass, home=fog,
    // dock=rope, sub=Valencia, sub2=rescue ship, chamber=loose lifeboats,
    // buoy=raft, cup=lighthouse, flag=funnel, valveWheel=beam pivot.
    const hullBlack = M("hullBlack", "#2e3138"), hullRed = M("hullRed", "#9c3a34");
    const deckWhite = M("deckWhite", "#f4ecd8"), cliffM = M("cliff", "#6f6255"), cliff2 = M("cliff2", "#5d5247");
    const rockM = M("reefRock", "#6a707c"), forestM = M("forest", "#3e6d46"), forest2 = M("forest2", "#4c7d4a");
    const foamM = M("foam", "#dceef0"), dirtM = M("dirt", "#b98d5f");
    const makeBoat = (G: THREE.Group, x: number, y: number, z: number, s = 1) => {
      const b = new THREE.Group(); b.position.set(x, y, z); b.scale.setScalar(s);
      b.add(sph(deckWhite, 1, 0, 0, 0, 1.9, 0.42, 0.62));
      b.add(sph(M("boatInner", "#c9b183"), 1, 0, 0.22, 0, 1.65, 0.3, 0.48));
      b.add(bx(red, -1.85, 0.18, -0.58, 1.85, 0.34, 0.58));
      for (const sx of [-1.1, 0, 1.1]) b.add(bx(wood, sx - 0.16, 0.3, -0.5, sx + 0.16, 0.44, 0.5));
      G.add(b); return b;
    };
    const makeShip = (G: THREE.Group, funnelCol: THREE.Material, withFunnelGroup: boolean) => {
      G.add(bx(hullBlack, -8, -1.1, -1.6, 7.4, 1.25, 1.6));
      G.add(sph(hullBlack, 1.6, 7.6, 0.05, 0, 1.5, 0.78, 1.0)); // bow
      G.add(sph(hullBlack, 1.6, -8.1, 0.05, 0, 0.9, 0.78, 1.0)); // stern
      G.add(bx(hullRed, -8.2, -1.25, -1.66, 8.4, -0.55, 1.66)); // waterline
      G.add(bx(deckWhite, -5.8, 1.25, -1.38, 5.2, 2.65, 1.38));
      G.add(bx(cream, -4.4, 2.65, -1.2, 3.8, 3.75, 1.2));
      G.add(bx(deckWhite, 3.2, 3.75, -1.15, 5.6, 4.75, 1.15)); // bridge
      for (let i = 0; i < 5; i++) G.add(bx(glassSolid, 3.55 + i * 0.42, 4.05, 1.15, 3.88 + i * 0.42, 4.55, 1.24));
      for (let i = 0; i < 9; i++) { // cabin windows + portholes
        G.add(bx(glassSolid, -5.1 + i * 1.15, 1.75, 1.38, -4.55 + i * 1.15, 2.3, 1.47));
        const ring = mesh(new THREE.TorusGeometry(0.19, 0.05, 8, 16), brass, -6.8 + i * 1.55, 0.45, 1.62); G.add(ring);
      }
      G.add(bx(wood, -6.2, 3.72, -1.32, 6.4, 3.86, 1.32)); // upper deck
      for (const rz of [-1.32, 1.32]) G.add(bx(steelD, -6.2, 4.32, rz - 0.05, 6.4, 4.42, rz + 0.05));
      for (let i = 0; i < 13; i++) for (const rz of [-1.32, 1.32]) G.add(bx(steelD, -6 + i * 1.02, 3.86, rz - 0.04, -5.92 + i * 1.02, 4.36, rz + 0.04));
      const FG = withFunnelGroup ? this.flag : new THREE.Group();
      FG.position.set(-0.6, 3.75, 0);
      FG.add(cyl(funnelCol, 0.82, 0.95, 3.4, 0, 1.7, 0, 20));
      FG.add(cyl(red, 0.86, 0.88, 0.7, 0, 3.05, 0, 20));
      FG.add(cyl(black, 0.84, 0.84, 0.35, 0, 3.55, 0, 20));
      for (let i = 0; i < 4; i++) { const sm = sph(M("smoke", "#cfd4d8"), 0.38 + i * 0.15, -0.6 - i * 0.65, 4.05 + i * 0.42, 0, 1.25, 0.72, 1); sm.castShadow = false; FG.add(sm); }
      G.add(FG);
      for (const mx of [6.3, -6.5]) { // masts + rigging
        G.add(cyl(wood, 0.09, 0.14, 6.4, mx, 6.4, 0, 10));
        G.add(bx(wood, mx - 1.25, 8.55, -0.07, mx + 1.25, 8.72, 0.07));
        G.add(bx(wood, mx - 0.95, 7.35, -0.06, mx + 0.95, 7.5, 0.06));
        G.add(cableBetween(steelD, V(mx, 9.55, 0), V(mx > 0 ? 9.2 : -9.2, 1.3, 0), 0.035));
        G.add(cableBetween(steelD, V(mx, 9.55, 0), V(-0.6, 6.9, 0), 0.03));
        G.add(cableBetween(steelD, V(mx, 8.6, 0), V(mx + (mx > 0 ? -2.6 : 2.6), 3.9, 1.3), 0.028));
        G.add(cableBetween(steelD, V(mx, 8.6, 0), V(mx + (mx > 0 ? -2.6 : 2.6), 3.9, -1.3), 0.028));
      }
      for (const bxPos of [-4.1, -2.2, 1.9]) { // lifeboats on davits (empty)
        makeBoat(G, bxPos, 4.55, -1.72, 0.82);
        for (const dx of [-1.25, 1.25]) G.add(cableBetween(steelD, V(bxPos + dx, 5.45, -1.15), V(bxPos + dx, 4.75, -1.72), 0.04));
      }
      for (const rx of [-5.4, 5.9]) { const ring = mesh(new THREE.TorusGeometry(0.5, 0.15, 10, 22), white, rx, 3.15, 1.28); G.add(ring); }
      G.traverse((o) => { o.frustumCulled = false; });
    };
    makeShip(this.sub, black, true);
    makeShip(this.sub2, M("rescueFunnel", "#c0353a"), false);
    this.sub2.scale.setScalar(0.78);
    R.add(this.sub, this.sub2);
    // loose empty lifeboats + raft (never occupied in surf shots)
    makeBoat(this.chamber, -4.6, 0, 0, 1.05); makeBoat(this.chamber, 0.2, 0, 0.8, 1.05); makeBoat(this.chamber, 4.8, 0, -0.4, 1.05);
    R.add(this.chamber);
    { const B = this.buoy;
      for (let i = 0; i < 5; i++) B.add(bx(planks, -1.9, 0, -1.05 + i * 0.52, 1.9, 0.24, -0.62 + i * 0.52));
      for (const bxPos of [-1.35, 1.35]) B.add(cyl(wood, 0.42, 0.42, 0.95, bxPos, 0.72, 0, 14));
      B.add(cyl(wood, 0.07, 0.09, 2.6, 0, 1.5, 0, 8)); B.add(bx(cream, 0.08, 1.55, -0.04, 1.25, 2.65, 0.04));
      R.add(B); }
    // ---------- coast: sea, reef, cliffs, forest ----------
    { const G = this.surface;
      const sea = mesh(new THREE.PlaneGeometry(360, 190), teal, 0, -1.18, 18); sea.rotation.x = -Math.PI / 2; sea.castShadow = false; G.add(sea);
      const deep = mesh(new THREE.PlaneGeometry(360, 60), seaDeep, 0, -1.24, 52); deep.rotation.x = -Math.PI / 2; deep.castShadow = false; G.add(deep);
      for (let i = 0; i < 26; i++) { // animated foam caps (this.bubbles)
        const f = sph(foamM, 1, 0, -0.95, 0, 2.2, 0.17, 0.72); f.castShadow = false; f.layers.set(NOINK);
        this.bubbles.push(f); G.add(f);
      }
      for (let i = 0; i < 18; i++) { // reef rocks
        const rx = -20 + ((i * 67) % 400) / 10, rz = i % 3 === 0 ? -6.5 - (i % 4) : 3.2 + ((i * 37) % 45) / 10;
        if (Math.abs(rx) < 9.5 && rz > 0 && rz < 5) continue;
        const rock = sph(i % 2 ? rockM : cliff2, 0.65 + ((i * 41) % 10) / 12, rx, -0.95, Math.min(rz, 4.2), 1.35, 0.62, 1.0); G.add(rock);
        const cap = sph(foamM, 0.7, rx, -0.55, Math.min(rz, 4.2) + 0.6, 1.35, 0.16, 0.65); cap.castShadow = false; G.add(cap);
      }
      for (let i = 0; i < 9; i++) { // sheer cliff wall behind
        const cx = -34 + i * 8.5, ch = 8.6 + ((i * 53) % 30) / 10;
        G.add(bx(i % 2 ? cliffM : cliff2, cx - 4.6, -1.4, -19 - (i % 3), cx + 4.6, ch, -12.5));
        G.add(sph(i % 2 ? cliff2 : cliffM, 3.2, cx, ch - 0.6, -14.5, 1.5, 0.55, 0.9));
        G.add(bx(forestM, cx - 4.8, ch - 0.15, -20, cx + 4.8, ch + 0.55, -12.2));
      }
      for (let i = 0; i < 14; i++) { // surf band at cliff foot
        const s = sph(foamM, 1, -30 + i * 4.6, -0.9, -9.6 - (i % 3) * 0.8, 2.1, 0.18, 0.75); s.castShadow = false; G.add(s);
      }
      const b = new Batch();
      for (let i = 0; i < 20; i++) prop(b, kit, i % 3 ? "tree_cone" : "tree_oak", -36 + i * 3.9, 8.9 + ((i * 37) % 20) / 10, -16.5 - (i % 3) * 1.6, 3.6 + (i % 4) * 0.7);
      b.build(G, false);
      for (let i = 0; i < 16; i++) { const c = mesh(new THREE.ConeGeometry(0.95, 3.6, 8), i % 2 ? forestM : forest2, -34 + i * 4.5, 10.9, -18.6); G.add(c); }
      R.add(G); }
    // rope that cannot reach (shot 12): two ends, gap over surf
    { const G = this.dock;
      G.add(cableBetween(M("ropeM", "#b3a078"), V(-7, 9.2, -12), V(-2.2, 5.4, -5), 0.07));
      G.add(cableBetween(M("ropeM2", "#b3a078"), V(2.6, 5.2, -1), V(6.3, 8.8, 0), 0.07));
      G.add(sph(red, 0.34, -2.2, 5.4, -5)); G.add(sph(red, 0.34, 2.6, 5.2, -1));
      R.add(G); }
    // ---------- trail set: forest path, telegraph, shelter cabin ----------
    { const G = this.underwater;
      const gr = mesh(new THREE.PlaneGeometry(180, 110), lam("trailGrass", () => ({ map: grassHD() })), 0, -0.06, -18);
      gr.rotation.x = -Math.PI / 2; gr.castShadow = false; G.add(gr);
      for (let i = 0; i < 7; i++) { const seg = bx(dirtM, -13 + i * 3.6, -0.02, 2.6 - i * 0.85, -9.2 + i * 3.6, 0.09, 4.5 - i * 0.85); G.add(seg); }
      const b = new Batch();
      for (let i = 0; i < 18; i++) prop(b, kit, i % 3 ? "tree_cone" : "tree_oak", -30 + i * 3.6, 0, -13 - (i % 4) * 2.4, 6.5 + (i % 4) * 1.3);
      for (let i = 0; i < 6; i++) prop(b, kit, "plant_bushLarge", -16 + i * 6.4, 0, 5.8 - (i % 2) * 1.5, 2.2);
      b.build(G, false);
      for (let i = 0; i < 5; i++) { // telegraph poles + wires
        const px = -14 + i * 7;
        G.add(cyl(wood, 0.13, 0.17, 6.8, px, 3.4, -6.5, 10));
        G.add(bx(wood, px - 1.15, 6.15, -6.62, px + 1.15, 6.38, -6.38));
        if (i < 4) { G.add(cableBetween(steelD, V(px - 1, 6.3, -6.5), V(px + 6, 6.05, -6.5), 0.03)); G.add(cableBetween(steelD, V(px + 1, 6.3, -6.5), V(px + 8, 6.05, -6.5), 0.03)); }
      }
      const cab = new THREE.Group(); cab.position.set(6.8, 0, -8.5); // shelter / lineman cabin
      cab.add(bx(M("cabin", "#a97c50"), -3.1, 0, -2.4, 3.1, 3.5, 2.4));
      const rf = mesh(new THREE.ConeGeometry(4.5, 2.3, 4), lam("cabinRoof", () => ({ map: roofHD("#7d4a3a", false) })), 0, 4.65, 0);
      rf.rotation.y = Math.PI / 4; rf.scale.set(1.05, 1, 0.82); cab.add(rf);
      cab.add(bx(wood, -0.75, 0, 2.4, 0.75, 2.55, 2.58));
      cab.add(bx(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), -2.35, 1.55, 2.4, -1.35, 2.55, 2.54));
      cab.add(bx(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), 1.45, 1.55, 2.4, 2.45, 2.55, 2.54));
      cab.add(bx(stone, 1.9, 3.6, -1.4, 2.7, 5.6, -0.6));
      G.add(cab);
      for (let i = 0; i < 6; i++) { const log = cyl(wood, 0.3, 0.3, 2.2, -7.5, 0.32 + Math.floor(i / 3) * 0.58, -4.5 + (i % 3) * 0.65, 10); log.rotation.z = Math.PI / 2; G.add(log); }
      R.add(G); }
    // ---------- lighthouse (Pachena Point) + keeper house + beam ----------
    { const G = this.cup;
      G.add(cyl(white, 1.05, 1.45, 7.6, 0, 3.8, 0, 20));
      G.add(cyl(red, 1.42, 1.52, 1.7, 0, 2.2, 0, 20)); G.add(cyl(red, 1.26, 1.34, 1.6, 0, 5.5, 0, 20));
      G.add(cyl(steelD, 1.35, 1.35, 0.35, 0, 7.75, 0, 20));
      G.add(cyl(black, 0.92, 0.92, 1.25, 0, 8.55, 0, 16));
      const lamp = sph(new THREE.MeshBasicMaterial({ color: "#ffe9b0" }), 0.62, 0, 8.55, 0); lamp.castShadow = false; G.add(lamp); this.hatchGlow = lamp;
      const roof = mesh(new THREE.ConeGeometry(1.3, 1.35, 16), red, 0, 9.85, 0); G.add(roof);
      G.add(bx(wood, -0.42, 0, 1.32, 0.42, 1.8, 1.5));
      const BP = this.valveWheel; BP.position.set(0, 8.55, 0);
      const beam = mesh(new THREE.ConeGeometry(2.6, 17, 20, 1, true),
        new THREE.MeshBasicMaterial({ color: "#ffe9b0", transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }), 8.5, 0, 0);
      beam.rotation.z = Math.PI / 2; beam.castShadow = false; beam.layers.set(NOINK); BP.add(beam); G.add(BP);
      const kh = new THREE.Group(); kh.position.set(4.6, 0, 1.2);
      kh.add(bx(cream, -2.4, 0, -1.9, 2.4, 2.9, 1.9));
      const kr = mesh(new THREE.ConeGeometry(3.6, 2, 4), red, 0, 3.9, 0); kr.rotation.y = Math.PI / 4; kr.scale.set(1.05, 1, 0.85); kh.add(kr);
      kh.add(bx(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), -1.7, 1.3, 1.9, -0.8, 2.2, 2.02));
      kh.add(bx(wood, 0.7, 0, 1.9, 1.7, 2.2, 2.04)); G.add(kh);
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G); }
    // ---------- memorial flowers + cairn (shot 11) ----------
    { const G = this.interior;
      const cols = ["#e8e3f2", "#e8b93a", "#c25a7a", "#f7f2e4", "#b54a52"];
      for (let i = 0; i < 34; i++) {
        const fx = -9 + ((i * 61) % 180) / 10, fz = 5.2 + ((i * 37) % 30) / 10;
        G.add(cyl(forestM, 0.035, 0.045, 0.85, fx, 0.1, fz, 6));
        G.add(sph(M("flower" + (i % 5), cols[i % 5]), 0.21, fx, 0.62, fz, 1, 0.75, 1));
      }
      for (let i = 0; i < 5; i++) G.add(sph(stone, 0.75 - i * 0.11, 5.8, 0.1 + i * 0.52, 5.6, 1.25, 0.62, 1));
      const wreath = mesh(new THREE.TorusGeometry(0.95, 0.3, 10, 24), forestM, 5.8, 1.65, 6.15); G.add(wreath);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; G.add(sph(M("wreathF" + (i % 3), cols[i % 3]), 0.2, 5.8 + Math.cos(a) * 0.95, 1.65 + Math.sin(a) * 0.95, 6.42)); }
      for (let i = 0; i < 24; i++) { // gentle petals (confetti array, muted)
        const cf = mesh(new THREE.PlaneGeometry(0.3, 0.2), new THREE.MeshBasicMaterial({ color: cols[i % 5], side: THREE.DoubleSide }));
        cf.castShadow = false; cf.visible = false; cf.layers.set(NOINK); this.confetti.push(cf); G.add(cf);
      }
      R.add(G); }
    // ---------- compass + chart foreground (shot 3) ----------
    { const G = this.deck;
      const disc = cyl(brass, 1.85, 1.95, 0.32, 0, 0, 0, 28); G.add(disc);
      const face = cyl(cream, 1.62, 1.62, 0.36, 0, 0.03, 0, 28); G.add(face);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; G.add(bx(steelD, Math.cos(a) * 1.32 - 0.07, 0.24, Math.sin(a) * 1.32 - 0.07, Math.cos(a) * 1.32 + 0.07, 0.34, Math.sin(a) * 1.32 + 0.07)); }
      const needle = bx(red, -1.3, 0.26, -0.13, 1.3, 0.4, 0.13); needle.rotation.y = 0.65; G.add(needle);
      const needle2 = bx(steelD, -1.05, 0.27, -0.1, 1.05, 0.39, 0.1); needle2.rotation.y = 0.65 + Math.PI / 2; G.add(needle2);
      G.add(sph(brass, 0.3, 0, 0.42, 0));
      G.add(bx(cream, 2.7, -0.18, -1.5, 6.3, -0.02, 1.7)); // chart, blank
      for (let i = 0; i < 4; i++) G.add(bx(M("chartLine", "#8aa3b5"), 3.1, 0.0, -1.1 + i * 0.75, 5.9, 0.06, -0.92 + i * 0.75));
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G); }
    // ---------- fog banks (shots 3-4) ----------
    { const G = this.home;
      for (let i = 0; i < 16; i++) {
        const f = sph(new THREE.MeshBasicMaterial({ color: "#e8eef2", transparent: true, opacity: 0.34, depthWrite: false }),
          1, -20 + ((i * 53) % 400) / 10, 1.2 + (i % 4) * 1.15, -4 + ((i * 41) % 120) / 10, 4.6, 1.05, 1.7);
        f.castShadow = false; f.layers.set(NOINK); G.add(f);
      }
      R.add(G); }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = true;
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets per shot ----
    const coastShot = [1,2,3,4,5,6,7,9,10,11,12,13,15].includes(id);
    this.surface.visible = coastShot;
    this.underwater.visible = id === 8 || id === 14;
    this.interior.visible = id === 11;
    this.deck.visible = id === 3;
    this.home.visible = id === 3 || id === 4;
    this.dock.visible = id === 12;
    this.sub.visible = [1,2,3,4,5,6,7,9,10,11,12].includes(id);
    this.sub2.visible = id === 9;
    this.chamber.visible = id === 6;
    this.buoy.visible = id === 9;
    this.cup.visible = id === 13 || id === 15;
    if (this.hatchGlow) this.hatchGlow.visible = id === 13 || id === 15;
    this.valveWheel.visible = id === 15 || (id === 13 && tau > 58.1);
    this.valveWheel.rotation.y = t * 0.55;
    const bob = Math.sin(t * 1.5) * 0.13, pitch = Math.sin(t * 1.15) * 0.028;
    this.flag.rotation.z = id === 10 ? -smooth((tau - 46.5) / 2.2) * 0.85 : 0; // funnel falls, shot 10
    if (id === 1) { this.sub.position.set(0, -0.25 + bob * 0.4, -1); this.sub.rotation.set(0.1, 0.06, 0.055); }
    else if (id === 2) { const sail = smooth((tau - 3.83) / 7.5); this.sub.position.set(-2.4 + sail * 4.4, 0.05 + bob, 2.2); this.sub.rotation.set(pitch, 0.05, Math.sin(t * 1.3) * 0.02); }
    else if (id === 3) { this.sub.position.set(0, 0.1 + Math.sin(t * 1.9) * 0.3, 0.6); this.sub.rotation.set(Math.sin(t * 1.9) * 0.055, 0.08, Math.sin(t * 1.5) * 0.045);
      this.deck.position.set(-3.4, -0.55, 8.2); this.deck.rotation.set(0.5, 0.25, 0); this.home.position.x = Math.sin(t * 0.35) * 2.2; }
    else if (id === 4) { const hit = smooth((tau - 17.407) / 0.9); this.sub.position.set(-2.2 + hit * 2.2, 0.05 - hit * 0.35 + bob * (1 - hit), -0.4);
      this.sub.rotation.set(0.02 + hit * 0.1, 0.06, Math.sin(t * 1.6) * 0.03 * (1 - hit) + hit * 0.06); this.home.position.x = Math.sin(t * 0.3) * 2; }
    else if (id === 5 || id === 7) { this.sub.position.set(0, -0.3 + bob * 0.35, -1.2); this.sub.rotation.set(0.11, 0.06, 0.06); }
    else if (id === 6) { this.sub.position.set(0, -0.3 + bob * 0.35, -2.2); this.sub.rotation.set(0.11, 0.06, 0.06);
      const drop = smooth((tau - 28.57) / 1.6), over = smooth((tau - 30.63) / 1.1);
      this.chamber.position.set(0, 2.5 - drop * 3.35, 3.4); this.chamber.rotation.set(over * 2.75, 0.12, Math.sin(t * 2.1) * 0.09 + over * 0.35); }
    else if (id === 9) { this.sub.position.set(-4.5, -0.35 + bob * 0.3, -4.5); this.sub.rotation.set(0.12, 0.1, 0.07); this.sub.scale.setScalar(0.82);
      this.sub2.position.set(5.6, 0.15 + Math.sin(t * 1.7) * 0.34, 5.2); this.sub2.rotation.set(Math.sin(t * 1.7) * 0.05, -0.22, Math.sin(t * 1.4) * 0.04);
      this.buoy.position.set(0.6 + Math.sin(t * 0.8) * 0.5, -0.85 + Math.sin(t * 2.2) * 0.22, 2.6); this.buoy.rotation.set(Math.sin(t * 2) * 0.1, 0.4, Math.sin(t * 1.8) * 0.12); }
    else if (id === 10) { const brk = smooth((tau - 44.63) / 4.2); this.sub.position.set(0, -0.35 - brk * 0.55 + bob * 0.5, -1.2);
      this.sub.rotation.set(0.11 + brk * 0.14, 0.06, 0.06 + brk * 0.09); }
    else if (id === 11) { this.sub.position.set(0, -0.75, -5.5); this.sub.rotation.set(0.16, 0.06, 0.1); this.sub.scale.setScalar(0.8); }
    else if (id === 12) { this.sub.position.set(0, -0.3, -1.2); this.sub.rotation.set(0.11, 0.06, 0.06); }
    if (id !== 9 && id !== 11) this.sub.scale.setScalar(1);
    if (id === 13 || id === 15) { this.cup.position.set(-8.5, 8.35, -14.5); this.cup.rotation.y = 0.3; }
    // foam drift + petals
    this.bubbles.forEach((f, i) => {
      f.visible = coastShot; if (!f.visible) return;
      const drift = ((t * 0.055 + i / 26) % 1);
      f.position.set(-34 + drift * 68, -0.98 + Math.sin(t * 2.3 + i * 1.7) * 0.09, -7.5 + ((i * 43) % 110) / 10);
      const sc2 = (id === 11 || id === 15 ? 0.65 : 1) * (0.8 + (i % 4) * 0.18); f.scale.set(1.05 * sc2, 0.13, 0.4 * sc2);
    });
    this.confetti.forEach((cf, i) => {
      cf.visible = id === 11; if (!cf.visible) return;
      const cyc = ((t * 0.09 + i / 24) % 1);
      cf.position.set(-8 + ((i * 61) % 160) / 10, 4.6 - cyc * 4.2, 5 + ((i * 37) % 40) / 10);
      cf.rotation.set(t * (1.4 + (i % 4)), t * 2 + i, i);
    });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
