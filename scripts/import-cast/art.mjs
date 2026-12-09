// Turning Grok's pictures into web images with ffmpeg, and reading the
// results back. ffmpeg always runs from an argument list, never a shell line,
// so a path with spaces or odd marks cannot break the command.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const KB = 1024;
/** The card the game shows on the hero page and the reveal. */
export const CARD = { name: 'card.webp', width: 832, height: 1248, cap: 180 * KB };
/**
 * The small picture the lists show. 312 wide stays sharp in the two column roster on a phone with a dense screen,
 * where 208 wide looked soft. A test keeps this size in step with THUMB_SIZE in src/ui/content.ts.
 */
export const THUMB = { name: 'thumb.webp', width: 312, height: 468, cap: 45 * KB };
/** The size of one hero on the picture sheet. Smaller than the thumb, so twenty fit a phone screen. */
export const SHEET_TILE = { width: 208, height: 312 };
/** Qualities tried in turn, from the best down to the lowest the owner accepts. */
export const QUALITIES = [84, 80, 76, 72, 68, 64, 60];
/** The whole art folder may not pass this, so the private page stays under its cap. */
export const WEIGHT_CAP = 56 * KB * KB;

/** The first 12 characters of the sha256 of a file. */
export function hashFile(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 12);
}

/**
 * Steps the quality down until a try fits under the cap.
 * tryQuality(q) makes the file at quality q and returns its size in bytes.
 * Returns { quality, size, ok }; ok is false only when the lowest quality still misses.
 */
export function stepQuality(tryQuality, cap, qualities = QUALITIES) {
  let size = Infinity;
  let quality = qualities[0];
  for (const q of qualities) {
    quality = q;
    size = tryQuality(q);
    if (size < cap) return { quality, size, ok: true };
  }
  return { quality, size, ok: false };
}

/** The whole sha256 of a buffer, in hex. */
export function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

/**
 * What is wrong with one finished WebP, or null when it is fine: it must be a
 * WebP at the exact size, under the cap, with no metadata block.
 * size is CARD or THUMB.
 */
export function webpProblem(buffer, size) {
  const dims = webpDimensions(buffer);
  if (!dims) return `${size.name} is not a WebP picture`;
  if (dims.width !== size.width || dims.height !== size.height) {
    return `${size.name} is ${dims.width} by ${dims.height}, not ${size.width} by ${size.height}`;
  }
  if (buffer.length >= size.cap) return `${size.name} is ${Math.round(buffer.length / KB)} KB, over the cap of ${size.cap / KB} KB`;
  if (webpHasMetadata(buffer)) return `${size.name} holds a metadata block`;
  return null;
}

/** Width and height of the first video stream in ffmpeg's report on a file, or null. */
export function parseSourceSize(stderr) {
  for (const l of String(stderr).split(/\r?\n/)) {
    if (!/Stream #.*Video:/.test(l)) continue;
    const m = /\b(\d{1,5})x(\d{1,5})\b/.exec(l.slice(l.indexOf('Video:')));
    if (m) return { width: Number(m[1]), height: Number(m[2]) };
  }
  return null;
}

/** Width and height of a source picture, read by ffmpeg, or null when it cannot tell. */
export function sourceSize(ffmpeg, source) {
  // With no output file ffmpeg exits with an error, but it has already printed the streams.
  const r = spawnSync(ffmpeg, ['-hide_banner', '-i', source], { encoding: 'utf8', windowsHide: true });
  return parseSourceSize(r.stderr ?? '');
}

/** How far the shape of a source may be from the card's 2 to 3 before it is named, as a share. */
export const SHAPE_SLACK = 0.05;

/**
 * Why a source picture will make a poor card, or null. A picture far from the
 * shape 2 to 3 loses its sides or its top to the crop, and one narrower than a
 * card is blown up and looks soft.
 */
export function shapeProblem(dims) {
  if (!dims) return null;
  const { width, height } = dims;
  const problems = [];
  const off = (width / height) / (CARD.width / CARD.height) - 1;
  if (Math.abs(off) > SHAPE_SLACK) problems.push(`${width} by ${height} is not in the shape 2 to 3, so the card is cut from the middle of it`);
  if (width < CARD.width) problems.push(`${width} by ${height} is narrower than ${CARD.width}, so the card is blown up and looks soft`);
  return problems.length > 0 ? problems.join(', and ') : null;
}

/** True when ffmpeg can be run. */
export function hasFfmpeg(ffmpeg = 'ffmpeg') {
  const r = spawnSync(ffmpeg, ['-version'], { encoding: 'utf8', windowsHide: true });
  return r.status === 0;
}

function run(ffmpeg, args) {
  const r = spawnSync(ffmpeg, args, { encoding: 'utf8', windowsHide: true, maxBuffer: 64 * KB * KB });
  if (r.status !== 0) {
    const why = r.error ? r.error.message : (r.stderr || '').trim().split(/\r?\n/).pop() || `exit ${r.status}`;
    throw new Error(`ffmpeg failed: ${why}`);
  }
}

/**
 * One WebP at one size and quality, cropped from the centre to fill the frame,
 * with every metadata block dropped. Returns its size in bytes.
 */
export function encodeWebp(ffmpeg, source, out, size, quality) {
  const { width, height } = size;
  run(ffmpeg, [
    '-y', '-v', 'error',
    '-i', source,
    '-map', '0:v:0',
    '-vf', `scale=${width}:${height}:force_original_aspect_ratio=increase:flags=lanczos,crop=${width}:${height},setsar=1`,
    '-frames:v', '1',
    '-map_metadata', '-1',
    '-fflags', '+bitexact',
    '-c:v', 'libwebp',
    '-quality', String(quality),
    '-compression_level', '6',
    '-f', 'webp',
    out,
  ]);
  return statSync(out).size;
}

/**
 * Makes card.webp and thumb.webp for one source picture in dir.
 * Returns { ok, card: { quality, size, sha }, thumb: { quality, size, sha }, problem, shape }.
 * shape is a warning about the source picture, or null.
 */
export function makeArt(ffmpeg, source, dir) {
  mkdirSync(dir, { recursive: true });
  const out = { ok: true, problem: '', shape: shapeProblem(sourceSize(ffmpeg, source)) };
  for (const [key, size] of [['card', CARD], ['thumb', THUMB]]) {
    const file = path.join(dir, size.name);
    const got = stepQuality((q) => encodeWebp(ffmpeg, source, file, size, q), size.cap);
    // The hash lets the write check that the file is still the one this run made.
    out[key] = { quality: got.quality, size: got.size, sha: sha256(readFileSync(file)) };
    if (!got.ok) {
      out.ok = false;
      out.problem = `${size.name} is ${Math.round(got.size / KB)} KB at quality ${got.quality}, over the cap of ${size.cap / KB} KB`;
    }
  }
  return out;
}

/** The four letter chunk names of a WebP file, in order. */
export function webpChunks(buffer) {
  if (buffer.length < 12 || buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WEBP') return null;
  const out = [];
  let at = 12;
  while (at + 8 <= buffer.length) {
    const name = buffer.toString('ascii', at, at + 4);
    const length = buffer.readUInt32LE(at + 4);
    out.push(name);
    at += 8 + length + (length % 2);
  }
  return out;
}

/** True when a WebP holds an EXIF, XMP or colour profile block. */
export function webpHasMetadata(buffer) {
  const chunks = webpChunks(buffer) ?? [];
  return chunks.some((c) => c === 'EXIF' || c === 'XMP ' || c === 'ICCP');
}

/** Width and height of a WebP, read from its first image chunk. */
export function webpDimensions(buffer) {
  const chunks = webpChunks(buffer);
  if (!chunks) return null;
  let at = 12;
  while (at + 8 <= buffer.length) {
    const name = buffer.toString('ascii', at, at + 4);
    const length = buffer.readUInt32LE(at + 4);
    const body = at + 8;
    if (name === 'VP8X') {
      return { width: 1 + buffer.readUIntLE(body + 4, 3), height: 1 + buffer.readUIntLE(body + 7, 3) };
    }
    if (name === 'VP8 ') {
      return { width: buffer.readUInt16LE(body + 6) & 0x3fff, height: buffer.readUInt16LE(body + 8) & 0x3fff };
    }
    if (name === 'VP8L') {
      const bits = buffer.readUInt32LE(body + 1);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    at += 8 + length + (length % 2);
  }
  return null;
}

/** At most this many heroes on one sheet, so a sheet stays readable on a phone. */
export const SHEET_MAX = 20;
/** Heroes across one row of a sheet. */
export const SHEET_COLUMNS = 5;
/** Height of the white strip under each thumb that holds its id and star. */
export const LABEL_HEIGHT = 64;
/** Font files tried in turn when no font flag is given, or the one given is not there. */
export const FONT_PLACES = [
  'C:/Windows/Fonts/arial.ttf',
  'C:/Windows/Fonts/segoeui.ttf',
  '/System/Library/Fonts/Supplemental/Arial.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
];

/** The first font file that is there: the one the flag names, then the known places. Null when none is. */
export function findFont(flag, exists) {
  for (const f of [flag, ...FONT_PLACES]) {
    if (typeof f === 'string' && f && exists(f)) return f;
  }
  return null;
}

/**
 * Splits the heroes to show into sheets of at most SHEET_MAX. One sheet is
 * named <stem>.jpg; more are named <stem>-1.jpg, <stem>-2.jpg and so on.
 * tiles: [{ id, ... }]. Returns [{ name, tiles }].
 */
export function planSheets(tiles, stem, most = SHEET_MAX) {
  const pages = [];
  for (let i = 0; i < tiles.length; i += most) pages.push(tiles.slice(i, i + most));
  return pages.map((page, i) => ({ name: pages.length === 1 ? `${stem}.jpg` : `${stem}-${i + 1}.jpg`, tiles: page }));
}

/** The two label lines under a thumb: the id, then the star (and redraw for one of the first heroes). */
export function labelLines(tile) {
  const star = Number.isInteger(tile.star) ? `${tile.star} star` : '';
  const second = tile.redraw ? [star, 'redraw'].filter(Boolean).join(' ') : star;
  // Only letters, digits and spaces reach the filter, so no mark in a label can break it.
  const clean = (s) => String(s).replace(/[^A-Za-z0-9 ]/g, '');
  return [clean(tile.id), clean(second)];
}

/**
 * One picture sheet of thumbs, in the order given, SHEET_COLUMNS across.
 * tiles: [{ file, id, star, redraw }]. With a font file, each thumb has its id
 * and star written in a strip under it. Without one the sheet has no labels and
 * the caller writes the order in a text list beside it.
 *
 * The font is copied into a temporary folder and named there by a plain file
 * name, and ffmpeg runs from that folder. So the filter never holds a drive
 * colon, a space or any other mark from the real path, which a filter would
 * read as part of its own syntax.
 * @param {string} ffmpeg
 * @param {{ file: string, id: string, star?: number, redraw?: boolean }[]} tiles
 * @param {string} out
 * @param {string | null} [font]
 * @param {number} [columns]
 */
export function makeSheet(ffmpeg, tiles, out, font = null, columns = SHEET_COLUMNS) {
  if (tiles.length === 0) return false;
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'cast-sheet-'));
  try {
    const fontName = font ? `font${path.extname(font).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.ttf'}` : null;
    if (font) copyFileSync(font, path.join(tmp, fontName));
    // Placing each line by the font's own top keeps every id on one line however
    // its letters hang. An ffmpeg older than 6.1 lacks that option, so it falls back.
    let align = ':y_align=font';
    tiles.forEach((tile, i) => {
      const frame = `${String(i + 1).padStart(4, '0')}.png`;
      const filter = () => {
        let vf = `scale=${SHEET_TILE.width}:${SHEET_TILE.height}:flags=lanczos,setsar=1`;
        if (!font) return vf;
        const [top, bottom] = labelLines(tile);
        const text = (t, size, y, color) => `drawtext=fontfile=${fontName}:text='${t}':fontsize=${size}:fontcolor=${color}:x=(w-text_w)/2:y=${y}${align}`;
        vf += `,pad=${SHEET_TILE.width}:${SHEET_TILE.height + LABEL_HEIGHT}:0:0:color=white`;
        vf += `,${text(top, 26, SHEET_TILE.height + 2, 'black')}`;
        if (bottom) vf += `,${text(bottom, 22, SHEET_TILE.height + 34, '0x333333')}`;
        return vf;
      };
      const once = () => spawnSync(ffmpeg, ['-y', '-v', 'error', '-i', tile.file, '-vf', filter(), '-frames:v', '1', frame],
        { cwd: tmp, encoding: 'utf8', windowsHide: true });
      let r = once();
      if (r.status !== 0 && font && align) {
        align = '';
        r = once();
      }
      if (r.status !== 0) throw new Error(`ffmpeg failed: ${(r.stderr || '').trim().split(/\r?\n/).pop() || `exit ${r.status}`}`);
    });
    const cols = Math.min(columns, tiles.length);
    const rows = Math.ceil(tiles.length / cols);
    mkdirSync(path.dirname(out), { recursive: true });
    run(ffmpeg, [
      '-y', '-v', 'error',
      '-framerate', '1',
      '-i', path.join(tmp, '%04d.png'),
      '-vf', `tile=${cols}x${rows}:padding=6:margin=6:color=white`,
      '-frames:v', '1',
      '-q:v', '3',
      out,
    ]);
    return true;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
