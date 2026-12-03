// Shared kit for the portfolio 3D scroll worlds (forked from the Voluble kit): one persistent Three.js scene per page,
// native scroll as the conductor (exact progress for copy, smoothed progress for the camera).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export { THREE };
export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wide = innerWidth > 800;
export const C = { coral: '#f26d61', orange: '#f39842', yellow: '#eebe45', green: '#83be88', blue: '#60aacf', purple: '#a783d1', cyan: '#8feaf0', ivory: '#e9e6db', charcoal: '#273235', ink: '#171917' };
export const PALETTE = [C.coral, C.orange, C.yellow, C.green, C.blue, C.purple];
export const hdr = (c, k) => new THREE.Color(c).multiplyScalar(k);   // colours above 1 feed the bloom
export const clamp01 = x => Math.min(1, Math.max(0, x));
export const ease = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const span = (pr, a, b) => ease((pr - a) / (b - a));

export function world({ canvas, bg = C.ink, fog = 0, fov = 55, bloom = [.8, .6, 1], env = false }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bg);
  if (fog) scene.fog = new THREE.FogExp2(bg, fog);
  if (env) scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  const camera = new THREE.PerspectiveCamera(fov, 1, .1, 400);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), ...bloom);
  composer.addPass(bloomPass); composer.addPass(new OutputPass());
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); composer.setSize(w, h); bloomPass.resolution.set(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  resize(); addEventListener('resize', resize);
  return { renderer, scene, camera, composer, bloomPass };
}

// Camera path through keyframes {at, pos, look}; eased per segment so the camera settles at each key.
export function rig(keys) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), la = new THREE.Vector3(), lb = new THREE.Vector3();
  return (pr, camera, pointer) => {
    let i = 0; while (i < keys.length - 2 && pr > keys[i + 1].at) i++;
    const k0 = keys[i], k1 = keys[i + 1], t = ease((pr - k0.at) / (k1.at - k0.at));
    camera.position.copy(a.fromArray(k0.pos).lerp(b.fromArray(k1.pos), t));
    camera.position.x += pointer.x * .35; camera.position.y -= pointer.y * .2;
    camera.lookAt(la.fromArray(k0.look).lerp(lb.fromArray(k1.look), t));
  };
}

// Scroll conductor: progress of the section, chapters by data-at, progress bar, render while visible.
export function play(section, w, update) {
  const chaps = [...section.querySelectorAll('.chap')], bar = section.querySelector('.bar i');
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', e => { pointer.tx = e.clientX / innerWidth * 2 - 1; pointer.ty = e.clientY / innerHeight * 2 - 1; });
  let target = 0, pr = 0, cur = -1, visible = false, raf = 0;
  const clock = new THREE.Clock();
  const read = () => { const r = section.getBoundingClientRect(); target = clamp01(-r.top / (r.height - innerHeight)); };
  const frame = () => {
    const t = clock.getElapsedTime();
    pr += (target - pr) * (reduce ? 1 : .07);
    pointer.x += (pointer.tx - pointer.x) * .05; pointer.y += (pointer.ty - pointer.y) * .05;
    update(pr, reduce ? 0 : t, pointer);
    if (bar) bar.style.transform = `scaleX(${pr})`;
    let ci = 0; chaps.forEach((c, i) => { if (target >= +c.dataset.at) ci = i; });
    if (ci !== cur) { chaps[cur]?.classList.remove('on'); chaps[ci]?.classList.add('on'); cur = ci; }
    w.composer.render();
    if (visible && !reduce) raf = requestAnimationFrame(frame);
  };
  addEventListener('scroll', () => { read(); if (reduce) frame(); }, { passive: true });
  read(); pr = target;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; cancelAnimationFrame(raf); if (visible) frame(); }).observe(w.renderer.domElement);
  frame();
}

// Text on a canvas, for sprites and surfaces.
export function textTexture(lines, { w = 1024, h = 256, size = 64, weight = 700, color = '#EEF3F1', bg = null, radius = 40, pad = 56, align = 'center' } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, radius); g.fill(); }
  g.fillStyle = color; g.font = `${weight} ${size}px "DM Sans", sans-serif`; g.textAlign = align; g.textBaseline = 'middle';
  const L = [].concat(lines), lh = size * 1.18, y0 = h / 2 - (L.length - 1) * lh / 2;
  L.forEach((l, i) => g.fillText(l, align === 'center' ? w / 2 : pad, y0 + i * lh));
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; return tx;
}
export function sprite(tex, sx, sy) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(sx, sy, 1); return s;
}
export function roundDot() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 15, 0, 7); g.fill();
  return new THREE.CanvasTexture(c);
}
export function dust(scene, { n = 3000, box = [22, 12, 120], z0 = 14, color = '#9FE3D9', size = .045 } = {}) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - .5) * box[0]; p[i * 3 + 1] = (Math.random() - .5) * box[1]; p[i * 3 + 2] = z0 - Math.random() * box[2]; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity: .7, depthWrite: false, map: roundDot() }));
  scene.add(pts); return pts;
}

export const NOISE = `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.); const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.; vec4 s1=floor(b1)*2.+1.; vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;
