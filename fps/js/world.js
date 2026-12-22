import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { Physics } from './physics.js';
import { buildSurfaces, canvasTex, facade, radial, seeded } from './textures.js';

const BOUNDS = { minX: -34, maxX: 34, minZ: -62, maxZ: 62 };

export const TERMINALS = [[-22, 0, 4], [21, 0, -1], [-6, 0, -14.5]];
export const SPAWNS = {
  dock: [[-14, 24], [0, 23.5], [14, 24], [-27, 28], [27, 28], [-27, 42], [27, 43]],
  yard: [[-28, 15], [28, 15], [-29, -5], [29, -13], [0, -17], [-14, -17], [15, -17], [8, 3]],
  boss: [[-27, -30], [27, -30], [-27, -55], [27, -55], [0, -57]]
};
export const SUPPLIES = [[-5, 52], [23, 34], [-28, 9], [27, 8], [3, -10], [-16, -26], [16, -26], [-24, -44], [24, -44]];

export class World {
  constructor(scene, quality) {
    this.scene = scene;
    this.q = quality;
    this.phys = new Physics(BOUNDS);
    this.tex = buildSurfaces();
    this.batches = {};
    this.time = 0;
    this.flash = 0;
    this.nextLightning = 7;
    this.gates = [];
    this.spin = [];
    this.uniforms = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() } };
    this.buildMaterials();
    this.buildSky();
    this.buildGround();
    this.buildLayout();
    this.buildLights();
    this.flushBatches();
    this.buildRain();
    this.phys.bake();
  }

  buildMaterials() {
    const std = (s, o = {}) => new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, vertexColors: true, ...o });
    const T = this.tex;
    const f1 = facade(3, '#3a4047');
    const f2 = facade(9, '#4a413a');
    this.mats = {
      concrete: std(T.concrete, { metalness: 0 }),
      container: std(T.corrugated, { metalness: 0.35, normalScale: new THREE.Vector2(1.6, 1.6) }),
      metal: std(T.metal, { metalness: 0.75, roughness: 0.75 }),
      facadeA: new THREE.MeshStandardMaterial({ map: f1.map, emissiveMap: f1.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.25, roughness: 0.55, vertexColors: true }),
      facadeB: new THREE.MeshStandardMaterial({ map: f2.map, emissiveMap: f2.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.25, roughness: 0.6, vertexColors: true }),
      glowWarm: new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.6, 1.5) }),
      glowCyan: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 3.6, 5) }),
      glowRed: new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.5, 0.25) })
    };
    this.tile = { concrete: 3.2, container: 2.4, metal: 2, facadeA: 1, facadeB: 1 };
  }

  geo(mat, geometry, x, y, z, color = 0xffffff, rot) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
    g.translate(x, y, z);
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    (this.batches[mat] ||= []).push(g);
  }

  box(mat, x, y, z, w, h, d, color, solid = true) {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv;
    const facadeMat = mat.startsWith('facade');
    const tx = facadeMat ? 22 : this.tile[mat] || 2;
    const ty = facadeMat ? 19 : tx;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) {
      const [su, sv] = facadeMat && (f === 2 || f === 3) ? [0.01, 0.01] : [dims[f][0] / tx, dims[f][1] / ty];
      for (let i = 0; i < 4; i++) uv.setXY(f * 4 + i, uv.getX(f * 4 + i) * su + (facadeMat ? x * 0.13 : 0), uv.getY(f * 4 + i) * sv);
    }
    this.geo(mat, g, x, y + h / 2, z, color);
    return solid ? this.phys.add(x, y, z, w, h, d, mat) : null;
  }

  cyl(mat, x, y, z, r, h, color, rot, seg = 14) {
    this.geo(mat, new THREE.CylinderGeometry(r, r, h, seg), x, y, z, color, rot);
  }

  flushBatches() {
    for (const [name, list] of Object.entries(this.batches)) {
      const m = new THREE.Mesh(mergeGeometries(list), this.mats[name]);
      const glow = name.startsWith('glow');
      m.castShadow = !glow;
      m.receiveShadow = !glow;
      m.matrixAutoUpdate = false;
      this.scene.add(m);
    }
    this.batches = {};
  }

  buildSky() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTime: this.uniforms.uTime, uFlash: { value: 0 }, tNoise: { value: this.tex.puddles } },
      vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float uTime,uFlash; uniform sampler2D tNoise; varying vec3 vP;
        void main(){ vec3 d=normalize(vP); float h=max(d.y,0.);
          vec2 p=d.xz/(h+.22);
          float n=texture2D(tNoise,p*.09+uTime*.0016).r*.6+texture2D(tNoise,p*.23-uTime*.003).g*.4;
          float c=smoothstep(.36,.72,n);
          vec3 low=vec3(.115,.085,.075), mid=vec3(.028,.043,.066), top=vec3(.008,.013,.024);
          vec3 col=mix(low,mid,smoothstep(0.,.22,h)); col=mix(col,top,smoothstep(.2,.8,h));
          col+=vec3(.045,.06,.085)*c*(1.-h*.5);
          float moon=max(dot(d,normalize(vec3(-.45,.52,-.72))),0.);
          col+=vec3(.55,.7,1.)*(pow(moon,900.)*5.*(1.-c*.7)+pow(moon,26.)*.16);
          col+=vec3(.6,.72,1.)*uFlash*(.25+c*1.3)*(.35+h);
          gl_FragColor=vec4(col,1.); }`
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), this.skyMat);
    this.sky.userData.noAO = true;
    this.scene.add(this.sky);
    this.scene.fog = new THREE.FogExp2(0x141b25, 0.0135);

    const r = seeded(99);
    const list = [];
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * Math.PI * 2 + r() * 0.05;
      const dist = 105 + r() * 90;
      const w = 10 + r() * 15;
      const h = 14 + Math.pow(r(), 2) * 68;
      const g = new THREE.BoxGeometry(w, h, w);
      const uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (w / 24) + r() * 0.001 + i * 0.125, uv.getY(k) * (h / 22));
      g.rotateY(-a);
      g.translate(Math.cos(a) * dist, h / 2 - 2, Math.sin(a) * dist);
      list.push(g);
    }
    const f = facade(21, '#0b0e13');
    const city = new THREE.Mesh(mergeGeometries(list), new THREE.MeshBasicMaterial({ map: f.emissiveMap, color: new THREE.Color(0.9, 0.85, 0.8), fog: false, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    const silhouette = new THREE.Mesh(city.geometry, new THREE.MeshBasicMaterial({ color: 0x0a0e15, fog: false }));
    this.scene.add(silhouette, city);
  }

  buildGround() {
    const t = this.tex.asphalt;
    const g = new THREE.PlaneGeometry(160, 220);
    g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 40, uv.getY(i) * 55);
    this.ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, normalScale: new THREE.Vector2(0.9, 0.9), metalness: 0 }));
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    if (this.q.reflect > 0) {
      const plane = new Reflector(new THREE.PlaneGeometry(68, 124), {
        textureWidth: Math.round(window.innerWidth * this.q.reflect), textureHeight: Math.round(window.innerHeight * this.q.reflect), clipBias: 0.002, multisample: 0,
        shader: {
          name: 'WetGround',
          uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tNoise: { value: null }, uTime: { value: 0 }, uCam: { value: new THREE.Vector3() } },
          vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv=textureMatrix*vec4(position,1.); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
          fragmentShader: `uniform sampler2D tDiffuse,tNoise; uniform float uTime; uniform vec3 uCam; varying vec4 vUv; varying vec3 vW;
            vec2 ripple(vec2 p,float t){ vec2 c=floor(p); vec2 o=vec2(0.);
              for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ vec2 g=c+vec2(float(i),float(j));
                vec2 h=fract(sin(vec2(dot(g,vec2(127.1,311.7)),dot(g,vec2(269.5,183.3))))*43758.5453);
                float k=fract(t+h.x); vec2 d=p-g-h; float l=length(d);
                o+=normalize(d+1e-4)*sin((l-k)*34.)*smoothstep(.1,0.,abs(l-k))*(1.-k)*(1.-k); }
              return o; }
            void main(){
              float a=texture2D(tNoise,vW.xz*.021).r; float b=texture2D(tNoise,vW.xz*.09+.37).g; float f=texture2D(tNoise,vW.xz*.7).b;
              float pud=smoothstep(.47,.58,a*.68+b*.32);
              vec3 v=uCam-vW; float dist=length(v); float fr=pow(1.-clamp(v.y/dist,0.,1.),3.);
              vec2 rp=ripple(vW.xz*1.7,uTime*1.1)*.012*smoothstep(26.,4.,dist);
              vec2 n=(vec2(f,b)-.5)*mix(.11,.006,pud)+rp*pud;
              vec2 uv=vUv.xy/vUv.w+n;
              vec3 c=texture2D(tDiffuse,uv).rgb;
              if(pud<.6) c=(c+texture2D(tDiffuse,uv+vec2(.004,.011)).rgb+texture2D(tDiffuse,uv+vec2(-.005,-.009)).rgb+texture2D(tDiffuse,uv+vec2(.002,.022)).rgb)*.25;
              c=min(c,vec3(5.));
              float k=mix(.05+.3*fr,.24+.72*fr,pud)*exp(-dist*.014);
              gl_FragColor=vec4(c*k,1.); }`
        }
      });
      plane.rotation.x = -Math.PI / 2;
      plane.position.y = 0.012;
      Object.assign(plane.material, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      plane.material.uniforms.tNoise.value = this.tex.puddles;
      const render = plane.onBeforeRender;
      plane.onBeforeRender = (r, s, c) => {
        if (this.reflected || !c.userData.main) return;
        this.reflected = true;
        render.call(plane, r, s, c);
      };
      plane.userData.noAO = true;
      this.reflector = plane;
      this.scene.add(plane);
    }
  }

  container(x, z, rot, color, y = 0, long = 6.2) {
    const [w, d] = rot ? [2.5, long] : [long, 2.5];
    this.box('container', x, y, z, w, 2.6, d, color);
    const dark = new THREE.Color(color).multiplyScalar(0.4);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) this.box('metal', x + sx * (w / 2 - 0.06), y, z + sz * (d / 2 - 0.06), 0.18, 2.64, 0.18, dark, false);
    }
    for (const sy of [0, 2.48]) {
      for (const s of [-1, 1]) {
        this.box('metal', x, y + sy, z + s * (d / 2 - 0.03), w, 0.16, 0.12, dark, false);
        this.box('metal', x + s * (w / 2 - 0.03), y + sy, z, 0.12, 0.16, d, dark, false);
      }
    }
    for (const s of [-0.75, -0.3, 0.3, 0.75]) {
      if (rot) this.cyl('metal', x + s, y + 1.3, z + d / 2 + 0.05, 0.025, 2.3, 0x9aa3ab);
      else this.cyl('metal', x + w / 2 + 0.05, y + 1.3, z + s, 0.025, 2.3, 0x9aa3ab);
    }
  }

  crate(x, z, s = 1, y = 0, color = 0x59645a) {
    this.box('metal', x, y, z, s, s, s, color);
    const e = 0.08;
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        this.box('metal', x + a * s / 2, y, z + b * s / 2, e, s + 0.02, e, 0x2b2f33, false);
        this.box('metal', x, y + (a > 0 ? s - e / 2 : 0), z + b * s / 2, s, e, e, 0x2b2f33, false);
        this.box('metal', x + b * s / 2, y + (a > 0 ? s - e / 2 : 0), z, e, e, s, 0x2b2f33, false);
      }
    }
    this.box('glowCyan', x - s * 0.25, y + s * 0.72, z + s / 2 + 0.012, s * 0.22, 0.025, 0.01, 0xffffff, false);
  }

  barrier(x, z, rot) {
    const [w, d] = rot ? [0.55, 2.6] : [2.6, 0.55];
    this.box('concrete', x, 0, z, w, 0.35, d, 0xb0b0ac);
    this.box('concrete', x, 0.35, z, rot ? 0.32 : w, 0.7, rot ? d : 0.32, 0xc4c4c0);
    for (let i = 0; i < 4; i++) {
      const o = (i - 1.5) * 0.62;
      this.box('metal', x + (rot ? 0 : o), 0.72, z + (rot ? o : 0), rot ? 0.34 : 0.3, 0.16, rot ? 0.3 : 0.34, i % 2 ? 0x1c1c1c : 0xe08a1a, false);
    }
  }

  barrel(x, z, color) {
    this.cyl('metal', x, 0.48, z, 0.31, 0.96, color, null, 20);
    for (const y of [0.05, 0.33, 0.63, 0.92]) this.cyl('metal', x, y, z, 0.33, 0.04, color, null, 20);
    this.phys.add(x, 0, z, 0.56, 0.96, 0.56, 'metal');
  }

  sign(text, x, y, z, w, h, ry, css, boost = 2.6) {
    const t = canvasTex(1024, Math.round((1024 * h) / w), (g, cw, ch) => {
      g.clearRect(0, 0, cw, ch);
      g.font = `900 ${ch * 0.62}px "Microsoft JhengHei","Noto Sans TC",sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.strokeStyle = css;
      g.lineWidth = 7;
      g.strokeRect(14, 14, cw - 28, ch - 28);
      g.fillStyle = css;
      g.fillText(text, cw / 2, ch / 2 + 6, cw - 70);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(boost, boost, boost), transparent: true, depthWrite: false }));
    const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, h + 0.2, 0.12), new THREE.MeshStandardMaterial({ color: 0x0a0c0f, roughness: 0.4, metalness: 0.6 }));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    back.position.set(x - Math.sin(ry) * 0.09, y, z - Math.cos(ry) * 0.09);
    back.rotation.y = ry;
    m.userData.noAO = true;
    this.scene.add(back, m);
    return m;
  }

  decalFloor(draw, x, z, w, d, opacity = 0.7) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: canvasTex(512, Math.round((512 * d) / w), draw), transparent: true, opacity, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.006, z);
    m.receiveShadow = true;
    m.userData.noAO = true;
    this.scene.add(m);
  }

  buildLayout() {
    const C = { rust: 0x9a4a2c, blue: 0x2f5d86, green: 0x3f6b52, grey: 0x7c858c, yellow: 0xb8842e, white: 0xb9bdbd };
    const wall = (x, z, w, d, h, m, c = 0xffffff) => {
      this.box(m, x, 0, z, w, h, d, c);
      this.box('concrete', x, h, z, w + 0.5, 0.45, d + 0.5, 0x6d7072, false);
      this.box('concrete', x, 0, z, w + 0.24, 1.1, d + 0.24, 0x585c60, false);
    };
    wall(-37, 44, 6, 40, 13, 'facadeA');
    wall(37, 44, 6, 40, 16, 'facadeB');
    wall(-37, 2, 6, 44, 17, 'facadeB');
    wall(37, 2, 6, 44, 12, 'facadeA');
    wall(-37, -42, 6, 44, 11, 'facadeA');
    wall(37, -42, 6, 44, 14, 'facadeB');
    wall(0, 65, 80, 6, 11, 'facadeA');
    wall(0, -65, 80, 6, 9, 'facadeB');

    for (const [z, label] of [[20, '內區閘門'], [-20, '停機坪']]) {
      for (const s of [-1, 1]) {
        this.box('concrete', s * 19.5, 0, z, 29, 5.2, 1.1, 0xa5a7a6);
        this.box('metal', s * 19.5, 5.2, z, 29, 0.12, 1.3, 0x3a4046, false);
        this.box('metal', s * 4.6, 0, z, 0.9, 6.2, 1.7, 0x3a4046);
        this.box('glowRed', s * 4.6, 5.6, z + 0.87, 0.5, 0.12, 0.03, 0xffffff, false);
        this.box('glowRed', s * 4.6, 5.6, z - 0.87, 0.5, 0.12, 0.03, 0xffffff, false);
        for (let i = 0; i < 6; i++) this.box('concrete', s * (7 + i * 5), 0, z, 0.6, 5.2, 1.6, 0x83878a, false);
      }
      this.box('metal', 0, 5.6, z, 10, 0.9, 1.5, 0x3a4046, false);
      this.sign(label, 0, 6.05, z + 0.86, 4.2, 0.75, 0, '#ffb14a', 1.8);
      const door = new THREE.Group();
      const dm = this.mats.metal.clone();
      dm.vertexColors = false;
      dm.color.set(0x59626b);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(8.4, 5.6, 0.5), dm);
      slab.position.y = 2.8;
      slab.castShadow = slab.receiveShadow = true;
      door.add(slab);
      for (let i = 0; i < 7; i++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(8.3, 0.14, 0.62), dm);
        bar.position.y = 0.5 + i * 0.78;
        door.add(bar);
      }
      const strip = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.1, 0.66), this.mats.glowRed);
      strip.position.y = 2.45;
      door.add(strip);
      door.position.z = z;
      this.scene.add(door);
      this.gates.push({ door, strip, box: this.phys.add(0, 0, z, 8.4, 5.6, 0.7, 'metal'), open: false, z });
    }

    this.container(-13, 46, false, C.rust);
    this.container(-13, 46, false, C.blue, 2.6);
    this.container(13, 47, false, C.green);
    this.container(-24, 36, true, C.blue);
    this.container(-24, 36, true, C.white, 2.6);
    this.container(24, 38, true, C.yellow);
    this.container(24.2, 38, true, C.rust, 2.6);
    this.container(-8, 32, true, C.grey);
    this.container(8.5, 34, true, C.rust);
    this.container(8.5, 34, true, C.green, 2.6);
    this.container(18, 27.5, false, C.blue);
    this.container(-18, 27, false, C.yellow);
    this.crate(3, 45, 1.1);
    this.crate(4.2, 45.2, 1.1);
    this.crate(3.5, 45.1, 0.9, 1.1);
    this.crate(-4, 38, 1.2);
    this.crate(-14.5, 38, 1.1);
    this.crate(15, 34, 1.2);
    this.barrier(0, 40);
    this.barrier(-3.4, 28);
    this.barrier(4, 27.5);
    this.barrier(-18, 41, true);
    this.barrier(18, 41);
    [[-10.5, 49, 0x8c2f22], [-9.7, 49.4, 0x31506d], [21, 45, 0x8c2f22], [12, 30.5, 0x7a6a28], [-21, 31.5, 0x31506d]].forEach(([x, z, c]) => this.barrel(x, z, c));

    wall(-15.5, 9, 7, 6, 4.2, 'concrete', 0x9fa3a5);
    wall(14, 8, 8, 5, 4.4, 'concrete', 0xa39c93);
    wall(13, -10, 6, 7, 4, 'concrete', 0x9fa3a5);
    wall(-19, -10, 7, 5, 4.3, 'concrete', 0xa39c93);
    for (const [x, z, w] of [[-15.5, 9, 7], [14, 8, 8], [13, -10, 6], [-19, -10, 7]]) {
      this.box('metal', x + 1, 4.6, z, 1.8, 1, 1.4, 0x737c84, false);
      this.box('metal', x - 1.6, 4.6, z + 0.6, 1, 0.7, 1, 0x5c646b, false);
      this.cyl('metal', x + w / 2 + 0.14, 2.2, z - 1, 0.08, 4.4, 0x6e4a35);
      this.cyl('metal', x + w / 2 + 0.14, 2.2, z - 0.7, 0.05, 4.4, 0x50575d);
    }
    this.crate(-5, 9, 1.2);
    this.crate(-3.7, 9.2, 1.2);
    this.crate(5.5, 5, 1.1);
    this.crate(-9, -2, 1.2);
    this.crate(-10.3, -2.1, 1.2);
    this.crate(-9.6, -2, 1, 1.2);
    this.crate(23, -7, 1.2);
    this.crate(4, -13, 1.2);
    this.barrier(0, 3);
    this.barrier(-25, -1);
    this.barrier(8, -3, true);
    this.barrier(18, 1, true);
    this.barrier(-13, -15);
    this.barrier(1.5, -7);
    this.container(26, 6, true, C.green);
    this.container(-27, -14, true, C.rust, 0, 5);
    [[-11.3, 11.5, 0x8c2f22], [9.4, 10, 0x31506d], [9.4, -13, 0x7a6a28], [24, -3.5, 0x8c2f22]].forEach(([x, z, c]) => this.barrel(x, z, c));

    for (const [x, z] of [[-14, -34], [14, -34], [-14, -50], [14, -50]]) {
      this.box('concrete', x, 0, z, 2.2, 5.5, 2.2, 0x9b9d9d);
      this.box('metal', x, 5.5, z, 2.6, 0.3, 2.6, 0x3a4046, false);
      this.box('glowCyan', x, 3.4, z + 1.11, 0.12, 2.4, 0.03, 0xffffff, false);
      this.box('glowCyan', x, 3.4, z - 1.11, 0.12, 2.4, 0.03, 0xffffff, false);
    }
    this.barrier(-7, -28);
    this.barrier(7, -28);
    this.barrier(-24, -36, true);
    this.barrier(24, -36, true);
    this.crate(-22, -50, 1.3);
    this.crate(22, -50, 1.3);
    this.container(-27, -26, false, C.blue);
    this.container(27, -26, false, C.grey);

    this.decalFloor((g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.strokeStyle = '#e8b23a';
      g.lineWidth = 16;
      g.beginPath();
      g.arc(w / 2, h / 2, w * 0.45, 0, 7);
      g.stroke();
      g.fillStyle = '#dfe3e4';
      g.beginPath();
      g.ellipse(w / 2, h * 0.62, w * 0.15, h * 0.12, 0, 0, 7);
      [[0.31, 0.45], [0.42, 0.33], [0.58, 0.33], [0.69, 0.45]].forEach(([x, y]) => { g.moveTo(w * x, h * y); g.ellipse(w * x, h * y, w * 0.052, h * 0.075, 0, 0, 7); });
      g.fill();
    }, 0, -42, 20, 20);
    for (const z of [50, 30, 10, -10]) {
      this.decalFloor((g, w, h) => {
        g.clearRect(0, 0, w, h);
        g.fillStyle = '#c9cdce';
        for (let i = 0; i < 6; i++) g.fillRect(w * 0.44, (i * h) / 6, w * 0.12, h / 11);
      }, 0, z, 1.6, 14, 0.42);
    }

    this.sign('華醫七號港', -33.85, 9, 40, 9, 1.9, Math.PI / 2, '#59e1ff', 2.4);
    this.sign('毛孩生技', 33.85, 10.5, 42, 7.5, 1.9, -Math.PI / 2, '#ff5fae', 2.4);
    this.sign('汪汪物流', -33.85, 8.6, 3, 8, 2, Math.PI / 2, '#ffab42', 2.4);
    this.sign('HUAYI K9', 33.85, 7.6, -3, 7, 1.7, -Math.PI / 2, '#59e1ff', 2.4);
    this.sign('24H 毛孩醫院', -11.9, 3.1, 9, 3.6, 0.7, Math.PI / 2, '#7dffb0', 2);
    this.sign('罐頭拉麵', 9.9, 3.1, 8, 3.2, 0.75, -Math.PI / 2, '#ff6a4a', 2.2);

    this.terminals = TERMINALS.map(([x, , z], i) => this.buildTerminal(x, z, i));
    this.supplies = SUPPLIES.map(([x, z]) => this.buildSupply(x, z));
  }

  buildTerminal(x, z, i) {
    this.box('concrete', x, 0, z, 1.9, 0.22, 1.9, 0x8d9194);
    this.box('metal', x, 0.22, z, 1.1, 1.05, 0.7, 0x4a525a);
    this.cyl('metal', x, 3.2, z - 0.15, 0.09, 4.4, 0x9aa3ab);
    const g = new THREE.Group();
    const color = new THREE.Color(5, 0.6, 0.3);
    const mat = new THREE.MeshBasicMaterial({ color });
    const dish = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 10, 40), mat);
    const dish2 = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 10, 32), mat);
    dish.position.y = dish2.position.y = 5.3;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.42), mat);
    screen.position.set(0, 1.42, 0.2);
    screen.rotation.x = -0.6;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 60, 16, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.06, 0.03), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.position.y = 35;
    beam.userData.noAO = true;
    g.add(dish, dish2, screen, beam);
    g.position.set(x, 0, z);
    this.scene.add(g);
    this.spin.push([dish, 1], [dish2, -1.7]);
    return { i, pos: new THREE.Vector3(x, 1.2, z), group: g, mat, beam, done: false, progress: 0 };
  }

  setTerminal(t, done) {
    t.done = done;
    t.progress = done ? 1 : 0;
    t.mat.color.setRGB(...(done ? [0.6, 4, 2] : [5, 0.6, 0.3]));
    t.beam.material.color.setRGB(...(done ? [0.05, 0.4, 0.2] : [0.5, 0.06, 0.03]));
  }

  buildSupply(x, z) {
    this.crate(x, z, 0.8, 0, 0x7d5a26);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.5) }));
    m.position.set(x, 0.83, z);
    this.scene.add(m);
    return { pos: new THREE.Vector3(x, 0.8, z), lamp: m, cooldown: 0 };
  }

  buildLights() {
    this.hemi = new THREE.HemisphereLight(0x6f8fb8, 0x3a2e26, 1.25);
    this.scene.add(this.hemi);
    this.moon = new THREE.DirectionalLight(0x9dbcff, 1.5);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(this.q.shadow, this.q.shadow);
    Object.assign(this.moon.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 110 });
    this.moon.shadow.bias = -0.0004;
    this.moon.shadow.normalBias = 0.05;
    this.scene.add(this.moon, this.moon.target);

    const coneTex = radial([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']]);
    this.glowTex = coneTex;
    const lamps = [
      [-6, 50, 0xffa04d], [7, 41, 0xffa04d], [-14, 33, 0x6fc4ff], [14, 24, 0xffa04d], [-6, 14, 0xffa04d], [7, 1, 0x6fc4ff],
      [-14, -5, 0xffa04d], [22, -12, 0xffa04d], [-9, -26, 0x6fc4ff], [9, -26, 0x6fc4ff], [-20, -42, 0xff5a3c], [20, -42, 0xff5a3c]
    ];
    this.lamps = lamps.map(([x, z, c]) => {
      const col = new THREE.Color(c);
      this.cyl('metal', x, 3.1, z, 0.08, 6.2, 0x3b4147);
      this.box('metal', x, 0, z, 0.36, 0.5, 0.36, 0x3b4147);
      const dir = x > 0 ? -1 : 1;
      this.box('metal', x + dir * 0.7, 6.1, z, 1.7, 0.1, 0.14, 0x3b4147, false);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.26), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(9) }));
      bulb.position.set(x + dir * 1.3, 6.05, z);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 3.1, 6, 36, 1, true), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { c: { value: col }, tNoise: { value: this.tex.puddles }, uTime: this.uniforms.uTime },
        vertexShader: 'varying float vH; varying vec3 vN,vV,vP; void main(){ vH=uv.y; vP=position; vec4 m=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-m.xyz; gl_Position=projectionMatrix*m; }',
        fragmentShader: `uniform vec3 c; uniform sampler2D tNoise; uniform float uTime; varying float vH; varying vec3 vN,vV,vP;
          void main(){ float f=pow(clamp(abs(dot(normalize(vN),normalize(vV))),0.,1.),2.4); float n=texture2D(tNoise,vec2(vP.x*.07+vP.z*.05+uTime*.012,vP.y*.06+uTime*.03)).g;
          float near=smoothstep(.4,3.5,length(vV)); gl_FragColor=vec4(c*f*pow(clamp(vH,0.,1.),1.7)*(.18+n*.5)*.55*near,1.); }`
      }));
      cone.position.set(x + dir * 1.3, 3.05, z);
      cone.userData.noAO = true;
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: coneTex, color: col.clone().multiplyScalar(1.1), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      halo.position.copy(bulb.position);
      halo.scale.setScalar(2.6);
      halo.userData.noAO = true;
      this.scene.add(bulb, cone, halo);
      return { pos: bulb.position, color: col };
    });
    this.spots = Array.from({ length: this.q.lamps }, () => {
      const s = new THREE.SpotLight(0xffffff, 0, 24, 0.72, 0.7, 1.5);
      this.scene.add(s, s.target);
      return s;
    });
    this.neonSpots = { '-1': [[-31, 7, 40, 0x35cfff], [-31, 7, 3, 0xffa03a], [-20, 5, -42, 0xff5a3c]], 1: [[31, 8, 42, 0xff4f9f], [31, 6, -3, 0x35cfff], [20, 5, -42, 0xff5a3c]] };
    this.neons = [-1, 1].map((side) => {
      const l = new THREE.PointLight(0xffffff, 90, 26, 1.6);
      l.userData.side = side;
      this.scene.add(l);
      return l;
    });
  }

  buildRain() {
    const n = this.q.rain;
    const seg = new Float32Array(n * 6);
    const top = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const x = Math.random() * 30;
      const y = Math.random() * 16;
      const z = Math.random() * 30;
      seg.set([x, y, z, x, y, z], i * 6);
      top[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(seg, 3));
    g.setAttribute('top', new THREE.BufferAttribute(top, 1));
    this.rainMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { ...this.uniforms, uFlash: this.skyMat.uniforms.uFlash },
      vertexShader: `attribute float top; uniform float uTime; uniform vec3 uCam; varying float vA;
        void main(){ vec3 B=vec3(30.,16.,30.); vec3 p=position; p.y-=uTime*21.; p.x-=uTime*2.2;
          p=mod(p-uCam,B)-B*.5; vec3 w=p+uCam; w.y+=top*.42; w.x+=top*.044;
          vA=(1.-smoothstep(5.,15.,length(p.xz)))*smoothstep(.5,1.6,length(p))*(.25+top*.75);
          gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: 'uniform float uFlash; varying float vA; void main(){ gl_FragColor=vec4(vec3(.5,.62,.78)*vA*(.2+uFlash),1.); }'
    });
    this.rain = new THREE.LineSegments(g, this.rainMat);
    this.rain.frustumCulled = false;
    this.rain.layers.set(1);
    this.scene.add(this.rain);

    const m = Math.round(n / 9);
    const s = new Float32Array(m * 3);
    for (let i = 0; i < m; i++) s.set([Math.random() * 26, Math.random(), Math.random() * 26], i * 3);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(s, 3));
    this.splash = new THREE.Points(sg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.uniforms,
      vertexShader: `uniform float uTime; uniform vec3 uCam; varying float vK; varying float vA;
        void main(){ float t=uTime*2.4+position.y*9.; vK=fract(t); vec2 j=fract(sin(vec2(floor(t)*12.9+position.x,floor(t)*78.2+position.z))*43758.5)*3.;
          vec2 p=mod(position.xz+j-uCam.xz,26.)-13.; vec4 m=viewMatrix*vec4(p.x+uCam.x,.03,p.y+uCam.z,1.);
          vA=1.-smoothstep(4.,13.,length(p)); gl_PointSize=min(26.,(26.+vK*46.)/-m.z); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying float vK,vA; void main(){ vec2 c=gl_PointCoord-.5; c.y*=2.2; float l=length(c)*2.;
        float r=smoothstep(.22,.0,abs(l-vK*.85)); gl_FragColor=vec4(vec3(.45,.56,.7)*r*(1.-vK)*vA*.32,1.); }`
    }));
    this.splash.frustumCulled = false;
    this.splash.layers.set(1);
    this.scene.add(this.splash);
  }

  openGate(i, instant) {
    const g = this.gates[i];
    if (g.open) return;
    g.open = true;
    g.strip.material = this.mats.glowCyan;
    this.phys.remove(g.box);
    this.phys.bake();
    if (instant) g.door.position.y = 5.4;
  }

  closeGate(i) {
    const g = this.gates[i];
    g.door.position.y = 0;
    if (!g.open) return;
    g.open = false;
    g.strip.material = this.mats.glowRed;
    this.phys.boxes.push(g.box);
    this.phys.bake();
  }

  update(dt, camera) {
    this.time += dt;
    this.reflected = false;
    this.uniforms.uTime.value = this.time;
    this.uniforms.uCam.value.copy(camera.position);
    this.sky.position.copy(camera.position);
    if (this.reflector) {
      this.reflector.material.uniforms.uTime.value = this.time;
      this.reflector.material.uniforms.uCam.value.copy(camera.position);
    }
    for (const [o, s] of this.spin) o.rotation.y += dt * s;
    for (const g of this.gates) if (g.open && g.door.position.y < 5.4) g.door.position.y = Math.min(5.4, g.door.position.y + dt * 2.4);
    for (const s of this.supplies) {
      if (s.cooldown > 0) s.cooldown -= dt;
      s.lamp.material.color.setRGB(...(s.cooldown > 0 ? [0.3, 0.05, 0.03] : [5, 2.6, 0.5]));
    }
    const near = [...this.lamps].sort((a, b) => a.pos.distanceToSquared(camera.position) - b.pos.distanceToSquared(camera.position));
    this.spots.forEach((s, i) => {
      const l = near[i];
      const d = l.pos.distanceTo(camera.position);
      s.position.copy(l.pos);
      s.target.position.set(l.pos.x, 0, l.pos.z);
      s.color.copy(l.color);
      s.intensity = 330 * Math.max(0, Math.min(1, (46 - d) / 14));
    });
    for (const l of this.neons) {
      const zone = camera.position.z > 20 ? 0 : camera.position.z > -20 ? 1 : 2;
      const [x, y, z, c] = this.neonSpots[l.userData.side][zone];
      l.position.set(x, y, z);
      l.color.set(c);
    }
    let thunder = false;
    this.nextLightning -= dt;
    if (this.nextLightning < 0) {
      this.nextLightning = 13 + Math.random() * 18;
      this.flashT = 0.75;
      thunder = true;
    }
    if (this.flashT > 0) {
      this.flashT -= dt;
      const t = 0.75 - this.flashT;
      this.flash = Math.max(Math.exp(-t * 13), t > 0.16 ? Math.exp(-(t - 0.16) * 9) * 0.8 : 0) * (this.flashT > 0 ? 1 : 0);
    } else this.flash = 0;
    this.skyMat.uniforms.uFlash.value = this.flash;
    this.moon.intensity = 1.9 + this.flash * 5;
    this.hemi.intensity = 1.25 + this.flash * 1.6;
    this.moon.target.position.set(camera.position.x, 0, camera.position.z);
    this.moon.position.set(camera.position.x - 28, 40, camera.position.z - 34);
    return thunder;
  }
}
