import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';

const Grade = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uHurt: { value: 0 }, uLow: { value: 0 }, uScent: { value: 0 }, uShock: { value: 0 }, uAds: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime,uHurt,uLow,uScent,uShock,uAds; uniform vec2 uRes; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+uTime*7.)*43758.5453); }
    void main(){
      vec2 c=vUv-.5; float r2=dot(c,c);
      vec2 uv=vUv+c*r2*uShock*.12;
      float ca=(.0016+uHurt*.006+uShock*.008+uScent*.002)*(.3+r2*4.);
      vec3 col=vec3(texture2D(tDiffuse,uv+c*ca).r,texture2D(tDiffuse,uv).g,texture2D(tDiffuse,uv-c*ca).b);
      vec2 px=1./uRes;
      vec3 bl=(texture2D(tDiffuse,uv+vec2(px.x,0.)).rgb+texture2D(tDiffuse,uv-vec2(px.x,0.)).rgb+texture2D(tDiffuse,uv+vec2(0.,px.y)).rgb+texture2D(tDiffuse,uv-vec2(0.,px.y)).rgb)*.25;
      col+=clamp((col-bl)*.42,-.08,.08);
      float l=dot(col,vec3(.2126,.7152,.0722));
      col=mix(col,col*vec3(.92,1.,1.1),(1.-smoothstep(0.,.45,l))*.7);
      col=mix(col,col*vec3(1.07,1.,.92),smoothstep(.35,1.,l)*.7);
      col=mix(vec3(l),col,1.1-uLow*.75);
      col=(col-.5)*1.07+.505;
      if(uScent>.001){ float edge=smoothstep(.05,.45,r2); vec3 s=vec3(l*.42,l*.72,l*1.1)+vec3(0.,.02,.05); float red=smoothstep(.12,.4,col.r-max(col.g,col.b)); col=mix(col,mix(s,col*1.2,red)+vec3(0.,.09,.16)*edge,uScent*.85); }
      float v=smoothstep(.95,.22,r2*(1.75+uAds*.7)); col*=mix(.42,1.,v);
      col=mix(col,vec3(.55,.02,.01),smoothstep(.09,.52,r2)*(uHurt*.75+uLow*(.34+.1*sin(uTime*6.))));
      col+=(h(vUv*uRes)-.5)*.034;
      gl_FragColor=vec4(col,1.); }`
};

export class Post {
  constructor(renderer, scene, camera, q) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: q.msaa });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.addPass(new RenderPass(scene, camera));
    if (q.ao) {
      const ao = new GTAOPass(scene, camera, size.x, size.y, undefined, { radius: 0.55, distanceExponent: 1.4, thickness: 1, scale: 1.15, samples: 12 });
      const hidden = ao._visibilityCache;
      ao.overrideVisibility = () => {
        scene.traverse((o) => {
          hidden.set(o, o.visible);
          if (o.isPoints || o.isLine || o.isSprite || o.userData.noAO) o.visible = false;
        });
      };
      this.composer.addPass(ao);
    }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.42, 0.62, 1.05);
    const high = this.bloom.materialHighPassFilter;
    high.fragmentShader = high.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv ); if(!(dot(texel.rgb,vec3(1.))<1e5)) texel=vec4(0.); texel.rgb=min(texel.rgb,vec3(24.));');
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(Grade);
    this.composer.addPass(this.grade);
    this.u = this.grade.uniforms;
    this.resize(renderer);
  }

  resize(renderer) {
    const s = renderer.getSize(new THREE.Vector2());
    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.composer.setSize(s.x, s.y);
    renderer.getDrawingBufferSize(this.u.uRes.value);
  }

  render(dt) {
    this.composer.render(dt);
  }
}
