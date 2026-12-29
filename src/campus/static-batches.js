import * as T from 'three';

const cube = new T.BoxGeometry();
const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 10);

// Keep one copy of each shape. Instances can share a draw across paint colors,
// but glass and lights still need their own material settings.
export function createStaticBatches({
  castShadow = false, receiveShadow = true, roughness = 0.88, emissiveIntensity = 0.75,
} = {}) {
  const batches = new Map();
  const transform = new T.Object3D();

  function add(geometry, color, x, y, z, w, h, d, options) {
    const { rotation, parentMatrix } = options ?? {};
    const surfaceRoughness = options?.roughness ?? roughness;
    const opacity = options?.opacity ?? 1;
    const glow = options?.emissive ? color : 0;
    const key = `${geometry.id}:${surfaceRoughness}:${opacity}:${glow}`;
    let batch = batches.get(key);
    if (!batch) {
      const material = new T.MeshStandardMaterial({
        roughness: surfaceRoughness, opacity, transparent: opacity < 1,
        emissive: glow, emissiveIntensity,
      });
      batch = { geometry, material, matrices: [], colors: [] };
      batches.set(key, batch);
    }
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    if (rotation) transform.rotation.fromArray(rotation);
    else transform.rotation.set(0, 0, 0);
    transform.updateMatrix();
    if (parentMatrix) transform.matrix.premultiply(parentMatrix);
    transform.matrix.toArray(batch.matrices, batch.colors.length * 16);
    batch.colors.push(color);
  }

  function finish(parent) {
    const tint = new T.Color();
    for (const { geometry, material, matrices, colors } of batches.values()) {
      const mesh = new T.InstancedMesh(geometry, material, colors.length);
      mesh.instanceMatrix.array.set(matrices);
      colors.forEach((color, i) => mesh.setColorAt(i, tint.setHex(color)));
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      parent.add(mesh);
    }
    batches.clear();
  }

  return {
    add, finish,
    box: (color, x, y, z, w, h, d, opts) => add(cube, color, x, y, z, w, h, d, opts),
    cyl: (color, x, y, z, r, h, opts) => add(cylinder, color, x, y, z, r * 2, h, r * 2, opts),
  };
}
