// A few helpers for making low-poly models in code.
import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial } from './vendor/three.js';

/** One material for everything: colours live on the models themselves */
export const PAINT = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0 });

/**
 * Skins a shape over a row of rings, like stretching cloth over hoops.
 * Each ring is [x, y, z, height, width, colour] and faces along x.
 */
export function loft(rings, sides = 8, spin = 0) {
  const pos = [], col = [], idx = [], c = new Color();
  const put = (x, y, z, colour) => { c.set(colour); pos.push(x, y, z); col.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  rings.forEach(([x, y, z, h, w, colour]) => {
    for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2 + spin; put(x, y + Math.cos(a) * h, z + Math.sin(a) * w, colour); }
  });
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < sides; i++) {
    const a = r * sides + i, b = r * sides + ((i + 1) % sides), d = a + sides, e = b + sides;
    idx.push(a, b, d, b, e, d);
  }
  for (const end of [0, rings.length - 1]) {
    const [x, y, z, , , colour] = rings[end], mid = put(x, y, z, colour), s = end * sides;
    for (let i = 0; i < sides; i++) { const a = s + i, b = s + ((i + 1) % sides); if (end) idx.push(a, b, mid); else idx.push(b, a, mid); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The same, but standing up: rings are [y, x, z, depth, width, colour] */
export const tower = (rings, sides, spin) => loft(rings.map(([y, x, z, d, w, c]) => [y, -x, z, d, w, c]), sides, spin).rotateZ(Math.PI / 2);

/** Paints a ready-made shape in one colour */
export function tint(g, colour) {
  const c = new Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new Float32BufferAttribute(a, 3)); g.deleteAttribute('uv');
  return g;
}

export function mesh(g, material = PAINT, shadow = true) { const m = new Mesh(g, material); m.castShadow = m.receiveShadow = shadow; return m; }

/** A joint: a group at a position, holding some parts */
export function joint(x, y, z, ...parts) { const g = new Group(); g.position.set(x, y, z); if (parts.length) g.add(...parts); return g; }

/** Repeatable random numbers, so scenery stays put */
export function dice(seed) { let a = seed; return () => { a = (a * 16807) % 2147483647; return (a - 1) / 2147483646; }; }
