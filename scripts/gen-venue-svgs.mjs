import fs from "node:fs";
import path from "node:path";

const dir = path.join(process.cwd(), "public", "images", "venues");
fs.mkdirSync(dir, { recursive: true });

const themes = [
  { name: "venue-ballroom.svg", c1: "#2a0826", c2: "#7a1647", accent: "#f6c358", title: "Grand Emerald Ballroom", sub: "Crystal Chandeliers & Acoustic Hall" },
  { name: "venue-convention.svg", c1: "#0f172a", c2: "#1d4ed8", accent: "#38bdf8", title: "Convention & Expo Auditorium", sub: "4K LED Stage & Tiered Acoustics" },
  { name: "venue-marriage.svg", c1: "#450a0a", c2: "#b91c1c", accent: "#fbbf24", title: "Heritage Marriage Mandapam", sub: "Carved Pillars & Floral Mandap" },
  { name: "venue-rooftop.svg", c1: "#1e1b4b", c2: "#6d28d9", accent: "#f472b6", title: "Skyline Rooftop Lounge", sub: "Open-Air Pergola & Cocktail Deck" },
  { name: "venue-party.svg", c1: "#3b0764", c2: "#db2777", accent: "#fde047", title: "Boutique Party Lounge", sub: "Ambient Lighting & DJ Sound Floor" },
  { name: "venue-lawn.svg", c1: "#052e16", c2: "#15803d", accent: "#fcd34d", title: "Resort Lawn & Glasshouse", sub: "Manicured Gardens & Poolside Deck" },
  { name: "venue-stage.svg", c1: "#31102f", c2: "#be185d", accent: "#fbbf24", title: "Custom Stage & Floral Decor", sub: "Bespoke Reception Staging" },
  { name: "venue-banquet.svg", c1: "#1c1917", c2: "#9a3412", accent: "#fdba74", title: "Fine-Dining Banquet Setup", sub: "Round-Table Seating & Catering Gallery" },
];

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

for (const t of themes) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${t.c1}"/>
      <stop offset="100%" stop-color="${t.c2}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="35%" r="55%">
      <stop offset="0%" stop-color="${t.accent}" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="${t.c1}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="750" fill="url(#g)"/>
  <rect width="1200" height="750" fill="url(#glow)"/>
  <g stroke="${t.accent}" stroke-opacity="0.28" fill="none" stroke-width="2">
    <path d="M120 650 V280 A140 140 0 0 1 400 280 V650"/>
    <path d="M460 650 V240 A140 140 0 0 1 740 240 V650"/>
    <path d="M800 650 V280 A140 140 0 0 1 1080 280 V650"/>
  </g>
  <g fill="${t.accent}" fill-opacity="0.75">
    <circle cx="260" cy="170" r="8"/><circle cx="600" cy="135" r="12"/><circle cx="940" cy="170" r="8"/>
    <circle cx="350" cy="120" r="3"/><circle cx="500" cy="95" r="4"/><circle cx="700" cy="95" r="4"/><circle cx="850" cy="120" r="3"/>
  </g>
  <rect x="0" y="560" width="1200" height="190" fill="#000000" fill-opacity="0.26"/>
  <line x1="80" y1="560" x2="1120" y2="560" stroke="${t.accent}" stroke-opacity="0.4" stroke-width="2"/>
  <g fill="#ffffff" fill-opacity="0.14">
    <ellipse cx="280" cy="610" rx="80" ry="22"/>
    <ellipse cx="600" cy="625" rx="105" ry="26"/>
    <ellipse cx="920" cy="610" rx="80" ry="22"/>
  </g>
  <text x="72" y="665" fill="#ffffff" font-family="system-ui,sans-serif" font-size="34" font-weight="700">${esc(t.title)}</text>
  <text x="72" y="705" fill="${t.accent}" font-family="system-ui,sans-serif" font-size="20" font-weight="500">${esc(t.sub)}</text>
</svg>`;
  fs.writeFileSync(path.join(dir, t.name), svg);
}
console.log("Generated", themes.length, "SVG venue illustrations");
