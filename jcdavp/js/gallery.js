import { buildArchitecture, canStand, clearSegment, routeNodes, start, stations, church, inChurchSquare } from './architecture.js?v=20261204-couche';

const keyDirections = {
  KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
};

export function routeBetween(from, to) {
  const points = [from, ...routeNodes, to];
  const distances = points.map(() => Infinity);
  const previous = [];
  const remaining = new Set(points.keys());
  distances[0] = 0;
  while (remaining.size) {
    const index = [...remaining].reduce((best, candidate) => distances[candidate] < distances[best] ? candidate : best);
    remaining.delete(index);
    if (index === points.length - 1 || !Number.isFinite(distances[index])) break;
    for (const next of remaining) {
      if (!clearSegment(points[index], points[next])) continue;
      const cost = distances[index] + Math.hypot(points[next].x - points[index].x, points[next].z - points[index].z);
      if (cost >= distances[next]) continue;
      distances[next] = cost;
      previous[next] = index;
    }
  }
  const destination = points.length - 1;
  if (!Number.isFinite(distances[destination])) return [];
  const path = [];
  for (let index = destination; index > 0; index = previous[index]) path.unshift(points[index]);
  return path;
}

function waitForScene(scene) {
  if (scene.hasLoaded) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Tempo de inicialização gráfica excedido')), 10000);
    scene.addEventListener('loaded', () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
  });
}

export async function openGallery(host, pad, works, display, options, onChurchArea) {
  const { THREE } = window.AFRAME;
  const mobile = matchMedia('(any-pointer: coarse), (max-width: 620px)').matches;
  const scene = document.createElement('a-scene');
  scene.setAttribute('embedded', '');
  scene.setAttribute('xr-mode-ui', 'enabled: false');
  scene.setAttribute('device-orientation-permission-ui', 'enabled: false');
  scene.setAttribute('renderer', 'antialias: true; colorManagement: true; physicallyCorrectLights: true; maxCanvasWidth: 1800; maxCanvasHeight: 1300');
  scene.setAttribute('shadow', 'type: pcfsoft; autoUpdate: false');
  scene.setAttribute('loading-screen', 'enabled: false');
  const camera = document.createElement('a-entity');
  camera.setAttribute('camera', 'active: true; near: 0.055; far: 55; fov: 69');
  scene.append(camera);
  host.append(scene);
  await waitForScene(scene);
  const architecture = await buildArchitecture(scene, THREE, works, mobile);
  scene.renderer.shadowMap.enabled = true;
  scene.renderer.shadowMap.autoUpdate = false;
  scene.renderer.shadowMap.needsUpdate = true;

  const canvas = scene.canvas;
  const abort = new AbortController();
  const listen = (node, event, handler) => node.addEventListener(event, handler, { signal: abort.signal });
  const ray = new THREE.Raycaster();
  ray.far = 5.5;
  const pointer = new THREE.Vector2();
  const keys = new Map();
  const touches = new Map();
  let settings = options;
  let pose = { ...start };
  let pitch = 0;
  let journey = null;
  let drag = null;
  let suspended = false;
  let frame;
  let lastTime = performance.now();
  let churchArea = false;

  function placeCamera() {
    camera.object3D.position.set(pose.x, 1.62, pose.z);
    camera.object3D.rotation.set(pitch, pose.yaw, 0, 'YXZ');
    camera.object3D.updateMatrixWorld(true);
    const arrived = inChurchSquare(pose);
    if (arrived !== churchArea) {
      churchArea = arrived;
      onChurchArea(arrived);
    }
  }

  function selectAt(x, y) {
    const bounds = canvas.getBoundingClientRect();
    pointer.set(2 * (x - bounds.left) / bounds.width - 1, 1 - 2 * (y - bounds.top) / bounds.height);
    ray.setFromCamera(pointer, camera.getObject3D('camera'));
    const match = ray.intersectObjects(architecture.targets, false)[0];
    if (!match) return;
    const point = match.point.clone().lerp(ray.ray.origin, Math.min(.8, .46 / match.distance));
    if (!clearSegment(pose, point)) return;
    display(match.object.userData.work);
  }

  function stopInputs() {
    keys.clear();
    touches.clear();
    drag = null;
  }

  function startDrag(event) {
    if (suspended || drag || event.button !== 0) return;
    host.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, distance: 0 };
  }

  listen(canvas, 'pointerdown', startDrag);
  listen(canvas, 'pointermove', (event) => {
    if (suspended || drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.distance += Math.hypot(dx, dy);
    if (drag.distance < 5) return;
    journey = null;
    pose.yaw -= dx * .0034 * settings.sensitivity;
    pitch = THREE.MathUtils.clamp(pitch - dy * .0034 * settings.sensitivity, -1.16, 1.16);
    placeCamera();
  });
  listen(canvas, 'pointerup', (event) => {
    if (drag?.id !== event.pointerId) return;
    const tap = drag.distance < 5;
    drag = null;
    if (tap && !suspended) selectAt(event.clientX, event.clientY);
  });
  listen(canvas, 'lostpointercapture', (event) => {
    if (drag?.id === event.pointerId) drag = null;
  });
  listen(host, 'keydown', (event) => {
    const direction = keyDirections[event.code];
    if (suspended || event.altKey || event.metaKey || event.ctrlKey) return;
    if (direction) {
      event.preventDefault();
      journey = null;
      if (!keys.has(event.code)) {
        move(new Set([direction]), .055);
        placeCamera();
      }
      keys.set(event.code, direction);
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      const bounds = canvas.getBoundingClientRect();
      selectAt(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
    }
  });
  listen(window, 'keyup', (event) => keys.delete(event.code));
  listen(host, 'blur', () => keys.clear());
  listen(window, 'blur', stopInputs);
  listen(document, 'visibilitychange', () => { if (document.hidden) stopInputs(); });

  for (const button of pad.querySelectorAll('[data-move]')) {
    listen(button, 'pointerdown', (event) => {
      if (suspended) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      const direction = button.dataset.move;
      journey = null;
      move(new Set([direction]), .075);
      placeCamera();
      touches.set(event.pointerId, direction);
    });
    listen(button, 'lostpointercapture', (event) => touches.delete(event.pointerId));
    listen(button, 'pointerup', (event) => touches.delete(event.pointerId));
    listen(button, 'pointercancel', (event) => touches.delete(event.pointerId));
    listen(button, 'click', (event) => {
      if (event.detail || suspended) return;
      journey = null;
      move(new Set([button.dataset.move]), .17);
      placeCamera();
    });
  }

  function move(directions, distance) {
    const forward = Number(directions.has('forward')) - Number(directions.has('back'));
    const horizontal = Number(directions.has('right')) - Number(directions.has('left'));
    const length = Math.hypot(forward, horizontal);
    if (!length) return;
    const cos = Math.cos(pose.yaw);
    const sin = Math.sin(pose.yaw);
    const dx = (cos * horizontal - sin * forward) * distance / length;
    const dz = (-sin * horizontal - cos * forward) * distance / length;
    if (canStand(pose.x + dx, pose.z)) pose.x += dx;
    if (canStand(pose.x, pose.z + dz)) pose.z += dz;
  }

  function angleToward(current, target, factor) {
    const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current));
    return current + difference * factor;
  }

  function advanceJourney(dt) {
    const target = journey.path[0];
    if (!target) {
      const destinationPitch = journey.destination.pitch || 0;
      pose.yaw = angleToward(pose.yaw, journey.destination.yaw, Math.min(1, dt * 8));
      pitch += (destinationPitch - pitch) * Math.min(1, dt * 8);
      if (Math.abs(Math.sin((pose.yaw - journey.destination.yaw) / 2)) < .009 && Math.abs(pitch - destinationPitch) < .02) {
        pose = { ...journey.destination };
        pitch = destinationPitch;
        journey = null;
      }
      return;
    }
    const dx = target.x - pose.x;
    const dz = target.z - pose.z;
    const distance = Math.hypot(dx, dz);
    const step = Math.min(distance, dt * 3.75);
    if (distance <= step || distance < .001) {
      pose.x = target.x;
      pose.z = target.z;
      journey.path.shift();
    } else {
      pose.x += dx * step / distance;
      pose.z += dz * step / distance;
      pose.yaw = angleToward(pose.yaw, Math.atan2(-dx, -dz), Math.min(1, dt * 5));
    }
    pitch *= Math.max(0, 1 - dt * 4);
  }

  function update(now) {
    const dt = Math.min((now - lastTime) / 1000, .042);
    lastTime = now;
    if (!suspended && (journey || keys.size || touches.size)) {
      if (journey) advanceJourney(dt);
      else move(new Set([...keys.values(), ...touches.values()]), dt * 2.2);
      placeCamera();
    }
    frame = requestAnimationFrame(update);
  }
  placeCamera();
  frame = requestAnimationFrame(update);
  scene.resize();

  return {
    scene,
    go(value) {
      const destination = value === 'start' ? start : value === 'church' ? church : stations[Number(value)]?.pose;
      if (!destination) return;
      if (settings.reduced) {
        pose = { ...destination };
        pitch = destination.pitch || 0;
        journey = null;
        placeCamera();
      } else {
        const path = routeBetween(pose, destination);
        if (path.length) journey = { path, destination };
      }
    },
    adjust(next) {
      settings = next;
      if (settings.reduced && journey) {
        pose = { ...journey.destination };
        pitch = journey.destination.pitch || 0;
        journey = null;
        placeCamera();
      }
    },
    setSuspended(value) {
      suspended = value;
      if (value) stopInputs();
    },
    destroy() {
      abort.abort();
      cancelAnimationFrame(frame);
      architecture.dispose();
      scene.pause();
      scene.remove();
    },
  };
}
