import * as THREE from 'three';
import { shared } from './kit.js';

const THEMES = {
  meadow: {
    sky: ['#2a86dc', '#86d0f5', '#d3f1f7'], fog: '#b5e2f2', sun: ['#fff0cf', 3.0, [-9, 17, 9]], hemi: ['#dff2ff', '#6b8a48', 0.95], env: 0.3, rim: [0.5, 0.52, 0.45],
    ground: ['#7cc94f', '#97d95f', '#63b246'], tuft: ['#a9e56b', '#4f9f3c'], road: ['#dcbc80', '#a87f4c', '#efd7a2', '#c9a465'], cliff: ['#6fb548', '#a8713f', '#8a5a35', '#6d4a33'],
    grass: ['#7ed04f', '#b7ea70'], grassN: 5200, scatter: { tree: 26, tree2: 16, blossom: 9, bush: 26, rock: 12, flower: 60, mushroom: 10 }, lantern: true, fluid: 'water', ambient: ['#fff3b0', 90, 'float'], bloom: 0.3
  },
  valley: {
    sky: ['#1f74bd', '#74c6e2', '#cdefe8'], fog: '#a5d9e0', sun: ['#fff3da', 2.9, [10, 17, 8]], hemi: ['#d8f0ff', '#457a58', 0.95], env: 0.3, rim: [0.42, 0.52, 0.52],
    ground: ['#4fae62', '#6cc374', '#3c9554'], tuft: ['#83d986', '#2f7f48'], road: ['#bfb4a0', '#7a705f', '#d9cfbc', '#a0957f'], cliff: ['#4aa25a', '#8b8174', '#6f665d', '#574f4a'],
    grass: ['#5cc06a', '#9be08a'], grassN: 4600, scatter: { pine: 34, tree2: 18, tree: 8, bush: 20, rock: 26, flower: 40, mushroom: 14 }, lantern: true, fluid: 'water', ambient: ['#e8ffb0', 90, 'float'], bloom: 0.3
  },
  snow: {
    sky: ['#4a6fb8', '#a9c8ee', '#f6e6ee'], fog: '#d5e2f2', sun: ['#ffe9d2', 2.5, [-10, 14, 8]], hemi: ['#e3eeff', '#8298bd', 0.9], env: 0.3, rim: [0.4, 0.5, 0.7],
    ground: ['#eaf2fb', '#ffffff', '#d3e2f3'], tuft: ['#ffffff', '#c4d6ec'], road: ['#b89d7e', '#836a53', '#d3bda1', '#a08568'], cliff: ['#f3f8ff', '#8fa3bf', '#6f84a3', '#566a8a'],
    grass: ['#dcebf8', '#ffffff'], grassN: 900, scatter: { pine: 52, rock: 24, bush: 4 }, frosted: true, lantern: true, fluid: 'ice', ambient: ['#ffffff', 420, 'fall'], bloom: 0.26
  },
  forge: {
    sky: ['#1a1030', '#7a2b34', '#ff9a4d'], fog: '#5b2c38', sun: ['#ffc08a', 2.5, [9, 15, 8]], hemi: ['#ffb99a', '#3a2c4a', 1.25], env: 0.4, rim: [0.85, 0.38, 0.2],
    ground: ['#5d5162', '#6f6172', '#4a4052'], tuft: ['#7d6d80', '#3c3344'], road: ['#9b8d96', '#4c414e', '#b5a7ad', '#7d707c'], cliff: ['#54485a', '#3f3545', '#332a3a', '#271f2e'],
    grass: ['#8a5a50', '#b5745a'], grassN: 700, scatter: { ashrock: 34, deadtree: 20, crystal: 18, rock: 6 }, cracks: true, fluid: 'lava', ambient: ['#ff9a3d', 260, 'rise'], bloom: 0.42
  }
};
const A = 13.9;
const B = 9.7;

function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
function noise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = (x - xi) ** 2 * (3 - 2 * (x - xi));
  const v = (y - yi) ** 2 * (3 - 2 * (y - yi));
  return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Path {
  constructor(way, radius = 1.25) {
    const p = way.map(([x, z]) => new THREE.Vector2(x, z));
    const pts = [p[0]];
    for (let i = 1; i < p.length - 1; i++) {
      const a = p[i - 1].clone().sub(p[i]);
      const b = p[i + 1].clone().sub(p[i]);
      const r = Math.min(radius, a.length() / 2, b.length() / 2);
      const s = p[i].clone().add(a.setLength(r));
      const e = p[i].clone().add(b.setLength(r));
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        pts.push(new THREE.Vector2().addScaledVector(s, (1 - t) ** 2).addScaledVector(p[i], 2 * t * (1 - t)).addScaledVector(e, t * t));
      }
    }
    pts.push(p[p.length - 1]);
    this.pts = [];
    this.length = 0;
    for (const q of pts) {
      const last = this.pts[this.pts.length - 1];
      const d = last ? Math.hypot(q.x - last.x, q.y - last.z) : 0;
      if (last && d < 0.001) continue;
      this.length += d;
      this.pts.push({ x: q.x, z: q.y, d: this.length });
    }
  }

  at(d) {
    const p = this.pts;
    let i = 1;
    while (i < p.length - 1 && p[i].d < d) i += 1;
    const a = p[i - 1];
    const b = p[i];
    const t = Math.min(1, Math.max(0, (d - a.d) / (b.d - a.d)));
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, angle: Math.atan2(b.x - a.x, b.z - a.z) };
  }

  closest(x, z) {
    let best = { dist: Infinity, d: 0 };
    for (let i = 1; i < this.pts.length; i++) {
      const a = this.pts[i - 1];
      const b = this.pts[i];
      const vx = b.x - a.x;
      const vz = b.z - a.z;
      const t = Math.min(1, Math.max(0, ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz)));
      const dist = Math.hypot(x - a.x - vx * t, z - a.z - vz * t);
      if (dist < best.dist) best = { dist, d: a.d + (b.d - a.d) * t };
    }
    return best;
  }
}

function edgeRadius(th, seed) {
  const c = Math.abs(Math.cos(th)) / A;
  const s = Math.abs(Math.sin(th)) / B;
  return (c ** 4 + s ** 4) ** -0.25 * (1 + (noise(Math.cos(th) * 3 + seed, Math.sin(th) * 3) - 0.5) * 0.07);
}

function paintGround(map, T, paths, rnd) {
  const W = 2048;
  const H = 1472;
  const S = W / 30;
  const X = (x) => (x + 15) * S;
  const Y = (z) => z * S + H / 2;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = T.ground[0];
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) {
    g.globalAlpha = 0.13;
    g.fillStyle = T.ground[1 + (i % 2)];
    g.beginPath();
    g.ellipse(rnd() * W, rnd() * H, 40 + rnd() * 130, 25 + rnd() * 80, rnd() * 3, 0, 7);
    g.fill();
  }
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let i = 0; i < 7000; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    g.globalAlpha = 0.28;
    g.strokeStyle = T.tuft[i % 2];
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (rnd() - 0.5) * 7, y - 5 - rnd() * 8);
    g.stroke();
  }
  let glow = null;
  if (T.cracks) {
    glow = document.createElement('canvas');
    glow.width = W / 2;
    glow.height = H / 2;
    const e = glow.getContext('2d');
    e.fillStyle = '#000';
    e.fillRect(0, 0, W, H);
    e.scale(0.5, 0.5);
    for (let i = 0; i < 46; i++) {
      let x = rnd() * W;
      let y = rnd() * H;
      let a = rnd() * 7;
      const pts = [[x, y]];
      for (let k = 0; k < 9; k++) {
        a += (rnd() - 0.5) * 1.5;
        x += Math.cos(a) * 26;
        y += Math.sin(a) * 26;
        pts.push([x, y]);
      }
      for (const [c, col, w, al] of [[g, '#231a2a', 11, 0.7], [g, '#ff8a3a', 3, 1], [e, '#ff4a10', 9, 0.35], [e, '#ffb050', 3.4, 1]]) {
        c.globalAlpha = al;
        c.strokeStyle = col;
        c.lineWidth = w;
        c.lineCap = 'round';
        c.beginPath();
        pts.forEach(([px, py], k) => (k ? c.lineTo(px, py) : c.moveTo(px, py)));
        c.stroke();
      }
    }
  }
  const trace = (c, p) => {
    c.beginPath();
    p.pts.forEach((q, i) => (i ? c.lineTo(X(q.x), Y(q.z)) : c.moveTo(X(q.x), Y(q.z))));
    c.stroke();
  };
  for (const [col, w, al] of [['rgba(30,20,10,1)', 2.15, 0.16], [T.road[1], 1.86, 1], [T.road[0], 1.62, 1]]) {
    g.globalAlpha = al;
    g.strokeStyle = col;
    g.lineWidth = w * S;
    for (const p of paths) trace(g, p);
  }
  if (glow) {
    const e = glow.getContext('2d');
    e.globalAlpha = 1;
    e.strokeStyle = '#000';
    e.lineWidth = 1.86 * S;
    e.lineCap = 'round';
    for (const p of paths) trace(e, p);
  }
  for (const p of paths) {
    for (let d = 0; d < p.length; d += 0.3) {
      const q = p.at(d);
      const nx = Math.cos(q.angle);
      const nz = -Math.sin(q.angle);
      const odd = Math.round(d / 0.3) % 2;
      for (let k = -2; k <= 2; k++) {
        const o = (k + (odd ? 0.5 : 0)) * 0.33;
        if (Math.abs(o) > 0.74 || rnd() < 0.12) continue;
        g.save();
        g.translate(X(q.x + nx * o), Y(q.z + nz * o));
        g.rotate(-q.angle);
        const w = S * 0.29 * (0.85 + rnd() * 0.15);
        const h = S * 0.25 * (0.85 + rnd() * 0.15);
        g.globalAlpha = 0.75;
        g.fillStyle = T.road[1];
        g.beginPath();
        g.roundRect(-w / 2, -h / 2 + 2, w, h, 6);
        g.fill();
        g.globalAlpha = 0.85;
        g.fillStyle = T.road[rnd() < 0.5 ? 2 : rnd() < 0.5 ? 0 : 3];
        g.beginPath();
        g.roundRect(-w / 2, -h / 2, w, h - 2, 6);
        g.fill();
        g.restore();
      }
    }
  }
  g.globalAlpha = 1;
  for (const [x, z] of map.pads) {
    const r = g.createRadialGradient(X(x), Y(z), S * 0.6, X(x), Y(z), S * 1.25);
    r.addColorStop(0, T.road[1]);
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.55;
    g.fillStyle = r;
    g.fillRect(X(x) - S * 1.3, Y(z) - S * 1.3, S * 2.6, S * 2.6);
  }
  const tex = (c, srgb) => {
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  return { map: tex(cv, true), glow: glow && tex(glow, true), uv: (x, z) => [(x + 15) / 30, 1 - (z * S + H / 2) / H] };
}

const FLUID = {
  water: ['#1f8fc4', '#59d3e6', '#ffffff', 0.9],
  ice: ['#6fb4e4', '#bfe8fb', '#ffffff', 0.35],
  lava: ['#c22a06', '#ff8a1f', '#ffe27a', 0.35]
};
function fluidMaterial(kind) {
  const [a, b, c, speed] = FLUID[kind];
  const lava = kind === 'lava';
  return new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, a: { value: new THREE.Color(a) }, b: { value: new THREE.Color(b) }, c: { value: new THREE.Color(c) } },
    vertexShader: 'varying vec2 vUv;varying float vY;void main(){vUv=uv;vY=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uTime;uniform vec3 a,b,c;varying vec2 vUv;varying float vY;
      vec2 h(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5);}
      float vor(vec2 p){vec2 i=floor(p),f=fract(p);float d1=9.,d2=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=.5+.4*sin(uTime*.8+6.28*h(i+g));float d=length(g+o-f);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}return d2-d1;}
      void main(){float fall=smoothstep(-.35,-.9,vY);vec2 p=vec2(vUv.x*4.2,vUv.y*(2.4-fall*1.6)-uTime*${speed.toFixed(2)}*(1.+fall*2.));
      float v=vor(p);float e=abs(vUv.x-.5)*2.;float line=1.-smoothstep(.02,.2,v);
      vec3 col=mix(a,b,${lava ? 'smoothstep(.45,.05,v)' : '.35+.35*vor(p*.5+3.)+e*.25'});
      col=mix(col,c,line*${lava ? '.75' : '.28'}+smoothstep(.8,1.,e+.12*sin(vUv.y*9.-uTime*2.))*${lava ? '.25' : '.7'}+fall*.25);
      gl_FragColor=vec4(col*${lava ? '1.75' : '1.'},smoothstep(-6.5,-3.5,vY));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
    transparent: true, side: THREE.DoubleSide
  });
}

function riverMesh(path, mat, inside) {
  const pts = [];
  for (let d = 0; d <= path.length; d += 0.3) {
    const q = path.at(d);
    if (inside(q.x, q.z) < 1.012) pts.push([q.x, -0.2, q.z, q.angle]);
  }
  const fall = (end) => {
    const [x, , z, ang] = end ? pts[pts.length - 1] : pts[0];
    const s = end ? 1 : -1;
    const add = [];
    for (let k = 1; k <= 9; k++) {
      const out = Math.sin(Math.min(1, k / 3) * 1.57) * 0.55;
      add.push([x + Math.sin(ang) * out * s, -0.2 - (k / 9) ** 1.6 * 6.4, z + Math.cos(ang) * out * s, ang]);
    }
    end ? pts.push(...add) : pts.unshift(...add.reverse());
  };
  fall(false);
  fall(true);
  const pos = [];
  const uv = [];
  const idx = [];
  let len = 0;
  pts.forEach(([x, y, z, a], i) => {
    if (i) len += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1], z - pts[i - 1][2]);
    const w = 0.86;
    pos.push(x + Math.cos(a) * w, y, z - Math.sin(a) * w, x - Math.cos(a) * w, y, z + Math.sin(a) * w);
    uv.push(0, len, 1, len);
    if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return new THREE.Mesh(g, mat);
}

export function buildMap(scene, map, kit) {
  const T = THEMES[map.theme];
  const rnd = rng(map.id.length * 977 + map.pads.length);
  const root = new THREE.Group();
  scene.add(root);
  const paths = map.paths.map((w) => new Path(w));
  const rivers = map.rivers.map((w) => new Path(w, 2));
  const seed = map.id.charCodeAt(0);
  const pathDist = (x, z) => Math.min(...paths.map((p) => p.closest(x, z).dist));
  const riverDist = (x, z) => Math.min(...rivers.map((p) => p.closest(x, z).dist));
  const padDist = (x, z) => Math.min(...map.pads.map(([a, b]) => Math.hypot(a - x, b - z)));
  const inside = (x, z) => Math.hypot(x, z) / edgeRadius(Math.atan2(z, x), seed);

  const end = paths[0].at(paths[0].length);
  const castlePos = { x: end.x + 1.3, z: end.z };
  const bridges = [];
  for (const p of paths) {
    let best = null;
    for (let d = 0; d < p.length; d += 0.1) {
      const q = p.at(d);
      const r = riverDist(q.x, q.z);
      if (r < 0.12 && (!best || r < best.r)) best = { r, ...q };
      if (best && r > 0.6) {
        if (!bridges.some((b) => Math.hypot(b.x - best.x, b.z - best.z) < 1)) bridges.push(best);
        best = null;
      }
    }
  }
  const terrain = (x, z) => {
    const flat = Math.min(pathDist(x, z) - 0.9, padDist(x, z) - 1.0, Math.hypot(x - castlePos.x, z - castlePos.z) - 1.9);
    const k = smooth(0, 2.2, flat);
    const f = inside(x, z);
    let h = k * ((noise(x * 0.45 + seed, z * 0.45) - 0.35) * 0.55 + smooth(0.62, 0.95, f) * 0.35 * noise(x * 0.3, z * 0.3 + seed));
    h -= smooth(0.93, 1, f) * 0.12;
    return h - (1 - smooth(0.55, 1.05, riverDist(x, z))) * (0.55 + Math.max(0, h));
  };
  const height = (x, z) => {
    for (const b of bridges) {
      const d = Math.hypot(b.x - x, b.z - z);
      if (d < 1.15) return 0.12 + 0.1 * Math.cos(d * 1.5);
    }
    return Math.max(-0.2, terrain(x, z));
  };

  const art = paintGround(map, T, paths, rnd);
  const pos = [];
  const uv = [];
  const idx = [];
  const RINGS = 64;
  const SEG = 200;
  for (let r = 0; r <= RINGS; r++) {
    for (let s = 0; s <= SEG; s++) {
      const th = (s / SEG) * Math.PI * 2;
      const e = edgeRadius(th, seed) * (r / RINGS);
      const x = Math.cos(th) * e;
      const z = Math.sin(th) * e;
      pos.push(x, terrain(x, z), z);
      uv.push(...art.uv(x, z));
      if (r && s) {
        const a = r * (SEG + 1) + s;
        const b = a - SEG - 1;
        idx.push(a, a - 1, b, a - 1, b - 1, b);
      }
    }
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  tg.setIndex(idx);
  tg.computeVertexNormals();
  const ground = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ map: art.map, roughness: 0.95, emissiveMap: art.glow || null, emissive: art.glow ? '#ffffff' : '#000000', emissiveIntensity: 1.8 }));
  ground.receiveShadow = true;
  root.add(ground);

  const cp = [];
  const cc = [];
  const ci = [];
  const LV = 13;
  const strata = T.cliff.map((c) => new THREE.Color(c));
  for (let l = 0; l <= LV; l++) {
    const t = l / LV;
    for (let s = 0; s <= SEG; s++) {
      const th = ((s % SEG) / SEG) * Math.PI * 2;
      const n = noise(Math.cos(th) * 7 + l * 0.7 + seed, Math.sin(th) * 7 + l * 0.35);
      const e = edgeRadius(th, seed) * (l === 0 ? 1 : l === 1 ? 1.012 : (1 - t ** 1.7 * 0.8) * (0.93 + n * 0.1));
      const x = Math.cos(th) * e;
      const z = Math.sin(th) * e;
      const top = l < 2 ? terrain(Math.cos(th) * edgeRadius(th, seed), Math.sin(th) * edgeRadius(th, seed)) : 0;
      cp.push(x, top - (l === 1 ? 0.22 : t * (5.6 + n * 1.6)), z);
      const c = strata[l < 2 ? 0 : 1 + (Math.floor(l * 0.6 + n * 1.4) % 3)].clone().multiplyScalar(0.85 + n * 0.3);
      cc.push(c.r, c.g, c.b);
      if (l && s) {
        const a = l * (SEG + 1) + s;
        const b = a - SEG - 1;
        ci.push(a, a - 1, b, a - 1, b - 1, b);
      }
    }
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
  cg.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
  cg.setIndex(ci);
  cg.computeVertexNormals();
  root.add(new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide })));

  const fluid = fluidMaterial(T.fluid);
  for (const r of rivers) root.add(riverMesh(r, fluid, inside));

  const put = (key, x, z, yaw, s, y = terrain(x, z)) => {
    const o = kit.make(key);
    o.position.set(x, y, z);
    o.rotation.y = yaw;
    o.scale.setScalar(s);
    root.add(o);
    return o;
  };
  for (const b of bridges) put('p_props/bridge', b.x, b.z, b.angle - Math.PI / 2, 1, 0.02);
  const spinners = [];
  for (const [k, x, z, yaw, s] of map.deco) {
    const o = put(`p_props/${k}`, x, z, yaw, s);
    if (o.userData.parts.blades) spinners.push([o.userData.parts.blades, 'z', 0.8]);
  }
  const castle = put('p_castle', castlePos.x, castlePos.z, end.angle + Math.PI, 0.94, 0);
  const flags = [0, 1, 2].map((i) => castle.userData.parts[`flag${i}`]);
  const portals = paths.map((p) => {
    const s = p.at(0);
    const o = put('p_portal', s.x, s.z, s.angle, 1.02, 0);
    spinners.push([o.userData.parts.spin, 'z', 0.7]);
    const swirl = new THREE.Mesh(new THREE.CircleGeometry(0.76, 40), new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, boost: { value: 0 } }, transparent: true, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform float uTime,boost;void main(){float r=length(v),a=atan(v.y,v.x);float s=.5+.5*sin(a*3.+r*9.-uTime*4.);
        vec3 c=mix(vec3(.25,.02,.3),vec3(1.,.16,.3),s*(1.-r*.5));c+=vec3(1.,.6,.5)*pow(1.-r,4.)*1.6;gl_FragColor=vec4(c*(1.+boost),smoothstep(1.,.92,r));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`
    }));
    swirl.position.set(0, 1, 0);
    o.add(swirl);
    return { x: s.x, z: s.z, angle: s.angle, swirl };
  });

  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  const placed = map.deco.map(([, x, z]) => [x, z, 1.5]);
  const free = (x, z, r, big) => inside(x, z) < 0.94 && pathDist(x, z) > 0.95 + r && padDist(x, z) > 0.95 + r && riverDist(x, z) > 0.95 + r * 0.6 &&
    Math.hypot(x - castlePos.x, z - castlePos.z) > 1.9 + r && portals.every((p) => Math.hypot(x - p.x, z - p.z) > 1.4 + r) && placed.every(([a, b, c]) => Math.hypot(a - x, b - z) > (big ? c + r : 0.3));
  const near = T.frosted ? new THREE.Color('#dfeaf6') : null;
  for (const [k, n] of Object.entries(T.scatter)) {
    const big = /tree|pine|blossom/.test(k);
    const list = [];
    for (let t = 0; t < n * 30 && list.length < n; t++) {
      const x = (rnd() * 2 - 1) * A;
      const z = (rnd() * 2 - 1) * B;
      const f = inside(x, z);
      if (big && rnd() > smooth(0.35, 0.85, f) + 0.12) continue;
      const r = big ? 0.42 : 0.12;
      if (!free(x, z, r, big || k === 'rock')) continue;
      const s = (big ? 0.95 : 0.9) * (0.72 + rnd() * 0.55);
      placed.push([x, z, r]);
      list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, terrain(x, z) - 0.03, z), Q.setFromAxisAngle(UP, rnd() * 6.3).clone(), new THREE.Vector3(s, s * (0.9 + rnd() * 0.25), s)));
    }
    if (!list.length) continue;
    const m = kit.instanced(`p_props/${k}`, list, big || k === 'bush' || k === 'flower' ? kit.swayMaterial : kit.material);
    if (near && k !== 'rock') list.forEach((_, i) => m.setColorAt(i, new THREE.Color(1.9, 2.0, 2.15)));
    root.add(m);
  }
  if (T.lantern) {
    const list = [];
    for (const p of paths) {
      for (let d = 2.4, k = 0; d < p.length - 1.5; d += 3.6, k++) {
        const q = p.at(d);
        const s = k % 2 ? 1 : -1;
        const x = q.x + Math.cos(q.angle) * 1.08 * s;
        const z = q.z - Math.sin(q.angle) * 1.08 * s;
        if (padDist(x, z) < 1 || riverDist(x, z) < 1 || pathDist(x, z) < 1 || list.some((l) => Math.hypot(l[0] - x, l[1] - z) < 1.6)) continue;
        list.push([x, z, q.angle + (s > 0 ? Math.PI : 0)]);
      }
    }
    if (list.length) root.add(kit.instanced('p_props/lantern', list.map(([x, z, a]) => new THREE.Matrix4().compose(new THREE.Vector3(x, terrain(x, z), z), Q.setFromAxisAngle(UP, a).clone(), new THREE.Vector3(1, 1, 1)))));
  }

  const blade = new THREE.BufferGeometry();
  const bp = [];
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7;
    const cx = Math.cos(a) * 0.05;
    const cz = Math.sin(a) * 0.05;
    bp.push(cx - 0.018, 0, cz, cx + 0.018, 0, cz, cx + Math.cos(a) * 0.05, 0.15 + (k % 2) * 0.05, cz + Math.sin(a) * 0.05);
  }
  blade.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  blade.setAttribute('normal', new THREE.Float32BufferAttribute(bp.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const gm = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  gm.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x+=sin(uTime*2.2+instanceMatrix[3][0]*1.3+instanceMatrix[3][2])*position.y*.35;');
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
  };
  const spots = [];
  for (let t = 0; t < T.grassN * 3 && spots.length < T.grassN; t++) {
    const x = (rnd() * 2 - 1) * A;
    const z = (rnd() * 2 - 1) * B;
    if (inside(x, z) < 0.985 && pathDist(x, z) > 0.92 && padDist(x, z) > 0.86 && riverDist(x, z) > 0.95 && noise(x * 0.9, z * 0.9) > 0.3) spots.push([x, z]);
  }
  const grass = new THREE.InstancedMesh(blade, gm, spots.length);
  const c0 = new THREE.Color(T.grass[0]);
  const c1 = new THREE.Color(T.grass[1]);
  spots.forEach(([x, z], i) => {
    const s = 0.7 + rnd() * 0.8;
    grass.setMatrixAt(i, M.compose(new THREE.Vector3(x, terrain(x, z) - 0.01, z), Q.setFromAxisAngle(UP, rnd() * 6.3), new THREE.Vector3(s, s, s)));
    grass.setColorAt(i, c0.clone().lerp(c1, rnd()));
  });
  grass.receiveShadow = true;
  root.add(grass);

  const pads = map.pads.map(([x, z], i) => {
    const mesh = put('p_props/pad', x, z, i, 0.92, 0.01);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.5, 12), new THREE.MeshBasicMaterial());
    hit.position.set(x, 0.2, z);
    hit.visible = false;
    hit.userData.pad = i;
    hit.updateMatrixWorld();
    root.add(hit);
    return { i, x, z, mesh, hit, tower: null };
  });

  const sky = new THREE.Mesh(new THREE.SphereGeometry(110, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: new THREE.Color(T.sky[0]) }, b: { value: new THREE.Color(T.sky[1]) }, c: { value: new THREE.Color(T.sky[2]) }, sun: { value: new THREE.Vector3(...T.sun[2]).normalize() }, sc: { value: new THREE.Color(T.sun[0]) } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 a,b,c,sun,sc;void main(){vec3 n=normalize(d);float y=n.y;vec3 k=mix(c,b,smoothstep(-.35,.02,y));k=mix(k,a,smoothstep(0.,.6,y));k+=sc*pow(max(dot(n,sun),0.),24.)*.35;gl_FragColor=vec4(k,1.);
      #include <colorspace_fragment>
      }`
  }));
  root.add(sky);

  const puff = new THREE.IcosahedronGeometry(1, 3);
  const clouds = new THREE.InstancedMesh(puff, new THREE.MeshLambertMaterial({ color: map.theme === 'forge' ? '#8b7283' : '#ffffff', emissive: map.theme === 'forge' ? '#4a2c40' : '#8fb4cc', emissiveIntensity: 0.55 }), 150);
  const cloudSet = [];
  for (let i = 0; i < 25; i++) {
    const a = (i / 25) * 6.283 + rnd() * 0.2;
    const R = 19 + rnd() * 26;
    cloudSet.push({ a, R, y: -9 + rnd() * 5.5, s: 0.9 + rnd() * 1.4, v: 0.006 + rnd() * 0.01, p: Array.from({ length: 6 }, (_, k) => [(k - 2.5) * 0.85, rnd() * 0.5, (rnd() - 0.5) * 0.9, 0.65 + rnd() * 0.65]) });
  }
  root.add(clouds);
  const isles = [];
  for (let i = 0; i < 7; i++) {
    const a = 0.45 + i * 0.9;
    const R = 25 + rnd() * 12;
    const g = new THREE.Group();
    const s = 1.3 + rnd() * 1.6;
    const cone = new THREE.ConeGeometry(s, s * 1.9, 9, 4);
    const cap = new THREE.CylinderGeometry(s * 1.03, s * 0.98, 0.3, 9);
    const cm = new THREE.Mesh(cone, new THREE.MeshStandardMaterial({ color: T.cliff[1], flatShading: true, roughness: 1 }));
    cm.rotation.x = Math.PI;
    cm.position.y = -s * 0.95;
    const tm = new THREE.Mesh(cap, new THREE.MeshStandardMaterial({ color: T.ground[0], roughness: 1, flatShading: true }));
    g.add(cm, tm);
    const k = Object.keys(T.scatter)[i % 2];
    for (let j = 0; j < 3; j++) {
      const o = kit.make(`p_props/${k}`);
      o.position.set((rnd() - 0.5) * s, 0.12, (rnd() - 0.5) * s);
      o.scale.setScalar(1.1 + rnd() * 0.5);
      g.add(o);
    }
    g.position.set(Math.cos(a) * R, -11 + rnd() * 5, Math.sin(a) * R * 0.85);
    root.add(g);
    isles.push([g, g.position.y, rnd() * 6]);
  }

  const [ac, an, mode] = T.ambient;
  const ap = new Float32Array(an * 3).map((_, i) => (i % 3 === 1 ? rnd() * 9 : (rnd() * 2 - 1) * (i % 3 ? B : A)));
  const ag = new THREE.BufferGeometry();
  ag.setAttribute('position', new THREE.BufferAttribute(ap, 3));
  const ambient = new THREE.Points(ag, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: mode === 'fall' ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { uTime: shared.uTime, col: { value: new THREE.Color(ac) }, px: { value: 1 } },
    vertexShader: `uniform float uTime,px;varying float al;void main(){vec3 p=position;float r=fract(p.x*7.3+p.z*3.1);
      p.y=mod(p.y+uTime*${{ fall: '-.7', rise: '.8', float: '.12' }[mode]}*(.6+r),9.);p.x+=sin(uTime*.6+r*20.)*.6;p.z+=cos(uTime*.5+r*30.)*.5;
      al=${mode === 'fall' ? '.9' : '(.45+.55*sin(uTime*(1.+r*2.)+r*40.))'}*smoothstep(0.,.8,p.y)*smoothstep(9.,7.,p.y);
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=px*(${mode === 'float' ? '46.' : '62.'}*(.6+r*.7))/-mv.z;}`,
    fragmentShader: 'uniform vec3 col;varying float al;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(col*1.4,al*smoothstep(1.,.2,d));}'
  }));
  ambient.frustumCulled = false;
  root.add(ambient);

  const hemi = new THREE.HemisphereLight(T.hemi[0], T.hemi[1], T.hemi[2]);
  const sun = new THREE.DirectionalLight(T.sun[0], T.sun[1]);
  sun.position.set(...T.sun[2]);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -15.5, right: 15.5, top: 13, bottom: -13, near: 1, far: 45 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  root.add(hemi, sun);
  scene.fog = new THREE.Fog(T.fog, 46, 130);
  scene.environmentIntensity = T.env;
  shared.uRim.value.setRGB(...T.rim).multiplyScalar(0.55);

  return {
    def: map, theme: T, root, paths, pads, portals, castle, castlePos, height, inside, sun,
    update(dt) {
      const t = shared.uTime.value;
      for (const [o, ax, v] of spinners) o.rotation[ax] += v * dt;
      flags.forEach((f, i) => { f.rotation.y = Math.sin(t * 2.4 + i) * 0.35; });
      let n = 0;
      for (const c of cloudSet) {
        c.a += c.v * dt;
        for (const [x, y, z, r] of c.p) clouds.setMatrixAt(n++, M.makeScale(r * c.s, r * c.s * 0.72, r * c.s).setPosition(Math.cos(c.a) * c.R + x * c.s, c.y + y * c.s, Math.sin(c.a) * c.R * 0.85 + z * c.s));
      }
      clouds.instanceMatrix.needsUpdate = true;
      for (const [g, y, p] of isles) g.position.y = y + Math.sin(t * 0.5 + p) * 0.3;
      for (const p of portals) p.swirl.material.uniforms.boost.value *= 1 - Math.min(1, dt * 3);
      for (const p of pads) p.mesh.position.y = 0.01 + (p.hover && !p.tower ? 0.08 : 0);
    },
    dispose() {
      scene.remove(root);
      const own = new Set(Object.values(kit.nodes).flatMap((k) => { const l = []; k.traverse((o) => o.geometry && l.push(o.geometry)); return l; }));
      root.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        if (o.geometry && !own.has(o.geometry)) o.geometry.dispose();
        if (o.material && o.material !== kit.material && o.material !== kit.swayMaterial) o.material.dispose();
      });
      art.map.dispose();
      art.glow?.dispose();
      sun.shadow.map?.dispose();
    }
  };
}
