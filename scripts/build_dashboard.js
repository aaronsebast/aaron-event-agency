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
// "Afterglow" theme to match the website: keep the template's dark layout, swap gold for the aurora palette
// and use the self-hosted fonts (assets/fonts.css), so the dashboard makes no third-party font requests.
const THEME = [
  ['"Cormorant Garamond"', '"AaronNum","Syne"'], ["Cormorant Garamond", "Syne"], ['"Jost"', '"Inter"'], ["font-family=\"Jost\"", "font-family=\"Inter\""], ["font-family=\"Jost,", "font-family=\"Inter,"], ['"IBM Plex Mono",', ""],
  ["#D9B873", "#FF5CC8"], ["#B8924B", "#8B7DFF"], ["#E6C98A", "#3FE6E0"], ["#C49C55", "#7A6BFF"], ["#C9A45C", "#8B7DFF"], ["#E6CC92", "#B9B0FF"], ["#8C7240", "#5B4FD0"],
  ["#0D0B09", "#07070C"], ["#141110", "#0E0E17"], ["#1A1613", "#11111B"], ["#211C17", "#171725"], ["#090807", "#05050A"], ["#15110E", "#0F0F18"],
  ["#1A140C", "#0C0B18"], ["#231C13", "#141428"], ["#15110D", "#0E0E1A"], ["#110E0B", "#0B0B14"], ["#211A12", "#16162A"], ["#16120E", "#0F0F1C"],
  ["#F3EBDD", "#F5F4FB"], ["#E9E0D0", "#E4E2F0"], ["#CFC5B3", "#CFCDE0"], ["#A39883", "#A3A0BA"], ["#6F6656", "#8F8CA8"],
  ["rgba(201,164,92,", "rgba(139,125,255,"], ["rgba(243,235,221,", "rgba(245,244,251,"], ["rgba(13,11,9,", "rgba(7,7,12,"],
];
for (const [from, to] of THEME) html = html.split(from).join(to);
html = html.replace("</style>", "\n/* afterglow polish */\n.btn.primary{background:linear-gradient(100deg,#FF5CC8,#8B7DFF 45%,#3FE6E0);color:#0A0A12;border:0}.hero h1 em{background:linear-gradient(100deg,#FF5CC8,#8B7DFF,#3FE6E0);-webkit-background-clip:text;background-clip:text;color:transparent}\n</style>");
fs.mkdirSync(path.join(ROOT, "docs"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "docs", "dashboard.html"), html);
fs.writeFileSync(path.join(ROOT, "docs", ".nojekyll"), "");
console.log("docs/dashboard.html written,", html.length, "bytes");

// shared engine for the website, portals and ticket shop (docs/assets)
fs.mkdirSync(path.join(ROOT, "docs", "assets"), { recursive: true });
fs.copyFileSync(path.join(ROOT, "agency", "core.js"), path.join(ROOT, "docs", "assets", "core.js"));
fs.copyFileSync(path.join(ROOT, "agency", "automation.js"), path.join(ROOT, "docs", "assets", "automation.js"));
fs.copyFileSync(path.join(ROOT, "agency", "report.js"), path.join(ROOT, "docs", "assets", "report.js"));
fs.writeFileSync(path.join(ROOT, "docs", "assets", "seed.js"), "// The example event (fictional), built from data/ by scripts/build_dashboard.js\nwindow.AARON_SEED = " + j(loadData(ROOT)) + ";\n");
console.log("docs/assets: core.js, automation.js, seed.js");

// Apps Script backend: one file = bridge + the same core maths and automation rules
const gs = fs.readFileSync(path.join(ROOT, "apps_script", "src", "bridge.gs"), "utf8")
  + "\n// ---- agency/core.js ----\n" + core
  + "\n// ---- agency/automation.js ----\n" + fs.readFileSync(path.join(ROOT, "agency", "automation.js"), "utf8")
  + "\n// ---- agency/report.js ----\n" + fs.readFileSync(path.join(ROOT, "agency", "report.js"), "utf8");
fs.writeFileSync(path.join(ROOT, "apps_script", "Code.gs"), gs);
console.log("apps_script/Code.gs written,", gs.length, "bytes");
