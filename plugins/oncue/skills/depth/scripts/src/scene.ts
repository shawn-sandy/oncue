/** Runs in the page. window.drawAt(t) is a pure function of time, so every render gives the same frames. */
import * as THREE from "three";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { Spec } from "./spec.js";

declare global { interface Window { boot(spec: Spec): Promise<void>; drawAt(t: number): void } }

const ease = (x: number): number => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

window.boot = async (spec: Spec): Promise<void> => {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(spec.width, spec.height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  document.body.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(spec.background);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;

  const loader = new STLLoader();
  const parts = await Promise.all(spec.parts.map(async (p, i) => {
    const geometry = await loader.loadAsync(`/model/${i}.stl`);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: p.color, roughness: p.roughness ?? 0.55, metalness: p.metalness ?? 0 }));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(...p.at);
    scene.add(mesh);
    return { mesh, part: p };
  }));

  // Frame the fully exploded model, so nothing leaves the picture as it opens.
  const box = new THREE.Box3();
  for (const { mesh, part } of parts) {
    const b = new THREE.Box3().setFromObject(mesh);
    box.union(b).union(b.clone().translate(new THREE.Vector3(...part.explode)));
  }
  const sphere = box.getBoundingSphere(new THREE.Sphere()), r = sphere.radius;

  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.copy(sphere.center).add(new THREE.Vector3(-r, -r * 1.2, r * 2.4));
  key.target.position.copy(sphere.center);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 8;
  Object.assign(key.shadow.camera, { left: -2 * r, right: 2 * r, top: 2 * r, bottom: -2 * r, near: 0.1, far: 8 * r });
  key.shadow.camera.updateProjectionMatrix();
  scene.add(key, key.target);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(r * 12, r * 12), new THREE.ShadowMaterial({ opacity: 0.35 }));
  floor.position.z = box.min.z - r * 0.08;
  floor.receiveShadow = true;
  scene.add(floor);

  const camera = new THREE.PerspectiveCamera(28, spec.width / spec.height, 1, r * 40);
  camera.up.set(0, 0, 1);
  // lift moves the model up the frame, clear of a picture beat's title and caption.
  camera.setViewOffset(spec.width, spec.height, 0, spec.height * spec.camera.lift, spec.width, spec.height);
  const half = THREE.MathUtils.degToRad(camera.fov / 2);
  const distance = r / Math.sin(Math.atan(Math.tan(half) * Math.min(1, camera.aspect))) / spec.camera.zoom;

  window.drawAt = (t: number): void => {
    const open = ease((t - spec.explodeAt) / spec.explodeFor);
    for (const { mesh, part } of parts) mesh.position.set(...part.at).addScaledVector(new THREE.Vector3(...part.explode), open);
    const [from, to] = spec.camera.azimuth;
    const az = THREE.MathUtils.degToRad(from + (to - from) * ease(t / spec.duration));
    const el = THREE.MathUtils.degToRad(spec.camera.elevation);
    camera.position.set(Math.sin(az) * Math.cos(el), -Math.cos(az) * Math.cos(el), Math.sin(el)).multiplyScalar(distance).add(sphere.center);
    camera.lookAt(sphere.center);
    renderer.render(scene, camera);
  };
  window.drawAt(0);
};
