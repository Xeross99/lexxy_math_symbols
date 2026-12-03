// Proves the palette has everything KaTeX can render: every symbol, macro,
// function and environment defined in KaTeX's source (the version
// lexxy-math bundles) must appear in catalog.js, except the commands in
// LEFT_OUT, which are not things a person picks from a palette.
//
//   yarn check-catalog
import fs from "node:fs";
import { createRequire } from "node:module";
import { CATEGORIES } from "../app/javascript/lexxy_math_symbols/catalog.js";

const LEFT_OUT = {
  "TeX programming": String.raw`\def \gdef \edef \xdef \let \futurelet \global \long \newcommand
    \renewcommand \providecommand \relax \noexpand \expandafter \message \errmessage \show \char
    \TextOrMath \bgroup \egroup \verb`.split(/\s+/),
  "need KaTeX's trust option, which lexxy-math leaves off": String.raw`\href \url \includegraphics
    \htmlClass \htmlId \htmlStyle \htmlData`.split(/\s+/),
  "the delimiters of math itself": [String.raw`\(`, "$", String.raw`\begin`, String.raw`\end`],
  "Unicode spellings of commands in the catalog":
    "≠ ∉ ⟂ ∌ ⌜ ⌝ ⌞ ⌟ © ® ⋮ ∷ ∹ ≔ ≕ ⩴ ⟦ ⟧ ⦃ ⦄ ⦵ · ? Α Β Ε Ζ Η Ι Κ Μ Ν Ο Ρ Τ Χ ı ȷ ℂ ℍ ℕ ℙ ℚ ℝ ℤ ℎ".split(
      " ",
    ),
  "KaTeX's plumbing behind \\, \\: and \\colon": [String.raw`\tmspace`, String.raw`\ordinarycolon`],
  "a coppa KaTeX itself cannot render (\\coppa is undefined)": [String.raw`\varcoppa`],
};

const require = createRequire(import.meta.url);
const source = fs.readFileSync(require.resolve("katex/dist/katex.mjs"), "utf8");
const literal = (text) => Function(`return ${text}`)();

const known = new Set();
for (const match of source.matchAll(
  /defineSymbol\(math, \w+, \w+, (?:"(?:[^"\\]|\\.)*"|null), "((?:[^"\\]|\\.)*)"/g,
)) {
  known.add(literal(`"${match[1]}"`));
}
for (const match of source.matchAll(/defineMacro\("((?:[^"\\]|\\.)*)"/g))
  known.add(literal(`"${match[1]}"`));
for (const match of source.matchAll(
  /define(?:Function|Environment)\(\{\s*type: "(\w+)",\s*names: \[([^\]]*)\]/g,
)) {
  const names = literal(`[${match[2]}]`);
  if (match[0].startsWith("defineEnvironment")) names.forEach((name) => known.add(`{${name}}`));
  else names.forEach((name) => known.add(name));
}

// Internal names: \@…, \\…, \operatorname@, \html@mathml, \tag@paren and
// such are KaTeX's plumbing, never typed.
const internal = (name) => /@/.test(name) || /^\\\\./.test(name) || /^\\DOTS[BIX]$/.test(name);
// Plain characters (+, (, ∑ …) are typed or listed as they are.
const command = (name) => name.startsWith("\\") || name.startsWith("{");

const catalog = new Set();
for (const item of CATEGORIES.flatMap((category) => category.items)) {
  for (const text of [item.insert, item.preview, ...item.aliases]) {
    for (const match of text.matchAll(/\\(?:[a-zA-Z]+\*?|.)/g)) {
      catalog.add(match[0]);
      catalog.add(match[0].replace(/\*$/, ""));
    }
    for (const match of text.matchAll(/\\begin\{([^}]+)\}/g)) catalog.add(`{${match[1]}}`);
    for (const char of text) catalog.add(char);
  }
}

const leftOut = new Set(Object.values(LEFT_OUT).flat());
const missing = [...known].filter(
  (name) =>
    !internal(name) &&
    !leftOut.has(name) &&
    !catalog.has(name) &&
    (command(name) || name.length === 1),
);
const stale = [...leftOut].filter((name) => !known.has(name));

if (stale.length) console.log(`LEFT_OUT names KaTeX does not define: ${stale.join(" ")}`);
if (missing.length) {
  console.log(`Missing from catalog.js (${missing.length}):\n${missing.join(" ")}`);
  process.exit(1);
}
const counted = [...known].filter((name) => !internal(name)).length;
console.log(`catalog.js covers all ${counted} KaTeX names (${leftOut.size} left out on purpose)`);
