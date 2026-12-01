// Builds docs/index.html (the GitHub Pages dashboard) from the template, the core maths,
// the event data and the prepared example. Run: node scripts/build_dashboard.js
const fs = require("fs"), path = require("path");
const { loadData } = require("../agency/data");
const ROOT = path.join(__dirname, "..");
const j = o => JSON.stringify(o).replace(/<\//g, "<\\/");
let t = fs.readFileSync(path.join(__dirname, "dashboard_template.html"), "utf8");
const core = fs.readFileSync(path.join(ROOT, "agency", "core.js"), "utf8");
const examples = JSON.parse(fs.readFileSync(path.join(ROOT, "agency", "examples.json"), "utf8"));
const mod = (name, file) => `def(${JSON.stringify(name)}, function (require, module) {\n${fs.readFileSync(path.join(ROOT, "agency", file), "utf8")}\n});`;
const shim = `\nconst MODS = {};\n(function () {\n  const req = n => n === "./core" ? CORE : MODS[n.replace("./", "")];\n  function def(name, fn) { const module = { exports: {} }; fn(req, module); MODS[name] = module.exports; }\n  ${mod("agents", "agents.js")}\n  ${mod("brief", "brief.js")}\n})();\nconst AG = MODS.agents, BR = MODS.brief;\n`;
t = t.replace("/*CORE*/", () => core + shim).replace("/*DATA*/", () => j(loadData(ROOT))).replace("/*EXAMPLE*/", () => j(examples)).replace('/*HOST*/"claude"', '"pages"');
const head = `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n`;
// the template starts with <title>, <meta>, <link> and <style>: keep those in <head>, the rest in <body>
const cut = t.indexOf("</style>") + "</style>".length;
let html = head + t.slice(0, cut) + "\n</head>\n<body>\n" + t.slice(cut) + "\n</body>\n</html>\n";
// light theme to match the website (nowadays-style): map the original dark palette to the new one
const THEME = [
  ["color-scheme:dark", "color-scheme:light"],
  ["family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Jost:wght@300;400;500&", "family=Instrument+Serif:ital@0;1&"],
  ['"Cormorant Garamond"', '"Instrument Serif"'], ["Cormorant Garamond", "Instrument Serif"], ['"Jost"', '"Satoshi"'], ["font-family=\"Jost\"", "font-family=\"Satoshi\""], ["font-family=\"Jost,", "font-family=\"Satoshi,"],
  ["#D9B873", "#6B78F2"], ["#B8924B", "#4250D8"], ["#E6C98A", "#5D6AF0"], ["#C49C55", "#3A47CC"], ["#1A140C", "#FFFFFF"],
  ["#231C13", "#F5F5FD"], ["#15110D", "#FFFFFF"], ["#110E0B", "#FFFFFF"], ["#211A12", "#F7F7FE"], ["#16120E", "#FFFFFF"],
  ["#0D0B09", "#FBFAFD"], ["#141110", "#FFFFFF"], ["#1A1613", "#FFFFFF"], ["#211C17", "#F5F5FD"], ["#090807", "#FFFFFF"], ["#15110E", "#FFFFFF"],
  ["#F3EBDD", "#212127"], ["#E9E0D0", "#2E2D38"], ["#CFC5B3", "#4A4858"], ["#A39883", "#6E6B80"], ["#6F6656", "#9A98AA"],
  ["#C9A45C", "#5261EB"], ["#E6CC92", "#4250D8"], ["#8C7240", "#8B96F5"],
  ["#7A2433", "#C23B34"], ["#E59AA4", "#C23B34"], ["#D9737E", "#C23B34"], ["#8E3A44", "#F08A84"], ["#8DB59A", "#17875A"], ["#4F7A5D", "#4CC38A"], ["#E0B25E", "#A86A12"],
  ["rgba(201,164,92,", "rgba(82,97,235,"], ["rgba(243,235,221,", "rgba(33,33,39,"], ["rgba(13,11,9,", "rgba(251,250,253,"], ["rgba(217,115,126,", "rgba(194,59,52,"], ["rgba(141,181,154,", "rgba(23,135,90,"], ["rgba(224,178,94,", "rgba(168,106,18,"],
  ["rgba(122,36,51,", "rgba(194,59,52,"], ["rgba(0,0,0,.18)", "rgba(82,97,235,.035)"], ["rgba(0,0,0,.2)", "rgba(82,97,235,.04)"], ["rgba(5,4,3,.78)", "rgba(25,24,40,.42)"],
  ["rgba(120,170,140,", "rgba(255,170,205,"], ["rgba(110,140,170,", "rgba(140,200,180,"],
];
for (const [from, to] of THEME) html = html.split(from).join(to);
html = html.replace('<link href="https://fonts.googleapis.com', '<link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,600,700&display=swap">\n<link href="https://fonts.googleapis.com');
html = html.replace("</style>", "\n/* light-theme polish */\nbody{font-weight:400}.btn,.tab,.badge{border-radius:12px}.btn.primary{box-shadow:0 8px 18px -8px rgba(82,97,235,.55)}.card,.agent,.dos,.console,.kpis .kpi{box-shadow:0 1px 2px rgba(24,24,48,.04)}.hero canvas{opacity:.65}.log{color:#4A4858}\n</style>");
fs.mkdirSync(path.join(ROOT, "docs"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "docs", "dashboard.html"), html);
fs.writeFileSync(path.join(ROOT, "docs", ".nojekyll"), "");
console.log("docs/dashboard.html written,", html.length, "bytes");

// shared engine for the website, portals and ticket shop (docs/assets)
fs.mkdirSync(path.join(ROOT, "docs", "assets"), { recursive: true });
fs.copyFileSync(path.join(ROOT, "agency", "core.js"), path.join(ROOT, "docs", "assets", "core.js"));
fs.copyFileSync(path.join(ROOT, "agency", "automation.js"), path.join(ROOT, "docs", "assets", "automation.js"));
fs.writeFileSync(path.join(ROOT, "docs", "assets", "seed.js"), "// The example event (fictional), built from data/ by scripts/build_dashboard.js\nwindow.AARON_SEED = " + j(loadData(ROOT)) + ";\n");
console.log("docs/assets: core.js, automation.js, seed.js");

// Apps Script backend: one file = bridge + the same core maths and automation rules
const gs = fs.readFileSync(path.join(ROOT, "apps_script", "src", "bridge.gs"), "utf8")
  + "\n// ---- agency/core.js ----\n" + core
  + "\n// ---- agency/automation.js ----\n" + fs.readFileSync(path.join(ROOT, "agency", "automation.js"), "utf8");
fs.writeFileSync(path.join(ROOT, "apps_script", "Code.gs"), gs);
console.log("apps_script/Code.gs written,", gs.length, "bytes");
