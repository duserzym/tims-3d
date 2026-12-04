import * as THREE from 'three';

// CSS-pixel limits within the canvas, after the shell has allocated the panel.
// Measured overlays are used in the browser; conservative fallbacks support
// first layout and the headless scene tests without a DOM layout engine.
export function caVisibleRegion(width, height, { portrait = width < 600, hudBottom, captionTop } = {}) {
  return {
    left: portrait ? 14 : 24,
    right: width - (portrait ? 14 : 24),
    top: Math.max(portrait ? 110 : 138, hudBottom ?? 0) + 12,
    bottom: Math.min(height - (portrait ? 225 : 285), captionTop ?? height) - 12,
  };
}

export function boxCorners(box) {
  return [box.min.x, box.max.x].flatMap((x) => [box.min.y, box.max.y].flatMap((y) => [box.min.z, box.max.z].map((z) => new THREE.Vector3(x, y, z))));
}

export function projectBox(box, camera, width, height) {
  camera.updateMatrixWorld(true);
  const points = boxCorners(box).map((p) => p.project(camera));
  return {
    left: Math.min(...points.map((p) => (p.x + 1) * width / 2)),
    right: Math.max(...points.map((p) => (p.x + 1) * width / 2)),
    top: Math.min(...points.map((p) => (1 - p.y) * height / 2)),
    bottom: Math.max(...points.map((p) => (1 - p.y) * height / 2)),
    inDepth: points.every((p) => p.z > -1 && p.z < 1),
  };
}

// Fit the real, exploded apparatus bounding box into the unobscured region.
// Off-centre targets compensate for the HUD/caption rather than aiming at the
// middle of the full canvas. Camera and object dimensions remain in metres.
export function frameApparatus(box, width, height, region, direction = [0.35, 0.5, 1]) {
  if (box.isEmpty() || region.bottom <= region.top || region.right <= region.left) throw new RangeError('Cannot frame an empty apparatus or viewport');
  const aspect = width / height;
  const fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(20)) / Math.min(1, aspect)));
  const camera = new THREE.PerspectiveCamera(fov, aspect, 0.000001, 1000);
  const center = box.getCenter(new THREE.Vector3()), dir = new THREE.Vector3(...direction).normalize();
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
  const up = new THREE.Vector3().crossVectors(dir, right).normalize();
  const tanV = Math.tan(THREE.MathUtils.degToRad(fov / 2)), tanH = tanV * aspect;
  const nx = (region.left + region.right) / width - 1;
  const ny = 1 - (region.top + region.bottom) / height;
  let target;
  const pose = (distance) => {
    target = center.clone().addScaledVector(right, -nx * distance * tanH).addScaledVector(up, -ny * distance * tanV);
    camera.position.copy(target).addScaledVector(dir, distance); camera.lookAt(target);
    return projectBox(box, camera, width, height);
  };
  let lo = box.getSize(new THREE.Vector3()).length() * 0.5, hi = Math.max(lo * 100, 0.001);
  for (let i = 0; i < 55; i++) {
    const mid = (lo + hi) / 2, p = pose(mid);
    if (p.inDepth && p.left >= region.left + 4 && p.right <= region.right - 4 && p.top >= region.top + 4 && p.bottom <= region.bottom - 4) hi = mid;
    else lo = mid;
  }
  pose(hi);
  return { position: camera.position.toArray(), target: target.toArray(), fov: 40 };
}
