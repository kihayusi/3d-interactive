import { CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace, Vector3 } from 'three';
import { applyAvatarAppearance, createAvatar } from './avatar-clothes.js';

const REFRESH_MS = 1500;
const EXPIRE_MS = 15000;

function makeNameTag(name) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = '600 27px system-ui';
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(name).width) + 36;
  canvas.height = 54;
  ctx.font = font;
  ctx.fillStyle = '#173b30';
  ctx.beginPath();
  ctx.roundRect(0, 0, canvas.width, canvas.height, 12);
  ctx.fill();
  ctx.fillStyle = '#fff9e9';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, canvas.width / 2, canvas.height / 2);

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const label = new Sprite(new SpriteMaterial({ map, depthWrite: false }));
  label.position.y = 2.55;
  label.scale.set(canvas.width / 62, canvas.height / 62, 1);
  return label;
}

export function setupCampusPresence(scene, readPose, verifySession, updateChat) {
  const peers = new Map();
  const renderTarget = new Vector3();
  let studentId;
  let controller;
  let timer;
  let lastSnapshot = 0;

  function removePeer(id, { avatar }) {
    scene.remove(avatar);
    const materials = new Set();
    avatar.traverse(part => {
      if (part.material) materials.add(part.material);
    });
    for (const material of materials) {
      material.map?.dispose();
      material.dispose();
    }
    peers.delete(id);
  }

  function applySnapshot(snapshot) {
    const online = new Set();
    for (const state of snapshot) {
      online.add(state.id);
      let peer = peers.get(state.id);
      if (!peer) {
        peer = { ...createAvatar(), target: new Vector3() };
        peer.avatar.add(makeNameTag(state.name));
        peer.avatar.position.set(state.x, state.y, state.z);
        peer.avatar.rotation.y = state.yaw;
        peer.avatar.visible = false;
        scene.add(peer.avatar);
        peers.set(state.id, peer);
      }
      peer.target.set(state.x, state.y, state.z);
      if (peer.avatar.position.distanceToSquared(peer.target) > 100) peer.avatar.position.copy(peer.target);
      peer.yaw = state.yaw;
      peer.floor = state.floor;
      peer.inside = state.inside;
      const appearanceKey = JSON.stringify(state.appearance);
      if (peer.appearanceKey !== appearanceKey) {
        applyAvatarAppearance([peer.avatar], peer.wardrobeMaterials, state.appearance);
        peer.appearanceKey = appearanceKey;
      }
    }

    for (const [id, peer] of peers) {
      if (!online.has(id)) removePeer(id, peer);
    }
    lastSnapshot = performance.now();
  }

  async function sync(run) {
    try {
      const response = await fetch('/api/student/multiplayer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(readPose()),
        signal: AbortSignal.any([run.signal, AbortSignal.timeout(5000)]),
      });
      if (run.signal.aborted) return;
      if (response.status === 401) {
        applySnapshot([]);
        updateChat(null);
        if (!await verifySession()) run.abort();
      } else if (response.ok) {
        const snapshot = await response.json();
        if (!run.signal.aborted) {
          applySnapshot(snapshot.peers);
          updateChat(snapshot);
        }
      } else {
        updateChat(null);
      }
    } catch {
      if (!run.signal.aborted) updateChat(null);
    } finally {
      if (!run.signal.aborted) timer = setTimeout(() => sync(run), document.hidden ? 6000 : REFRESH_MS);
    }
  }

  function restart() {
    clearTimeout(timer);
    controller?.abort();
    applySnapshot([]);
    if (studentId) {
      controller = new AbortController();
      void sync(controller);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && studentId) restart();
  });

  return {
    setStudent(student) {
      const id = student?.guest ? undefined : student?.id;
      if (studentId === id) return;
      studentId = id;
      restart();
    },
    update(time, dt, localPosition, floor, inside) {
      if (peers.size === 0) return;
      if (performance.now() - lastSnapshot >= EXPIRE_MS) {
        applySnapshot([]);
        return;
      }
      const ease = 1 - Math.exp(-dt * 7);
      for (const peer of peers.values()) {
        const { avatar, legs, target } = peer;
        avatar.visible = peer.inside === inside && (!inside || peer.floor === floor);
        renderTarget.copy(target);
        // Keep avatars distinguishable when students share the same spawn point.
        const overlap = Math.max(0, 1 - target.distanceTo(localPosition) / 0.85);
        renderTarget.x += overlap * 1.05;
        const moving = avatar.position.distanceToSquared(renderTarget) > 0.01;
        avatar.position.lerp(renderTarget, ease);
        const turn = peer.yaw - avatar.rotation.y;
        avatar.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease;
        legs.forEach((leg, index) => {
          leg.rotation.x = moving ? Math.sin(time * 0.011 + index * Math.PI) * 0.52 : 0;
        });
      }
    },
  };
}
