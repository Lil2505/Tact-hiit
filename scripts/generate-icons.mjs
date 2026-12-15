// Génère les icônes PWA et les fichiers de marque à partir du monogramme « TH ».
// Usage : npm run icons
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

// Même géométrie que src/components/brand/Logo.tsx (MONOGRAM)
const M = {
  t: [
    { x: 82, y: 156, w: 154, h: 52 },
    { x: 133, y: 156, w: 52, h: 200 },
  ],
  h: [
    { x: 276, y: 156, w: 52, h: 200 },
    { x: 378, y: 156, w: 52, h: 200 },
  ],
  bar: { x: 276, y: 230, w: 154, h: 52 },
  r: 10,
};
const C = { background: "#101820", surface: "#1C2932", text: "#F4F6F5", primary: "#38C99A" };

const glyph = (scale) => {
  const t = (p, fill) => {
    const s = (v) => 256 + (v - 256) * scale;
    return `<rect x="${s(p.x)}" y="${s(p.y)}" width="${p.w * scale}" height="${p.h * scale}" rx="${M.r * scale}" fill="${fill}"/>`;
  };
  return [...M.t, ...M.h].map((p) => t(p, C.text)).join("") + t(M.bar, C.primary);
};

const icon = ({ rounded, scale, bg = C.background }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="${bg}"/>${glyph(scale)}</svg>`;

// Monogramme seul, fond transparent (version claire pour fonds sombres)
const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="64 140 384 232">${glyph(1)}</svg>`;

// Logo horizontal (texte Sora : nécessite la police, usage web / documents)
const horizontal = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 120">
  <g transform="translate(0 4) scale(0.21875)">${icon({ rounded: true, scale: 1, bg: C.surface }).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g>
  <text x="140" y="80" font-family="Sora, Inter, sans-serif" font-weight="700" font-size="64" letter-spacing="-2.2" fill="${C.text}">TACT<tspan fill="${C.primary}">’</tspan>HIIT</text>
</svg>`;

mkdirSync("public/icons", { recursive: true });
mkdirSync("public/brand", { recursive: true });
writeFileSync("src/app/icon.svg", icon({ rounded: true, scale: 1 }));
writeFileSync("public/brand/monogram-th.svg", mark);
writeFileSync("public/brand/icon-th.svg", icon({ rounded: true, scale: 1 }));
writeFileSync("public/brand/logo-horizontal.svg", horizontal);

const jobs = [
  ["public/icons/icon-192.png", 192, { rounded: true, scale: 1 }],
  ["public/icons/icon-512.png", 512, { rounded: true, scale: 1 }],
  // « maskable » : fond plein, monogramme dans la zone de sécurité (80 %)
  ["public/icons/maskable-512.png", 512, { rounded: false, scale: 0.74 }],
  ["src/app/apple-icon.png", 180, { rounded: false, scale: 0.86 }],
];
for (const [file, size, opts] of jobs) {
  await sharp(Buffer.from(icon(opts))).resize(size, size).png().toFile(file);
  console.log("✓", file);
}
