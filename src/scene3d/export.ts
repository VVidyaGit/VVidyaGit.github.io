import { sources, selected, type Library, type Style, type Choice, type Source } from './catalog';
import { fit, hiddenParts, type DecorId, type Point, type Socket } from './decor';
// Repack only the selected meshes. The girl models share the exact
// same joint order, inverse bind pose, clip channels and face atlas.
type View = { byteOffset: number; byteLength: number; buffer: number };
type Accessor = { bufferView: number };
type Primitive = { attributes: Record<string, number>; indices: number; material: number };
type Geometry = { name: string; primitives: Primitive[] };
type Material = { name: string; pbrMetallicRoughness: { baseColorTexture?: { index: number } } };
interface Document {
  buffers: { byteLength: number }[];
  bufferViews: View[];
  accessors: Accessor[];
  materials: Material[];
  textures: { source: number }[];
  images: { bufferView: number; name: string }[];
  nodes: {
    name: string;
    mesh?: number;
    skin?: number;
    children?: number[];
    extras?: Socket;
    translation?: Point;
    scale?: Point;
  }[];
  meshes: Geometry[];
  skins: { joints: number[]; inverseBindMatrices: number }[];
  animations: { samplers: { input: number; output: number }[] }[];
  scenes: { name: string; nodes: number[] }[];
}
function unpack(bytes: ArrayBuffer) {
  const length = new DataView(bytes).getUint32(12, true);
  const doc: Document = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, length)));
  return { doc, bytes, start: 28 + length };
}
export function exportLook(lib: Library, style: Style): Blob {
  const ids = sources(style);
  const src = ids.map((k) => unpack(lib[k]!));
  const out: Document = JSON.parse(JSON.stringify(src[0].doc));
  out.nodes = out.nodes.slice(0, out.skins[0].joints.length);
  out.scenes = [{ nodes: [0], name: 'Maple' }];
  out.meshes = [];
  out.materials = [];
  out.images = [];
  out.textures = [];
  out.accessors = [];
  out.bufferViews = [];
  let length = 0;
  const chunks: BlobPart[] = [];
  function copyView(i: number, id: number) {
    const { doc, bytes, start } = src[i];
    const v = doc.bufferViews[id];
    const pad = (4 - (v.byteLength % 4)) % 4;
    chunks.push(new Uint8Array(bytes, start + v.byteOffset, v.byteLength), new Uint8Array(pad));
    const k = out.bufferViews.push({ ...v, byteOffset: length }) - 1;
    length += v.byteLength + pad;
    return k;
  }
  const copied = new Map<string, number>();
  function acc(i: number, id: number) {
    const key = i + '-' + id;
    if (!copied.has(key)) {
      const a = src[i].doc.accessors[id];
      copied.set(key, out.accessors.push({ ...a, bufferView: copyView(i, a.bufferView) }) - 1);
    }
    return copied.get(key)!;
  }
  function material(i: number, id: number) {
    const doc = src[i].doc,
      m = doc.materials[id];
    const existing = out.materials.findIndex((mat) => mat.name === m.name);
    if (existing >= 0) return existing;
    const t = m.pbrMetallicRoughness.baseColorTexture;
    if (t) {
      const tex = doc.textures[t.index],
        img = doc.images[tex.source];
      const source = out.images.push({ ...img, bufferView: copyView(i, img.bufferView) }) - 1;
      t.index = out.textures.push({ source }) - 1;
    }
    return out.materials.push(m) - 1;
  }
  out.skins[0].inverseBindMatrices = acc(0, out.skins[0].inverseBindMatrices);
  for (const clip of out.animations)
    for (const s of clip.samplers) {
      s.input = acc(0, s.input);
      s.output = acc(0, s.output);
    }
  src.forEach(({ doc }, i) => {
    for (const mesh of doc.meshes) {
      if (!selected(mesh.name, ids[i], style)) continue;
      for (const p of mesh.primitives) {
        for (const k in p.attributes) p.attributes[k] = acc(i, p.attributes[k]);
        p.indices = acc(i, p.indices);
        p.material = material(i, p.material);
      }
      const index = out.meshes.push(mesh) - 1;
      out.scenes[0].nodes.push(out.nodes.push({ name: mesh.name, mesh: index, skin: 0 }) - 1);
    }
  });
  return encode(out, chunks, length);
}
function encode(out: Document, chunks: BlobPart[], length: number) {
  out.buffers = [{ byteLength: length }];
  const enc = new TextEncoder(),
    json = enc.encode(JSON.stringify(out));
  const pad = new Uint8Array((4 - (json.length % 4)) % 4).fill(32),
    n = json.length + pad.length;
  return new Blob(
    [
      new Uint32Array([0x46546c67, 2, 28 + n + length, n, 0x4e4f534a]),
      json,
      pad,
      new Uint32Array([length, 0x004e4942]),
      ...chunks,
    ],
    { type: 'model/gltf-binary' },
  );
}
// Decor files contain one scene of rigid, vertex-coloured meshes with no skin or images.
// Reuse their binary data exactly; mount each node under the matching animated joint.
export async function withDecor(
  base: ArrayBuffer,
  value: Choice,
  ids: DecorId[],
  read: Source,
  signal?: AbortSignal,
) {
  const { doc: out, start } = unpack(base);
  const chunks: BlobPart[] = [new Uint8Array(base, start)];
  let size = base.byteLength - start;
  const hidden = hiddenParts(ids);
  const roots = out.scenes[0];
  roots.nodes = roots.nodes.filter((i) => !hidden.has(out.nodes[i].name));
  for (const id of ids) {
    const src = unpack(await read(id, signal));
    const { doc } = src,
      acc = out.accessors.length,
      mat = out.materials.length,
      view = out.bufferViews.length,
      mesh = out.meshes.length;
    for (const v of doc.bufferViews) out.bufferViews.push({ ...v, byteOffset: v.byteOffset + size });
    for (const a of doc.accessors) out.accessors.push({ ...a, bufferView: a.bufferView + view });
    out.materials.push(...doc.materials);
    for (const m of doc.meshes) {
      for (const p of m.primitives) {
        p.material += mat;
        p.indices += acc;
        for (const k of Object.keys(p.attributes)) p.attributes[k] += acc;
      }
      out.meshes.push(m);
    }
    for (const node of doc.nodes) {
      const parent = out.nodes.find((n) => n.name === node.extras?.joint);
      if (!parent || node.mesh === undefined || !node.translation) throw Error('无效的装饰 ' + id);
      const { delta, scale } = fit(value, id, node.name);
      node.mesh += mesh;
      node.scale = scale;
      for (let i = 0; i < 3; i++) node.translation[i] += delta[i];
      (parent.children ??= []).push(out.nodes.push(node) - 1);
    }
    chunks.push(new Uint8Array(src.bytes, src.start));
    size += src.bytes.byteLength - src.start;
  }
  return encode(out, chunks, size).arrayBuffer();
}
