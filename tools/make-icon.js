// Génère l'icône du jeu (PNG 1024x1024) sans dépendance.
const fs = require("fs"), zlib = require("zlib");
const S = 1024, px = Buffer.alloc(S * S * 4);
const set = (x, y, [r, g, b, a]) => { const i = (y * S + x) * 4; px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = a; };
const BG = [13, 17, 23, 255], ACC = [242, 179, 61, 255], CLEAR = [0, 0, 0, 0];
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
  const R = 200, cx = Math.min(Math.max(x, R), S - R), cy = Math.min(Math.max(y, R), S - R);
  const inside = (x - cx) ** 2 + (y - cy) ** 2 <= R * R;
  let c = inside ? BG : CLEAR;
  if (inside) {
    // Lettre P
    const stem = x >= 330 && x <= 450 && y >= 230 && y <= 800;
    const dx = x - 520, dy = y - 410, d = Math.hypot(dx, dy);
    const bowl = x >= 390 && ((x <= 520 && ((y >= 230 && y <= 340) || (y >= 480 && y <= 590))) || (x > 520 && d <= 180 && d >= 70));
    if (stem || bowl) c = ACC;
    if (y >= 860 && y <= 890 && x >= 330 && x <= 700) c = ACC; // trait
  }
  set(x, y, c);
}
const raw = Buffer.alloc(S * (S * 4 + 1));
for (let y = 0; y < S; y++) { raw[y * (S * 4 + 1)] = 0; px.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4); }
const crc = b => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ~c >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4); ihdr[8] = 8; ihdr[9] = 6;
fs.writeFileSync(process.argv[2] || "icon.png", Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]));
