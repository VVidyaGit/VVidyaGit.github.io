// Run from the game root with Node 22+ after changing GLBs. Original models stay untouched.
// The sidecar only contains triangle indices. Painting, skinning, blend shapes and UVs
// still use the original vertex numbers, so no second copies of texture atlases are needed.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as simplify } from 'meshoptimizer/simplifier';
import { PropertyBinding } from 'three';
await simplify.ready;
const base = 'public/assets/models/';
const records = {};
const chunks = [];
let offset = 0;
let original = 0,
  reduced = 0;
function bake(file, farm) {
  const bytes = readFileSync(base + file + '.glb');
  const end = 20 + bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.toString('utf8', 20, end));
  function read(id) {
    const a = doc.accessors[id],
      v = doc.bufferViews[a.bufferView];
    const data = bytes.byteOffset + end + 8 + (v.byteOffset || 0) + (a.byteOffset || 0);
    if (a.type === 'SCALAR')
      return new (a.componentType === 5123 ? Uint16Array : Uint32Array)(bytes.buffer, data, a.count);
    if (a.type !== 'VEC3' || a.componentType !== 5126) throw Error(file);
    const stride = (v.byteStride || 12) / 4;
    const raw = new Float32Array(bytes.buffer, data, (a.count - 1) * stride + 3);
    return Float32Array.from({ length: a.count * 3 }, (_, i) => raw[Math.floor(i / 3) * stride + (i % 3)]);
  }
  for (const node of doc.nodes) {
    if (node.mesh === undefined) continue;
    const name = PropertyBinding.sanitizeNodeName(node.name);
    // Never alter walk surfaces, garden plots, door targets or sky geometry.
    if (farm && !/磨坊|木廊|水轮|溪岸野花|花冠与远杉|桃花穗|风车塔|木箱/.test(name)) continue;
    const p = doc.meshes[node.mesh].primitives[0];
    const positions = read(p.attributes.POSITION);
    const indices = read(p.indices);
    if (indices.length < 1500) continue;
    const face = /Portrait|Expression|Snout/.test(name);
    const ratio = face ? 0.65 : farm ? 0.39 : 0.38;
    const target = Math.floor((indices.length * ratio) / 3) * 3;
    const [low] = farm
      ? simplify.simplifyWithAttributes(
          new Uint32Array(indices),
          positions,
          3,
          read(p.attributes.NORMAL),
          3,
          [0.035, 0.035, 0.035],
          null,
          target,
          0.012,
          ['Permissive'],
        )
      : simplify.simplify(new Uint32Array(indices), positions, 3, target, face ? 0.004 : 0.008, [
          'Permissive',
        ]);
    if (!low.length || low.length > 0.92 * indices.length) continue;
    const view = positions.length / 3 > 65535 ? low : new Uint16Array(low);
    const key = file.split('/').pop() + '/' + name;
    if (records[key]) throw Error('duplicate ' + key);
    records[key] = [positions.length / 3, indices.length, offset, low.length];
    const buf = Buffer.from(view.buffer, view.byteOffset, view.byteLength);
    const pad = Buffer.alloc((4 - (buf.length % 4)) % 4);
    chunks.push(buf, pad);
    offset += buf.length + pad.length;
    original += indices.length;
    reduced += low.length;
    if (farm) console.log(name, indices.length / 3, low.length / 3);
  }
}
bake('farm_lod', true);
for (const name of readdirSync(base + 'maple').sort()) {
  if (/\.glb$/.test(name) && !/^(avatar_|pet_skin_)/.test(name)) bake('maple/' + name.slice(0, -4), false);
}
// Store the index library as glTF accessors with a standard GLB container.
// This keeps MIME handling identical to the 42 existing offline models.
const bufferViews = [],
  accessors = [];
const parts = {};
for (const [key, [vertices, fullCount, byteOffset, count]] of Object.entries(records)) {
  const wide = vertices > 65535;
  parts[key] = [vertices, fullCount, accessors.length];
  accessors.push({
    bufferView: bufferViews.length,
    componentType: wide ? 5125 : 5123,
    type: 'SCALAR',
    count,
  });
  bufferViews.push({ buffer: 0, byteOffset, byteLength: count * (wide ? 4 : 2), target: 34963 });
}
const json = Buffer.from(
  JSON.stringify({
    asset: { version: '2.0' },
    buffers: [{ byteLength: offset }],
    bufferViews,
    accessors,
    extras: { parts },
  }),
);
const pad = Buffer.alloc((4 - (json.length % 4)) % 4, 32);
const header = Buffer.alloc(20);
header.write('glTF');
header.writeUInt32LE(2, 4);
header.writeUInt32LE(28 + json.length + pad.length + offset, 8);
header.writeUInt32LE(json.length + pad.length, 12);
header.write('JSON', 16);
const binary = Buffer.alloc(8);
binary.writeUInt32LE(offset, 0);
binary.write('BIN', 4);
const result = Buffer.concat([header, json, pad, binary, ...chunks]);
writeFileSync(base + 'manor-lod-v1.glb', result);
console.log({
  parts: Object.keys(records).length,
  original: original / 3,
  reduced: reduced / 3,
  bytes: result.length,
});
