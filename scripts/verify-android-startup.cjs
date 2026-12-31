'use strict';
const fs = require('node:fs');
const zlib = require('node:zlib');
const REQUIRED_CLASS = 'Landroidx/work/impl/WorkDatabase_Impl;';

// Reads ZIP entries without extracting any files. The release AAB is a
// standard ZIP; reject malformed/ZIP64 archives rather than silently pass.
function dexEntries(archive) {
  const u16 = offset => archive.readUInt16LE(offset);
  const u32 = offset => archive.readUInt32LE(offset);
  let eocd = -1;
  for (let i = archive.length - 22; i >= Math.max(0, archive.length - 65557); i--) {
    if (u32(i) === 0x06054b50 && i + 22 + u16(i + 20) === archive.length) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Cannot read AAB ZIP end record.');
  if (u16(eocd + 4) || u16(eocd + 6) || u16(eocd + 8) !== u16(eocd + 10)) throw new Error('Multi-disk AAB is unsupported.');
  const entryCount = u16(eocd + 10);
  const centralSize = u32(eocd + 12);
  let p = u32(eocd + 16);
  const centralEnd = p + centralSize;
  if (entryCount === 65535 || centralEnd > eocd) throw new Error('Invalid AAB central directory.');
  const result = [];
  const names = new Set();
  for (let i = 0; i < entryCount; i++) {
    if (p + 46 > centralEnd || u32(p) !== 0x02014b50) throw new Error('Invalid AAB ZIP entry.');
    const flags = u16(p + 8), method = u16(p + 10);
    const compressedSize = u32(p + 20), size = u32(p + 24);
    const nameLength = u16(p + 28), extraLength = u16(p + 30), commentLength = u16(p + 32);
    const local = u32(p + 42);
    const next = p + 46 + nameLength + extraLength + commentLength;
    if (next > centralEnd) throw new Error('Truncated AAB ZIP entry.');
    const name = archive.toString('utf8', p + 46, p + 46 + nameLength);
    p = next;
    if (!/^base\/dex\/classes(?:\d+)?\.dex$/.test(name)) continue;
    if (names.has(name)) throw new Error('Duplicate DEX entry: ' + name);
    names.add(name);
    if (flags & 1 || ![0, 8].includes(method) || size > 128 * 1024 * 1024 ||
        local + 30 > centralEnd || u32(local) !== 0x04034b50) throw new Error('Unsupported or invalid DEX ZIP entry: ' + name);
    const start = local + 30 + u16(local + 26) + u16(local + 28);
    if (start + compressedSize > p) throw new Error('Truncated DEX ZIP data: ' + name);
    const compressed = archive.subarray(start, start + compressedSize);
    const bytes = method === 0 ? compressed : zlib.inflateRawSync(compressed, { maxOutputLength: size });
    if (bytes.length !== size) throw new Error('Wrong uncompressed DEX length.');
    result.push({ name, bytes });
  }
  if (p !== centralEnd || !result.length) throw new Error('Cannot find base DEX entries.');
  return result;
}

function findWorkDatabaseConstructor(dex) {
  if (dex.length < 112 || !/^dex\n\d{3}\x00$/.test(dex.toString('ascii', 0, 8))) throw new Error('Invalid Android DEX header.');
  const u16 = offset => dex.readUInt16LE(offset);
  const u32 = offset => dex.readUInt32LE(offset);
  if (u32(32) !== dex.length || u32(36) !== 112 || u32(40) !== 0x12345678) throw new Error('Unsupported DEX size or endian format.');
  function table(offset, itemSize) {
    const count = u32(offset), start = u32(offset + 4);
    if (count * itemSize + start > dex.length) throw new Error('Truncated DEX table.');
    return { count, start, at(index) {
      if (!Number.isSafeInteger(index) || index < 0 || index >= count) throw new Error('Invalid DEX table index.');
      return start + index * itemSize;
    }};
  }
  const strings = table(56, 4), types = table(64, 4), protos = table(72, 12), methods = table(88, 8), classes = table(96, 32);
  function leb(offset) {
    let value = 0;
    for (let i = 0; i < 5; i++) {
      if (offset + i >= dex.length) throw new Error('Truncated DEX LEB value.');
      const b = dex[offset + i];
      value += (b & 127) * 2 ** (7 * i);
      if (!(b & 128)) {
        if (value > 0xffffffff) throw new Error('Invalid DEX LEB value.');
        return [value, offset + i + 1];
      }
    }
    throw new Error('Invalid DEX LEB value.');
  }
  function string(index) {
    const [, p] = leb(u32(strings.at(index)));
    const end = dex.indexOf(0, p);
    if (end < 0) throw new Error('Unterminated DEX string.');
    return dex.toString('utf8', p, end);
  }
  const type = index => string(u32(types.at(index)));
  for (let i = 0; i < classes.count; i++) {
    const definition = classes.at(i);
    if (type(u32(definition)) !== REQUIRED_CLASS) continue;
    const classFlags = u32(definition + 4);
    if (!(classFlags & 1) || classFlags & 0x400) return { found: true, usable: false, reason: 'generated class is not public and concrete' };
    let p = u32(definition + 24);
    if (!p) return { found: true, usable: false, reason: 'generated class has no class_data' };
    const sizes = [];
    for (let section = 0; section < 4; section++) {
      const [n, next] = leb(p); p = next; sizes.push(n);
    }
    for (let field = 0; field < sizes[0] + sizes[1]; field++) {
      [, p] = leb(p); [, p] = leb(p);
    }
    let methodIndex = 0;
    for (let method = 0; method < sizes[2]; method++) {
      let delta, flags, code;
      [delta, p] = leb(p); methodIndex += delta;
      [flags, p] = leb(p); [code, p] = leb(p);
      const m = methods.at(methodIndex);
      if (string(u32(m + 4)) !== '<init>' || type(u16(m)) !== REQUIRED_CLASS) continue;
      const proto = protos.at(u16(m + 2));
      const params = u32(proto + 8);
      if (type(u32(proto + 4)) !== 'V' || (params && u32(params) !== 0)) continue;
      if ((flags & 1) && !(flags & 8) && (flags & 0x10000) && code > 0 && code < dex.length) return { found: true, usable: true };
    }
    return { found: true, usable: false, reason: 'public executable no-argument constructor is absent' };
  }
  return { found: false, usable: false, reason: 'generated class is absent' };
}

function verifyStartupArchive(archive) {
  const matches = dexEntries(archive).map(({ name, bytes }) => ({ name, ...findWorkDatabaseConstructor(bytes) })).filter(d => d.found);
  if (matches.length !== 1 || !matches[0].usable) {
    throw new Error('Android startup gate failed: ' + (matches[0]?.reason ?? 'WorkDatabase_Impl missing or duplicated') + '. Do not publish this AAB.');
  }
  return matches[0].name;
}
if (require.main === module) {
  try {
    if (!process.argv[2]) throw new Error('Usage: node scripts/verify-android-startup.cjs <app.aab>');
    const dex = verifyStartupArchive(fs.readFileSync(process.argv[2]));
    console.log('VERIFIED: Android Room WorkDatabase_Impl public no-argument constructor in ' + dex);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { dexEntries, findWorkDatabaseConstructor, verifyStartupArchive };
