import { mkdir, readFile, writeFile } from 'node:fs/promises';
import vm from 'node:vm';
import { deflateSync } from 'node:zlib';

const source = new URL('../vendor/pixel-vfx-codex/', import.meta.url);
const output = new URL('../src/vfx/atlases/', import.meta.url);
const effects = ['thunder-strike', 'wind-vortex', 'ice-shatter', 'magma-fissure', 'fire-explosion', 'shockwave', 'spatial-sweep'];
const width = 144, height = 90, columns = 8, fps = 18;
const context = vm.createContext({ console });

async function readScript(path) {
  const code = await readFile(new URL(path, source), 'utf8');
  vm.runInContext(code, context, { filename: path });
}

function pngChunk(type, data) {
  const content = Buffer.concat([Buffer.from(type), data]);
  const length = Buffer.alloc(4);
  const checksum = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  let crc = ~0;
  for (const byte of content) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  checksum.writeUInt32BE((~crc) >>> 0);
  return Buffer.concat([length, content, checksum]);
}

function png(width, height, scanlines) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(scanlines, { level: 9 })), pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

await readScript('engine/pxfx.js');
await mkdir(output, { recursive: true });
const pxfx = context.PXFX;
const atlasInfo = {};

for (const id of effects) {
  await readScript(`fx/${id}.js`);
  const definition = pxfx.get(id);
  const frames = Math.ceil(definition.loop * fps);
  const rows = Math.ceil(frames / columns);
  const view = new pxfx.View(null, width, height);
  view.mode = '25d';
  view.night = true;
  view.transparent = true;
  view.noProps = true;

  const stride = width * columns * 4 + 1;
  const scanlines = Buffer.alloc(stride * height * rows);
  let visiblePixels = 0;
  let clearPixels = 0;
  for (let frame = 0; frame < frames; frame++) {
    view.render(definition, (frame + .5) / fps);
    const cellX = frame % columns * width;
    const cellY = Math.floor(frame / columns) * height;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const pixel = view.pix[y * width + x];
        const alpha = pixel >>> 24;
        if (alpha) visiblePixels++;
        else clearPixels++;
        const offset = (cellY + y) * stride + 1 + (cellX + x) * 4;
        scanlines.writeUInt32LE(pixel, offset);
      }
    }
  }
  if (!visiblePixels || !clearPixels) throw new Error(`Atlas ${id} has invalid transparency`);
  atlasInfo[id] = { frames, rows };
  const buffer = png(width * columns, height * rows, scanlines);
  await writeFile(new URL(`${id}.png`, output), buffer);
  console.log(`${id}: ${frames} frames, ${Math.round(buffer.length / 1024)} KB`);
}

await writeFile(new URL('layout.json', output), JSON.stringify({ columns, fps, effects: atlasInfo }, null, 2) + '\n');
