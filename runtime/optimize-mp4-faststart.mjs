import { readFile, rename, unlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const defaults = [
  "dist/client/assets/project-news-01.mp4",
  "dist/client/assets/project-news-02.mp4",
];
const inputs = process.argv.slice(2).length ? process.argv.slice(2) : defaults;

for (const input of inputs) {
  const path = resolve(input);
  const source = await readFile(path);
  const atoms = readAtoms(source, 0, source.length);
  const moovIndex = atoms.findIndex((atom) => atom.type === "moov");
  const mdatIndex = atoms.findIndex((atom) => atom.type === "mdat");
  if (moovIndex < 0 || mdatIndex < 0) throw new Error(`${input}: moov or mdat atom is missing`);
  if (moovIndex < mdatIndex) {
    console.log(`${input}: already optimized`);
    continue;
  }

  const moovAtom = atoms[moovIndex];
  const moov = Buffer.from(source.subarray(moovAtom.start, moovAtom.end));
  patchChunkOffsets(moov, moovAtom.headerSize, moov.length, BigInt(moov.length));

  const beforeMdat = source.subarray(0, atoms[mdatIndex].start);
  const fromMdatToMoov = source.subarray(atoms[mdatIndex].start, moovAtom.start);
  const afterMoov = source.subarray(moovAtom.end);
  const output = Buffer.concat([beforeMdat, moov, fromMdatToMoov, afterMoov]);
  const temporary = `${path}.faststart.tmp`;
  await writeFile(temporary, output);
  try {
    await rename(temporary, path);
  } catch (error) {
    await unlink(temporary).catch(() => {});
    throw error;
  }
  console.log(`${input}: optimized (${output.length} bytes)`);
}

function readAtoms(buffer, start, end) {
  const atoms = [];
  let offset = start;
  while (offset + 8 <= end) {
    const size32 = buffer.readUInt32BE(offset);
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    let size = size32;
    let headerSize = 8;
    if (size32 === 1) {
      if (offset + 16 > end) throw new Error(`invalid extended ${type} atom`);
      const extended = buffer.readBigUInt64BE(offset + 8);
      if (extended > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error(`${type} atom is too large`);
      size = Number(extended);
      headerSize = 16;
    } else if (size32 === 0) {
      size = end - offset;
    }
    if (size < headerSize || offset + size > end) throw new Error(`invalid ${type} atom size`);
    atoms.push({ type, start: offset, end: offset + size, size, headerSize });
    offset += size;
  }
  if (offset !== end) throw new Error("trailing bytes outside MP4 atoms");
  return atoms;
}

function patchChunkOffsets(buffer, start, end, delta) {
  const containers = new Set(["moov", "trak", "mdia", "minf", "stbl", "edts", "dinf", "mvex", "moof", "traf"]);
  for (const atom of readAtoms(buffer, start, end)) {
    if (atom.type === "stco" || atom.type === "co64") {
      const table = atom.start + atom.headerSize;
      if (table + 8 > atom.end) throw new Error(`invalid ${atom.type} table`);
      const count = buffer.readUInt32BE(table + 4);
      const width = atom.type === "stco" ? 4 : 8;
      if (table + 8 + count * width > atom.end) throw new Error(`truncated ${atom.type} table`);
      for (let index = 0; index < count; index += 1) {
        const position = table + 8 + index * width;
        if (width === 4) {
          const updated = BigInt(buffer.readUInt32BE(position)) + delta;
          if (updated > 0xffffffffn) throw new Error("stco offset overflow; co64 conversion is required");
          buffer.writeUInt32BE(Number(updated), position);
        } else {
          buffer.writeBigUInt64BE(buffer.readBigUInt64BE(position) + delta, position);
        }
      }
    } else if (containers.has(atom.type)) {
      patchChunkOffsets(buffer, atom.start + atom.headerSize, atom.end, delta);
    }
  }
}
