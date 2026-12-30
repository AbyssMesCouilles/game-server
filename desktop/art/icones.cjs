// Dessine les icônes de saison et les range dans de vrais fichiers .ico (neuf tailles, du 16 au 256).
// node desktop/art/icones.cjs <dossier du banc (nav.cjs)> [planche.jpg]
// Sous 32 points, seul le P reste : les détails deviendraient une tache.
const path = require("node:path"), fs = require("node:fs"), R = path.join(__dirname, "../../");
const { browser } = require(path.join(process.argv[2], "nav.cjs"));
const P = "M31 18H55a22 22 0 0 1 0 44H47V83H31ZM47 33V47H54a7 7 0 0 0 0 -14Z", SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256];
const big = "M27 13H54a26 26 0 0 1 0 52H47V88H27ZM47 31V47H53a8 8 0 0 0 0 -16Z";
const cadre = (dedans, defs) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="c"><rect x="2" y="2" width="96" height="96" rx="23"/></clipPath>${defs}</defs><g clip-path="url(#c)">${dedans}</g></svg>`;
const SAISONS = {
  s1: n => cadre(n < 32
    ? `<rect width="100" height="100" fill="url(#g)"/><path d="${big}" fill="#fff" fill-rule="evenodd"/>`
    : `<rect width="100" height="100" fill="url(#ciel)"/><g fill="#ffd9e8"><circle cx="8" cy="80" r="17"/><circle cx="30" cy="90" r="17"/><circle cx="94" cy="74" r="18"/><circle cx="72" cy="88" r="18"/></g>
       <path d="${P}" transform="translate(2.5 5)" fill="#a8174f" fill-rule="evenodd"/><path d="${P}" transform="translate(0 2)" fill="url(#p)" fill-rule="evenodd"/>
       <path d="M31 14 28.5 3 37 8 43 .5 49 8 57.500 3 55 14Z" transform="translate(0 4)" fill="#ffc53a" stroke="#c87a12" stroke-width="1.200" stroke-linejoin="round"/>
       <g fill="#fff"><circle cx="16" cy="97" r="15"/><circle cx="39" cy="101" r="17"/><circle cx="62" cy="99" r="15"/><circle cx="86" cy="98" r="16"/></g>`,
    `<linearGradient id="ciel" x2="0" y2="1"><stop stop-color="#1f86d6"/><stop offset=".55" stop-color="#7fd8ee"/><stop offset="1" stop-color="#ffd3e2"/></linearGradient><linearGradient id="p" x2="0" y2="1"><stop stop-color="#ff6fa3"/><stop offset="1" stop-color="#e02d70"/></linearGradient><linearGradient id="g" x2="0" y2="1"><stop stop-color="#2f9be0"/><stop offset="1" stop-color="#ec4a86"/></linearGradient>`),
  // Nuit de la saison 1 : le P est une enseigne allumée, la couronne devient un croissant, les nuages gardent un lampion.
  "s1/nuit": n => cadre(n < 32
    ? `<rect width="100" height="100" fill="url(#g)"/><path d="${big}" fill="#ffe3a3" fill-rule="evenodd"/>`
    : `<rect width="100" height="100" fill="url(#ciel)"/><g fill="#fff"><circle cx="14" cy="20" r="1.8"/><circle cx="86" cy="58" r="1.6"/><circle cx="20" cy="46" r="1.300"/><circle cx="88" cy="34" r="1.200"/></g><circle cx="70" cy="24" r="24" fill="#ff9fc4" opacity=".22"/><path d="M75 7a16.500 16.500 0 1 0 13.500 26A13.500 13.500 0 0 1 75 7Z" fill="#ffe7bd"/>
       <g fill="#6a2f8e"><circle cx="6" cy="82" r="17"/><circle cx="30" cy="92" r="16"/><circle cx="95" cy="78" r="17"/><circle cx="72" cy="90" r="17"/></g>
       <path d="${P}" transform="translate(-4 4)" fill="none" stroke="#ff5fa8" stroke-width="13" stroke-linejoin="round" opacity=".38"/><path d="${P}" transform="translate(-4 4)" fill="#3a0f4a" stroke="#ff7fb8" stroke-width="5" stroke-linejoin="round" fill-rule="evenodd"/><path d="${P}" transform="translate(-4 4)" fill="url(#p)" fill-rule="evenodd"/>
       <g fill="#e883b4"><circle cx="16" cy="99" r="14"/><circle cx="40" cy="103" r="16"/><circle cx="64" cy="101" r="14"/><circle cx="88" cy="99" r="16"/></g><path d="M78 56v7" stroke="#ffd48a" stroke-width="2"/><ellipse cx="78" cy="71" rx="9" ry="8.500" fill="#ff9a4e"/><ellipse cx="78" cy="71" rx="4" ry="8.500" fill="#fff0b8"/>`,
    `<linearGradient id="ciel" x2="0" y2="1"><stop stop-color="#140e42"/><stop offset=".55" stop-color="#5c2787"/><stop offset="1" stop-color="#e0689c"/></linearGradient><linearGradient id="p" x2="0" y2="1"><stop stop-color="#fff6d8"/><stop offset="1" stop-color="#ffc06a"/></linearGradient><linearGradient id="g" x2="0" y2="1"><stop stop-color="#1c1250"/><stop offset="1" stop-color="#8a2f86"/></linearGradient>`),
  s0: n => cadre(n < 32
    ? `<rect width="100" height="100" fill="url(#g)"/><path d="${big}" fill="#ffeeb0" fill-rule="evenodd"/>`
    : `<rect width="100" height="100" fill="url(#ciel)"/><circle cx="50" cy="47" r="36" fill="#ffeab0"/><path d="M0 76 18 66V100H0ZM100 70 84 62V100H100Z" fill="#2a1238"/><rect y="86" width="100" height="14" fill="#1b0c26"/>
       <path d="${P}" transform="translate(2.200 3)" fill="#ff4fd0" fill-rule="evenodd"/><path d="${P}" transform="translate(-1.800 1)" fill="#38e6f0" fill-rule="evenodd"/><path d="${P}" transform="translate(0 2)" fill="#140a22" fill-rule="evenodd"/>`,
    `<linearGradient id="ciel" x2="0" y2="1"><stop stop-color="#1d2583"/><stop offset=".45" stop-color="#8a48c4"/><stop offset=".8" stop-color="#fb8a4e"/></linearGradient><linearGradient id="g" x2="0" y2="1"><stop stop-color="#262a92"/><stop offset="1" stop-color="#b2409e"/></linearGradient>`),
};
/** Image d'icône classique (BVRA, de bas en haut) : lisible par toutes les parties de Windows. */
function bmp(n, px) {
  const mask = Math.ceil(n / 32) * 4 * n, b = Buffer.alloc(40 + n * n * 4 + mask);
  b.writeUInt32LE(40, 0); b.writeInt32LE(n, 4); b.writeInt32LE(n * 2, 8); b.writeUInt16LE(1, 12); b.writeUInt16LE(32, 14); b.writeUInt32LE(n * n * 4 + mask, 20);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, j = 40 + ((n - 1 - y) * n + x) * 4; b[j] = px[i + 2]; b[j + 1] = px[i + 1]; b[j + 2] = px[i]; b[j + 3] = px[i + 3]; }
  return b;
}
function ico(list) {
  const head = Buffer.alloc(6 + 16 * list.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(list.length, 4); let at = head.length;
  list.forEach(([n, data], i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = n & 255; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(data.length, o + 8); head.writeUInt32LE(at, o + 12); at += data.length; });
  return Buffer.concat([head, ...list.map(l => l[1])]);
}
(async () => {
  const b = await browser(), p = await b.newPage({ viewport: { width: 1200, height: 620 } }), out = R + "public/img/launcher/", vues = [];
  try {
    for (const [s, draw] of Object.entries(SAISONS)) {
      const list = [];
      for (const n of SIZES) {
        const r = await p.evaluate(async ([svg, n]) => {
          const im = new Image(); im.src = "data:image/svg+xml," + encodeURIComponent(svg.replace("<svg ", `<svg width="${n}" height="${n}" `)); await im.decode();
          const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"); g.drawImage(im, 0, 0, n, n);
          return { px: [...g.getImageData(0, 0, n, n).data], url: c.toDataURL("image/png") };
        }, [draw(n), n]);
        list.push([n, n > 64 ? Buffer.from(r.url.split(",")[1], "base64") : bmp(n, r.px)]); vues.push([n, r.url]);
      }
      fs.mkdirSync(out + s, { recursive: true }); fs.writeFileSync(out + s + "/icone.ico", ico(list));
    }
    fs.copyFileSync(R + "desktop/src-tauri/icons/icon.ico", out + "icone.ico");
    if (process.argv[3]) {
      await p.setContent(`<body style="margin:0;background:linear-gradient(#20242c 50%,#e8ecf2 50%);display:flex;flex-wrap:wrap;gap:16px;align-items:center;padding:16px">${vues.map(([, u]) => `<img src="${u}">`).join("")}`);
      fs.writeFileSync(process.argv[3], await p.screenshot({ type: "jpeg", quality: 88 }));
    }
    console.log("icônes prêtes");
  } finally { await b.close(); }
})().catch(e => { console.log("ERR", e.message); process.exit(1); });
