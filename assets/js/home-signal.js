import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.185.1/build/three.module.min.js';
import { createAtmosphere } from './ai-atmosphere.js?v=1';

const mount = document.querySelector('[data-home-signal]');
if (mount) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, .1, 20);
  camera.position.set(0, .12, 4.9);
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false });
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  mount.appendChild(renderer.domElement);
  const pointer = new THREE.Vector2();
  const study = createAtmosphere(THREE, 'heat', pointer);
  scene.add(study.object);
  const title = mount.parentElement.querySelector('.studio-intro__title');
  let frame = 0;
  let visible = true;
  let lastDraw = -Infinity;
  const render = (time = 0) => {
    if (reducedMotion.matches || time - lastDraw >= 32) {
      study.update(reducedMotion.matches ? 6000 : time);
      renderer.render(scene, camera);
      lastDraw = time;
    }
    if (visible && !document.hidden && !reducedMotion.matches) frame = requestAnimationFrame(render);
  };
  const restart = () => { lastDraw = -Infinity; cancelAnimationFrame(frame); if (visible && !document.hidden) render(performance.now()); };
  const resize = () => {
    const width = mount.clientWidth, height = mount.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    restart();
  };
  title.addEventListener('pointermove', event => {
    const bounds = title.getBoundingClientRect();
    pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1, 1 - (event.clientY - bounds.top) / bounds.height * 2);
  }, { passive: true });
  title.addEventListener('pointerleave', () => pointer.set(0, 0), { passive: true });
  new ResizeObserver(resize).observe(mount);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; restart(); }).observe(mount);
  document.addEventListener('visibilitychange', restart);
  reducedMotion.addEventListener('change', restart);
  resize();
}
