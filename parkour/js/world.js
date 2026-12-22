import * as THREE from 'three';
import { THEMES, LANES } from './config.js';

export const ROOF_HW = 7.5;
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;

function canvas(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function speckle(g, w, h, n, a) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = Math.random() < 0.5 ? `rgba(0,0,0,${Math.random() * a})` : `rgba(255,255,255,${Math.random() * a * 0.7})`;
    const s = Math.random() * 3 + 0.5;
    g.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
}

function roofTextures() {
  const map = canvas(1024, 1024, (g, w, h) => {
    g.fillStyle = '#70747b';
    g.fillRect(0, 0, w, h);
    const n = 8;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 104 + Math.random() * 20;
      g.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
      g.fillRect(i * w / n + 2, j * h / n + 2, w / n - 4, h / n - 4);
    }
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = 40 + Math.random() * 120;
      const q = g.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, 'rgba(25,28,34,.28)');
      q.addColorStop(1, 'rgba(25,28,34,0)');
      g.fillStyle = q;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    speckle(g, w, h, 9000, 0.16);
  });
  const rough = canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = 20 + Math.random() * 80;
      const q = g.createRadialGradient(x, y, r * 0.4, x, y, r);
      q.addColorStop(0, 'rgba(70,70,70,.8)');
      q.addColorStop(1, 'rgba(70,70,70,0)');
      g.fillStyle = q;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }, false);
  return { map, rough };
}

function sign(text, sub, c1, c2) {
  return canvas(1024, 512, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, w, h);
    q.addColorStop(0, c1);
    q.addColorStop(1, c2);
    g.fillStyle = q;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.12)';
    for (let i = 0; i < 12; i++) g.fillRect(i * 100 - 40, 0, 34, h);
    g.textAlign = 'center';
    g.fillStyle = '#fff';
    g.font = '900 150px "Microsoft JhengHei","Noto Sans TC",sans-serif';
    g.fillText(text, w / 2, h * 0.52, w - 80);
    g.font = '700 62px "Microsoft JhengHei","Noto Sans TC",sans-serif';
    g.fillText(sub, w / 2, h * 0.78, w - 80);
    g.strokeStyle = '#fff';
    g.lineWidth = 14;
    g.strokeRect(22, 22, w - 44, h - 44);
  });
}

export class World {
  constructor(scene, renderer, low) {
    this.scene = scene;
    this.low = low;
    this.theme = 0;
    this.mix = 1;
    this.cur = THEMES[0];
    this.time = { value: 0 };
    this.win = { value: 0.5 };
    this.c = { a: new THREE.Color(), b: new THREE.Color() };

    this.skyU = {
      top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Color() },
      sunPos: { value: new THREE.Vector3() }, stars: { value: 0 }, time: this.time
    };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
      uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,mid,low,sun,sunPos;uniform float stars,time;${NOISE}
      void main(){vec3 n=normalize(d);float y=n.y;vec3 c=mix(low,mid,smoothstep(-.04,.2,y));c=mix(c,top,smoothstep(.12,.62,y));
      float s=max(0.,dot(n,normalize(sunPos)));vec2 uv=n.xz/(abs(y)+.18);float cl=smoothstep(.45,.85,fbm(uv*1.4+time*.006))*smoothstep(.0,.16,y);
      c=mix(c,mix(mid*1.15,sun,.35+.5*pow(s,3.)),cl*.62);
      c+=sun*(pow(s,900.)*7.+pow(s,60.)*.55+pow(s,7.)*.32);
      vec2 g=floor(n.xy*vec2(260.)/(.4+abs(n.z)));float st=step(.9965,h21(g));c+=st*stars*smoothstep(.05,.4,y)*(1.-cl);
      gl_FragColor=vec4(c,1.);}`
    }));
    this.sky.frustumCulled = false;
    scene.add(this.sky);

    scene.fog = new THREE.Fog('#fff', 70, 420);
    this.hemi = new THREE.HemisphereLight();
    this.key = new THREE.DirectionalLight();
    this.key.castShadow = !low;
    this.key.shadow.mapSize.set(2048, 2048);
    Object.assign(this.key.shadow.camera, { left: -14, right: 14, top: 34, bottom: -16, near: 1, far: 90 });
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.03;
    scene.add(this.hemi, this.key, this.key.target);

    this.envs = this.buildEnv(renderer);
    this.buildCity();
    this.buildRoofKit();
    this.buildWeather();
    this.apply(THEMES[0], THEMES[0], 1);
    scene.environment = this.envs[0];
  }

  buildEnv(renderer) {
    const pm = new THREE.PMREMGenerator(renderer);
    const s = new THREE.Scene();
    const m = this.sky.clone();
    m.scale.setScalar(0.05);
    s.add(m);
    const add = (c, k, x, y, z, w, h) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
      p.position.set(x, y, z);
      p.lookAt(0, 0, 0);
      s.add(p);
    };
    add('#ffffff', 3, 8, 14, 6, 6, 6);
    add('#35c9ff', 2, -16, 3, 2, 2, 12);
    add('#ff5aa8', 2, 16, 3, -4, 2, 12);
    const out = THEMES.map((t) => {
      this.setSky(t, t, 1);
      return pm.fromScene(s, 0.02).texture;
    });
    pm.dispose();
    return out;
  }

  setSky(a, b, k) {
    for (const n of ['top', 'mid', 'low', 'sun']) this.skyU[n].value.set(a[n]).lerp(this.c.b.set(b[n]), k);
    this.skyU.sunPos.value.fromArray(a.sunPos).lerp(new THREE.Vector3().fromArray(b.sunPos), k);
    this.skyU.stars.value = a.stars + (b.stars - a.stars) * k;
  }

  apply(a, b, k) {
    const L = (n) => a[n] + (b[n] - a[n]) * k;
    this.setSky(a, b, k);
    this.scene.fog.color.set(a.fog).lerp(this.c.b.set(b.fog), k);
    this.key.color.set(a.key).lerp(this.c.b.set(b.key), k);
    this.key.intensity = L('keyI');
    this.hemi.color.set(a.hemi[0]).lerp(this.c.b.set(b.hemi[0]), k);
    this.hemi.groundColor.set(a.hemi[1]).lerp(this.c.b.set(b.hemi[1]), k);
    this.hemi.intensity = L('hemiI');
    this.win.value = L('windows');
    this.roofMat.roughness = L('rough');
    this.neon.color.set(a.neon).lerp(this.c.b.set(b.neon), k).multiplyScalar(2.6);
    this.exposure = L('exposure');
    this.weather = k > 0.5 ? b.weather : a.weather;
  }

  setTheme(i, instant) {
    this.from = instant ? THEMES[i] : THEMES[this.theme];
    this.theme = i;
    this.mix = instant ? 0.999 : 0;
  }

  buildCity() {
    const n = this.low ? 120 : 230;
    const g = new THREE.BoxGeometry(1, 1, 1);
    g.translate(0, -0.5, 0);
    const m = new THREE.MeshStandardMaterial({ color: '#4a5162', roughness: 0.55, metalness: 0.25 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uWin = this.win;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec3 vWN;varying float vSeed;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 w4=modelMatrix*instanceMatrix*vec4(transformed,1.);vWP=w4.xyz;vWN=normal;vSeed=fract(instanceMatrix[3].x*.137+instanceMatrix[0].x*.31);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec3 vWN;varying float vSeed;uniform float uWin;${NOISE}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if(abs(vWN.y)<.5){vec2 p=vec2(abs(vWN.x)>.5?vWP.z:vWP.x,vWP.y);vec2 q=p/vec2(1.7,2.6);vec2 id=floor(q),f=fract(q);
        float w=step(.16,f.x)*step(f.x,.84)*step(.22,f.y)*step(f.y,.8);float r=h21(id+floor(vSeed*90.));
        vec3 wc=mix(vec3(1.,.72,.38),vec3(.45,.8,1.),step(.62,fract(r*7.3+vSeed)));
        diffuseColor.rgb=mix(diffuseColor.rgb*(.65+.5*vSeed),vec3(.09,.12,.17),w);
        totalEmissiveRadiance+=w*step(.56,r)*wc*uWin*(.35+r*.9);
        float strip=step(.94,vSeed)*step(.9,fract(p.y/11.));totalEmissiveRadiance+=strip*vec3(1.,.25,.6)*uWin*2.;}`);
    };
    this.city = new THREE.InstancedMesh(g, m, n);
    this.city.frustumCulled = false;
    this.blocks = [];
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const row = Math.floor(Math.random() * 4);
      const w = 9 + Math.random() * 12;
      this.blocks.push({ x: side * (17 + row * 19 + w / 2 + Math.random() * 5), z: -Math.random() * 640 + 40, w, l: 10 + Math.random() * 14, y: -14 + row * 9 + Math.random() * Math.random() * 46 });
    }
    this.scene.add(this.city);
    const lg = new THREE.PlaneGeometry(1.4, 9);
    this.traffic = new THREE.InstancedMesh(lg, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), 40);
    this.traffic.frustumCulled = false;
    this.cars = Array.from({ length: 40 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (11 + (i % 4) * 1.6), y: -13 - (i % 3) * 5, z: -Math.random() * 500, v: i % 4 < 2 ? 42 : -30 }));
    this.cars.forEach((c, i) => this.traffic.setColorAt(i, this.c.a.set(c.v > 0 ? '#ff3a28' : '#fff0c0').multiplyScalar(2.2)));
    this.scene.add(this.traffic);
  }

  buildRoofKit() {
    const t = roofTextures();
    this.roofMat = new THREE.MeshStandardMaterial({ map: t.map, roughnessMap: t.rough, bumpMap: t.map, bumpScale: 1.6, metalness: 0.1, envMapIntensity: 1 });
    this.wallMat = this.city.material.clone();
    this.wallMat.onBeforeCompile = (s) => {
      s.uniforms.uWin = this.win;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec3 vWN;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec3 vWN;uniform float uWin;${NOISE}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec2 q=vec2(abs(vWN.x)>.5?vWP.z:vWP.x,vWP.y)/vec2(1.9,2.6);vec2 f=fract(q);float w=step(.14,f.x)*step(f.x,.86)*step(.2,f.y)*step(f.y,.82);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.1,.15),w);totalEmissiveRadiance+=w*step(.5,h21(floor(q)))*vec3(1.,.76,.45)*uWin*.8;`);
    };
    this.wallMat.customProgramCacheKey = () => 'roofwall';
    this.city.material.customProgramCacheKey = () => 'city';
    this.neon = new THREE.MeshBasicMaterial({ toneMapped: false });
    this.line = new THREE.MeshStandardMaterial({ color: '#e9edf2', roughness: 0.6 });
    this.curb = new THREE.MeshStandardMaterial({ color: '#3a3f48', roughness: 0.6, metalness: 0.4 });
    this.box = new THREE.BoxGeometry(1, 1, 1);
    this.signs = [
      sign('汪汪特快', '送得比貓還快', '#e8431f', '#ffb02e'), sign('骨頭能量飲', '喝了多跳一下', '#0e7cc9', '#27e0c0'),
      sign('華醫遊樂場', 'HUAYI ARCADE', '#7a2be2', '#ff4fa0'), sign('毛孩美容院', '洗香香 跑更快', '#e0457b', '#ffa1c4')
    ].map((map) => new THREE.MeshBasicMaterial({ map, color: '#c9c9c9' }));
    this.holo = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: this.time },
      vertexShader: 'varying vec2 u;varying float L;void main(){u=uv;L=length(modelMatrix[2].xyz);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;varying float L;uniform float time;void main(){float x=u.x*L/2.4;float a=abs(u.y-.5)*1.1;float c=smoothstep(.0,.08,fract(x+a+time*1.6)-.55);
      float e=smoothstep(.44,.5,abs(u.y-.5));gl_FragColor=vec4(vec3(.1,.85,1.)*(.35+c*1.6+e*3.),.4+c*.45+e);}`
    });
  }

  part(g, mat, w, h, l, x, y, z, shadow) {
    const m = new THREE.Mesh(this.box, mat);
    m.scale.set(w, h, l);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    m.castShadow = !!shadow;
    g.add(m);
    return m;
  }

  buildRoof(r, props) {
    const g = new THREE.Group();
    const len = r.d1 - r.d0;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(ROOF_HW * 2, len).rotateX(-Math.PI / 2), this.roofMat);
    const uv = top.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ROOF_HW * 2 / 9, uv.getY(i) * len / 9);
    top.receiveShadow = true;
    top.position.set(0, 0, -len / 2);
    g.add(top);
    this.part(g, this.wallMat, ROOF_HW * 2, 60, len, 0, -30.02, -len / 2);
    for (const s of [-1, 1]) {
      this.part(g, this.curb, 0.4, 0.55, len, s * (ROOF_HW - 0.2), 0.27, -len / 2, true);
      this.part(g, this.neon, 0.07, 0.07, len, s * 4.25, 0.04, -len / 2);
      this.part(g, this.neon, 0.08, 0.1, len, s * ROOF_HW, 0.5, -len / 2);
    }
    for (const x of [-1.3, 1.3]) for (let z = 2; z < len - 3; z += 7) this.part(g, this.line, 0.09, 0.02, 2.6, x, 0.005, -z - 1.3);
    this.part(g, this.curb, ROOF_HW * 2, 0.5, 0.35, 0, -0.24, -len + 0.17);
    this.part(g, this.neon, ROOF_HW * 2, 0.09, 0.06, 0, -0.04, -len - 0.01);
    for (let z = 8 + Math.random() * 10; z < len - 6; z += 13 + Math.random() * 14) {
      const s = Math.random() < 0.5 ? -1 : 1;
      const k = Math.random();
      if (k < 0.3) {
        const o = props.tank.clone();
        o.position.set(s * 5.95, 0, -z);
        g.add(o);
      } else if (k < 0.62) {
        const h = 3.2;
        const f = new THREE.Group();
        this.part(f, this.curb, 0.16, h + 2.6, 0.16, 0, (h + 2.6) / 2, 0, true);
        const p = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.7), this.signs[Math.floor(Math.random() * this.signs.length)]);
        p.position.set(s * 2.4, h + 1.9, 0.12);
        f.add(p);
        this.part(f, this.neon, 5.5, 0.08, 0.1, s * 2.4, h + 0.5, 0.05);
        f.position.set(s * 7.3, 0, -z);
        f.rotation.y = -s * 0.25;
        g.add(f);
      } else {
        const o = props.ac.clone();
        o.position.set(s * 5.8, 0, -z);
        o.rotation.y = Math.PI / 2;
        g.add(o);
        this.part(g, this.curb, 0.3, 0.3, 5, s * 5.2, 0.25, -z - 4, true);
      }
    }
    for (const w of r.walls || []) {
      const l = w.d1 - w.d0;
      const h = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateY(-w.side * Math.PI / 2), this.holo);
      h.scale.set(1, 3.4, l);
      h.position.set(w.side * 4.05, 1.8, -(w.d0 + l / 2 - r.d0));
      g.add(h);
      for (const y of [0.05, 3.55]) this.part(g, this.neon, 0.1, 0.1, l, w.side * 4.08, y, -(w.d0 + l / 2 - r.d0));
      const a = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).rotateY(0), this.arrowMat || (this.arrowMat = this.makeArrow()));
      a.scale.set(2.3, 1, 9);
      a.position.set(LANES[w.side < 0 ? 0 : 2], 0.03, -(len - 9));
      g.add(a);
    }
    g.position.set(0, r.y, -r.d0);
    this.scene.add(g);
    r.mesh = g;
    r.dispose = () => {
      this.scene.remove(g);
      top.geometry.dispose();
    };
  }

  makeArrow() {
    const map = canvas(128, 512, (g, w) => {
      g.strokeStyle = '#fff';
      g.lineWidth = 22;
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.moveTo(16, 110 + i * 125);
        g.lineTo(w / 2, 50 + i * 125);
        g.lineTo(w - 16, 110 + i * 125);
        g.stroke();
      }
    });
    return new THREE.MeshBasicMaterial({ map, alphaMap: map, transparent: true, depthWrite: false, color: new THREE.Color('#2fe0ff').multiplyScalar(2.4), toneMapped: false });
  }

  buildWeather() {
    const n = this.low ? 350 : 900;
    const p = new Float32Array(n * 6);
    const s = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const x = Math.random() * 44 - 22;
      const y = Math.random() * 24;
      const z = Math.random() * 60;
      p.set([x, y, z, x, y, z], i * 6);
      s[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('e', new THREE.BufferAttribute(s, 1));
    this.rainU = { time: this.time, cam: { value: new THREE.Vector3() }, vz: { value: 0 } };
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      uniforms: this.rainU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float e;uniform float time,vz;uniform vec3 cam;varying float a;void main(){vec3 p=position;p.y=mod(p.y-time*26.,24.);p.y+=e*.9;p.x+=e*.05;p.z-=e*vz*.03;
      p.z=mod(p.z-cam.z,60.)-52.+cam.z;p.y+=cam.y-9.;p.x+=cam.x;a=.32*(1.-e*.7);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(vec3(.6,.72,1.)*a,1.);}'
    }));
    this.rain.frustumCulled = false;
    const m = 260;
    const q = new Float32Array(m * 3);
    for (let i = 0; i < m; i++) q.set([Math.random() * 40 - 20, Math.random() * 16, Math.random() * 60], i * 3);
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.BufferAttribute(q, 3));
    this.petal = new THREE.Points(g2, new THREE.ShaderMaterial({
      uniforms: this.rainU, transparent: true, depthWrite: false,
      vertexShader: `uniform float time;uniform vec3 cam;varying float r;void main(){vec3 p=position;r=p.x*3.+time*2.;p.y=mod(p.y-time*1.3,16.);p.x+=sin(time*.9+p.z)*1.4;p.z=mod(p.z-cam.z,60.)-54.+cam.z;p.y+=cam.y-7.;
      vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(26.,90./max(1.,-v.z));}`,
      fragmentShader: 'varying float r;void main(){vec2 p=gl_PointCoord-.5;float c=cos(r),s=sin(r);p=mat2(c,-s,s,c)*p;p.y*=1.9;if(length(p)>.45)discard;gl_FragColor=vec4(1.,.62+.2*p.x,.75,.9);}'
    }));
    this.petal.frustumCulled = false;
    this.scene.add(this.rain, this.petal);
  }

  update(dt, d, y, cam, speed) {
    this.time.value += dt;
    if (this.mix < 1) {
      this.mix = Math.min(1, this.mix + dt / 3.5);
      this.apply(this.from, THEMES[this.theme], this.mix);
      if (this.mix > 0.5) this.scene.environment = this.envs[this.theme];
    }
    this.sky.position.copy(cam.position);
    const s = this.skyU.sunPos.value;
    const k = 42 / s.length();
    this.key.target.position.set(0, y, -d - 9);
    this.key.position.set(s.x * k * 1.4, y + Math.max(20, s.y * k * 1.7), -d - 9 - s.z * -14);
    this.rain.visible = this.weather === 'rain';
    this.petal.visible = this.weather === 'petal';
    this.rainU.cam.value.copy(cam.position);
    this.rainU.vz.value = speed;
    const M = this.m4 || (this.m4 = new THREE.Matrix4());
    const O = this.o3 || (this.o3 = new THREE.Object3D());
    this.blocks.forEach((b, i) => {
      if (b.z > -d + 50) b.z -= 640;
      else if (b.z < -d - 600) b.z += 640;
      M.makeScale(b.w, 110, b.l).setPosition(b.x, b.y, b.z);
      this.city.setMatrixAt(i, M);
    });
    this.city.instanceMatrix.needsUpdate = true;
    this.cars.forEach((c, i) => {
      c.z -= c.v * dt;
      if (c.z > -d + 40) c.z -= 460;
      if (c.z < -d - 430) c.z += 460;
      O.position.set(c.x, c.y, c.z);
      O.rotation.set(-Math.PI / 2, 0, 0);
      O.scale.set(0.35, 1, 1);
      O.updateMatrix();
      this.traffic.setMatrixAt(i, O.matrix);
    });
    this.traffic.instanceMatrix.needsUpdate = true;
  }
}
