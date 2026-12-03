import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp;

export function createInteraction({ canvas, camera, shell, jellyRoot, shellGroup, getSoftness, onManualCamera }) {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pointers = new Map();
  const target = new THREE.Vector3(0, 2.85, 0);
  const spherical = new THREE.Spherical(12.8, 1.12, 0.68);
  const desired = spherical.clone();
  const cameraPosition = new THREE.Vector3();
  let mode = null;
  let last = { x: 0, y: 0 };
  let dragStart = { x: 0, y: 0 };
  let dragLast = { x: 0, y: 0 };
  let dragTime = 0;
  let pinchDistance = 0;
  let pinchRadius = desired.radius;
  let pinchMid = { x: 0, y: 0 };
  let cruise = true;
  let interacting = false;

  const jelly = {
    active: false,
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    vx: 0,
    vy: 0,
    squash: 0,
    squashV: 0,
    bounceActive: false,
    bounceY: 0,
    bounceV: 0
  };

  function setRay(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
  }

  function hitsShell(event) {
    setRay(event);
    return raycaster.intersectObject(shell, false).length > 0;
  }

  function pauseCruise() {
    if (cruise) {
      cruise = false;
      onManualCamera?.(false);
    }
  }

  function beginPinch() {
    const values = [...pointers.values()];
    pinchDistance = Math.hypot(values[0].x - values[1].x, values[0].y - values[1].y);
    pinchRadius = desired.radius;
    pinchMid = { x: (values[0].x + values[1].x) / 2, y: (values[0].y + values[1].y) / 2 };
    jelly.active = false;
    jelly.targetX = 0;
    jelly.targetY = 0;
    mode = 'pinch';
    interacting = true;
    pauseCruise();
  }

  function onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    canvas.setPointerCapture(event.pointerId);
    interacting = true;

    if (pointers.size === 1) {
      last = { x: event.clientX, y: event.clientY };
      dragStart = { ...last };
      dragLast = { ...last };
      dragTime = performance.now();
      if (hitsShell(event)) {
        mode = 'jelly';
        jelly.active = true;
        jelly.targetX = 0;
        jelly.targetY = 0;
        canvas.style.cursor = 'grabbing';
      } else {
        mode = 'orbit';
        pauseCruise();
        canvas.style.cursor = 'grabbing';
      }
    } else if (pointers.size === 2) {
      beginPinch();
    }
  }

  function onPointerMove(event) {
    if (!pointers.has(event.pointerId)) {
      if (event.pointerType === 'mouse') {
        canvas.style.cursor = hitsShell(event) ? 'grab' : 'default';
      }
      return;
    }
    event.preventDefault();
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (mode === 'jelly' && pointers.size === 1) {
      const rect = canvas.getBoundingClientRect();
      const unit = Math.min(rect.width, rect.height);
      const dx = (event.clientX - dragStart.x) / unit;
      const dy = (event.clientY - dragStart.y) / unit;
      const dragGain = THREE.MathUtils.lerp(0.42, 1.12, getSoftness());
      jelly.targetX = clamp(dx * 3.8 * dragGain, -1, 1);
      jelly.targetY = clamp(dy * 3.8 * dragGain, -1, 1);
      const now = performance.now();
      const dt = Math.max(8, now - dragTime) / 1000;
      jelly.vx = clamp((event.clientX - dragLast.x) / unit / dt, -5, 5);
      jelly.vy = clamp((event.clientY - dragLast.y) / unit / dt, -5, 5);
      dragLast = { x: event.clientX, y: event.clientY };
      dragTime = now;
    } else if (mode === 'orbit' && pointers.size === 1) {
      const dx = event.clientX - last.x;
      const dy = event.clientY - last.y;
      desired.theta -= dx * 0.006;
      desired.phi = clamp(desired.phi - dy * 0.005, 0.42, 1.43);
      last = { x: event.clientX, y: event.clientY };
    } else if (mode === 'pinch' && pointers.size >= 2) {
      const values = [...pointers.values()];
      const distance = Math.hypot(values[0].x - values[1].x, values[0].y - values[1].y);
      if (distance > 4 && pinchDistance > 4) {
        desired.radius = clamp(pinchRadius * pinchDistance / distance, 8.2, 16.5);
      }
      const mid = { x: (values[0].x + values[1].x) / 2, y: (values[0].y + values[1].y) / 2 };
      desired.theta -= (mid.x - pinchMid.x) * 0.0025;
      desired.phi = clamp(desired.phi - (mid.y - pinchMid.y) * 0.002, 0.42, 1.43);
      pinchMid = mid;
    }
  }

  function releaseJelly() {
    jelly.active = false;
    jelly.targetX = 0;
    jelly.targetY = 0;
    const releaseDamping = THREE.MathUtils.lerp(0.08, 0.28, getSoftness());
    jelly.vx = clamp(jelly.vx * releaseDamping, -3.2, 3.2);
    jelly.vy = clamp(jelly.vy * releaseDamping, -3.2, 3.2);
  }

  function onPointerUp(event) {
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);

    if (mode === 'jelly' && pointers.size === 0) releaseJelly();
    if (mode === 'pinch' && pointers.size === 1) {
      const remaining = [...pointers.values()][0];
      mode = 'orbit';
      last = { ...remaining };
    }
    if (pointers.size === 0) {
      mode = null;
      interacting = false;
      canvas.style.cursor = 'grab';
    }
  }

  function onWheel(event) {
    event.preventDefault();
    pauseCruise();
    desired.radius = clamp(desired.radius * Math.exp(event.deltaY * 0.001), 8.2, 16.5);
  }

  function onKeyDown(event) {
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', '_'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    pauseCruise();
    if (event.key === 'ArrowLeft') desired.theta += 0.12;
    if (event.key === 'ArrowRight') desired.theta -= 0.12;
    if (event.key === 'ArrowUp') desired.phi = clamp(desired.phi - 0.08, 0.42, 1.43);
    if (event.key === 'ArrowDown') desired.phi = clamp(desired.phi + 0.08, 0.42, 1.43);
    if (event.key === '+' || event.key === '=') desired.radius = clamp(desired.radius - 0.6, 8.2, 16.5);
    if (event.key === '-' || event.key === '_') desired.radius = clamp(desired.radius + 0.6, 8.2, 16.5);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function triggerShake() {
    const softness = getSoftness();
    jelly.vx += 3.6 + softness * 1.8;
    jelly.vy += 0.45;
    jelly.squashV += 0.35;
  }

  function previewSoftness(softness = getSoftness()) {
    jelly.vx += THREE.MathUtils.lerp(0.28, 1.65, softness);
    jelly.vy += THREE.MathUtils.lerp(0.04, 0.22, softness);
  }

  function triggerBounce() {
    if (jelly.bounceActive) return;
    jelly.bounceActive = true;
    jelly.bounceY = 0.5;
    jelly.bounceV = 0;
    jelly.squash = 0;
    jelly.squashV = 0;
  }

  function update(delta) {
    if (cruise && !interacting) desired.theta += delta * 0.075;
    const cameraDamp = 1 - Math.exp(-delta * 8.5);
    spherical.radius = THREE.MathUtils.lerp(spherical.radius, desired.radius, cameraDamp);
    spherical.phi = THREE.MathUtils.lerp(spherical.phi, desired.phi, cameraDamp);
    spherical.theta = THREE.MathUtils.lerp(spherical.theta, desired.theta, cameraDamp);
    cameraPosition.setFromSpherical(spherical).add(target);
    camera.position.copy(cameraPosition);
    camera.lookAt(target);

    const softness = getSoftness();
    if (jelly.active) {
      const dragDamp = 1 - Math.exp(-delta * THREE.MathUtils.lerp(12, 22, softness));
      jelly.x = THREE.MathUtils.lerp(jelly.x, jelly.targetX, dragDamp);
      jelly.y = THREE.MathUtils.lerp(jelly.y, jelly.targetY, dragDamp);
    } else {
      const stiffness = THREE.MathUtils.lerp(220, 14, softness);
      const damping = THREE.MathUtils.lerp(25, 2.4, softness);
      jelly.vx += (-stiffness * jelly.x - damping * jelly.vx) * delta;
      jelly.vy += (-stiffness * jelly.y - damping * jelly.vy) * delta;
      jelly.x += jelly.vx * delta;
      jelly.y += jelly.vy * delta;
      if (Math.abs(jelly.x) < 0.0002 && Math.abs(jelly.vx) < 0.002) jelly.x = jelly.vx = 0;
      if (Math.abs(jelly.y) < 0.0002 && Math.abs(jelly.vy) < 0.002) jelly.y = jelly.vy = 0;
    }

    if (jelly.bounceActive) {
      jelly.bounceV -= 7.8 * delta;
      jelly.bounceY += jelly.bounceV * delta;
      if (jelly.bounceY <= 0) {
        jelly.bounceY = 0;
        const impact = Math.abs(jelly.bounceV);
        jelly.squashV += Math.min(3.4, impact * 1.25);
        jelly.bounceV = impact > 0.52 ? impact * 0.38 : 0;
        if (impact <= 0.52) jelly.bounceActive = false;
      }
    }

    jelly.squashV += (-155 * jelly.squash - 12 * jelly.squashV) * delta;
    jelly.squash += jelly.squashV * delta;

    const amplitude = THREE.MathUtils.lerp(0.08, 0.68, softness);
    const sx = clamp(jelly.x * amplitude, -0.52, 0.52);
    const sy = clamp(jelly.y * amplitude, -0.52, 0.52);
    const squash = clamp(jelly.squash, -0.12, 0.24);
    jellyRoot.position.y = jelly.bounceY;
    jellyRoot.rotation.z = -sx * 0.055;
    jellyRoot.rotation.x = sy * 0.035;
    jellyRoot.scale.set(1 + sx * 0.1 - squash * 0.12, 1 + sy * 0.06 - sx * 0.055 - squash * 0.16, 1 + sx * 0.08 - squash * 0.1);
    shellGroup.rotation.z = -sx * 0.11;
    shellGroup.rotation.x = sy * 0.07;
    shellGroup.scale.set(1 + sx * 0.62 - sy * 0.2 - squash * 0.32, 1 + sy * 0.62 - sx * 0.3 - squash * 0.72, 1 + Math.max(sx, sy) * 0.22 - squash * 0.28);
    shellGroup.position.y = 3.45 * shellGroup.scale.y + 0.004;
  }

  function setCruise(value) {
    cruise = Boolean(value);
  }

  return { update, triggerShake, triggerBounce, previewSoftness, setCruise, get mode() { return mode; } };
}
