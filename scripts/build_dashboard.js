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
const html = head + t.slice(0, cut) + "\n</head>\n<body>\n" + t.slice(cut) + "\n</body>\n</html>\n";
fs.mkdirSync(path.join(ROOT, "docs"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "docs", "index.html"), html);
fs.writeFileSync(path.join(ROOT, "docs", ".nojekyll"), "");
console.log("docs/index.html written,", html.length, "bytes");
