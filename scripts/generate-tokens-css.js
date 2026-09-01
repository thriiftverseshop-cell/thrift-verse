#!/usr/bin/env node
/**
 * Generates global.css from constants/tokens.js.
 *
 * global.css only affects the WEB build, but it still has to agree with the
 * native tokens — so it is generated rather than hand-written. Never edit
 * global.css directly; edit constants/tokens.js and run:
 *
 *     npm run tokens:css
 */
const fs = require("fs");
const path = require("path");
const { colors, fonts, shadows } = require("../constants/tokens");

const kebab = (s) => s.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());

const vars = [];
vars.push("    /* Color */");
for (const [name, value] of Object.entries(colors)) {
  if (typeof value !== "string") continue;
  vars.push(`    --color-${kebab(name)}: ${value};`);
}
vars.push("");
vars.push("    /* Elevation */");
for (const [name, value] of Object.entries(shadows)) {
  vars.push(`    --shadow-${name.toLowerCase()}: ${value};`);
}

const css = `/* global.css */
/* =========================================================================
 * GENERATED FILE — DO NOT EDIT.
 * Source: constants/tokens.js   Regenerate: npm run tokens:css
 * ========================================================================= */
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
${vars.join("\n")}
  }

  /* Plus Jakarta Sans is the only family. */
  * {
    font-family: "${fonts.regular}";
  }

  html,
  body {
    background-color: var(--color-canvas);
    color: var(--color-ink);
  }
}
`;

const out = path.join(__dirname, "..", "global.css");
fs.writeFileSync(out, css);
console.log(`global.css generated from constants/tokens.js (${vars.length} vars)`);
