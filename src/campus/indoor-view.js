import { MathUtils, PerspectiveCamera } from 'three';

export function createIndoorView(canvas) {
  const camera = new PerspectiveCamera(68, 1, .05, 220);
  camera.rotation.order = 'YXZ';
  let active = false;
  let drag;
  let pendingYaw = null;

  canvas.addEventListener('pointerdown', event => {
    if (!active || drag || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    camera.rotation.y -= (event.clientX - drag.x) * .005;
    camera.rotation.x = MathUtils.clamp(camera.rotation.x - (event.clientY - drag.y) * .005, -1.4, 1.4);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  canvas.addEventListener('lostpointercapture', event => {
    if (event.pointerId === drag?.id) drag = undefined;
  });

  return {
    camera,
    setYaw(yaw) {
      pendingYaw = yaw;
      camera.rotation.set(0, yaw, 0);
    },
    update(inside, position, aspect) {
      if (inside && !active) {
        camera.rotation.set(0, pendingYaw ?? 0, 0);
        pendingYaw = null;
      } else if (inside && pendingYaw !== null) {
        camera.rotation.set(0, pendingYaw, 0);
        pendingYaw = null;
      }
      if (!inside && drag) {
        if (canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
        drag = undefined;
      }
      active = inside;
      camera.position.copy(position);
      camera.position.y += 1.5;
      if (aspect !== camera.aspect) {
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
      }
    }
  };
}
