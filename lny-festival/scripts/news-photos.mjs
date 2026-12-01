// Builds lib/news-photos.json from the photo folders in public/images/news/<article-slug>/.
//
// - Photos are ordered by filename: the first is the hero, the rest show after the text.
//   Prefix names to control the order, e.g. 01-hero.jpg, 02-crowd.jpg.
// - Optional captions.txt in the folder, one line per photo:  02-crowd.jpg: The crowd at TSB Arena
// - Each photo's size is recorded so the article never stretches it past its own resolution,
//   and portrait photos are flagged so they show whole instead of cropped.
// - `--resize` shrinks any photo wider or taller than 2400px in place (macOS `sips`), to keep the repo small.
//
// Runs automatically before `npm run dev` and `npm run build`.

import { execFileSync } from "node:child_process";
import { closeSync, existsSync, openSync, readSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const newsDir = join(root, "public/images/news");
const out = join(root, "lib/news-photos.json");
const resize = process.argv.includes("--resize");
const IMAGE = /\.(jpe?g|png|webp|avif)$/i;
const MAX = 2400;


/** Displayed width and height (after EXIF rotation) of a JPEG, PNG or WebP, read from the file header. */
function imageSize(file) {
  const fd = openSync(file, "r");
  const buf = Buffer.alloc(256 * 1024);
  const len = readSync(fd, buf, 0, buf.length, 0);
  closeSync(fd);
  const b = buf.subarray(0, len);

  // PNG
  if (b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };

  // WebP
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
    const chunk = b.toString("ascii", 12, 16);
    if (chunk === "VP8X") return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
    if (chunk === "VP8L") {
      const bits = b.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === "VP8 ") return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
  }

  // JPEG: walk the markers, noting the EXIF orientation and the frame size.
  if (b[0] === 0xff && b[1] === 0xd8) {
    let orientation = 1;
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1];
      const size = b.readUInt16BE(i + 2);
      if (marker === 0xe1 && b.toString("ascii", i + 4, i + 8) === "Exif") {
        const t = i + 10; // TIFF header
        const le = b.toString("ascii", t, t + 2) === "II";
        const u16 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
        const u32 = (o) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
        const ifd = t + u32(t + 4);
        for (let e = 0, n = u16(ifd); e < n; e++) {
          const entry = ifd + 2 + e * 12;
          if (u16(entry) === 0x0112) orientation = u16(entry + 8);
        }
      }
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        const height = b.readUInt16BE(i + 5);
        const width = b.readUInt16BE(i + 7);
        return orientation >= 5 ? { width: height, height: width } : { width, height };
      }
      i += 2 + size;
    }
  }
  return null;
}

const manifest = {};

if (existsSync(newsDir)) {
  for (const slug of readdirSync(newsDir).sort()) {
    const dir = join(newsDir, slug);
    if (!statSync(dir).isDirectory()) continue;

    const captions = {};
    const captionFile = join(dir, "captions.txt");
    if (existsSync(captionFile)) {
      for (const line of readFileSync(captionFile, "utf8").split("\n")) {
        const at = line.indexOf(":");
        if (at > 0) captions[line.slice(0, at).trim()] = line.slice(at + 1).trim();
      }
    }

    const all = readdirSync(dir);
    // Skip Finder duplicates ("photo 2.jpg" next to "photo.jpg").
    const isCopy = (f) => {
      const m = f.match(/^(.*) \d+(\.[^.]+)$/);
      return m !== null && all.includes(m[1] + m[2]);
    };
    const files = all
      .filter((f) => IMAGE.test(f) && !isCopy(f))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    if (files.length === 0) continue;

    if (resize) {
      for (const f of files) {
        const size = imageSize(join(dir, f));
        if (size && Math.max(size.width, size.height) <= MAX) continue;
        try {
          execFileSync("sips", ["--resampleHeightWidthMax", String(MAX), join(dir, f)], { stdio: "ignore" });
        } catch {
          // sips can't write some formats (e.g. WebP); leave the file as it is.
          console.warn(`news-photos: couldn't resize ${slug}/${f}`);
        }
      }
    }

    manifest[slug] = files.map((f) => {
      const size = imageSize(join(dir, f));
      return {
        src: `/images/news/${slug}/${f}`,
        ...(captions[f] && { caption: captions[f] }),
        ...(size && { width: size.width, height: size.height }),
        ...(size && size.height > size.width && { portrait: true }),
      };
    });
  }
}

writeFileSync(out, JSON.stringify(manifest, null, 2) + "\n");
const count = Object.values(manifest).reduce((n, p) => n + p.length, 0);
console.log(`news-photos: ${count} photos across ${Object.keys(manifest).length} articles`);
