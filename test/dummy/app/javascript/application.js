// The dummy app's editor, configured as Mat+'s lexxy_setup.js does.
import { configure } from "lexxy";
import MathSymbolsExtension, {
  CATEGORIES,
  ITEMS,
  findSymbol,
  forgetSearchFields,
  labelOf,
  previewLatex,
  localeData,
  registerLocale,
  resolveLocale,
  search,
  symbolSet,
} from "lexxy_math_symbols";
import { renderMath } from "lexxy-math";

const r = String.raw;

// The secondary-school level (liceum and technikum, matura basic and extended):
// "Podstawowe" plus what a pupil meets beyond it. The page's switch at the top
// (bin/dev) picks it; one preset per language, as a set's label is a string.
const SECONDARY = {
  categories: ["basic"],
  symbols: [
    r`\ln`,
    r`\log`,
    r`!`,
    r`\binom{}{}`,
    r`\overline{}`,
    r`\overrightarrow{}`,
    r`\widehat{}`,
    r`\cdots`,
    r`\circ`,
    r`\sim`,
    r`\cong`,
    r`\mid`,
    r`\langle`,
    r`\rangle`,
    r`\mathbb{N}`,
    r`\mathbb{Z}`,
    r`\mathbb{Q}`,
    r`\setminus`,
    r`\subseteq`,
    r`\neg`,
    r`\wedge`,
    r`\vee`,
    r`\forall`,
    r`\exists`,
    r`\Leftarrow`,
    r`\delta`,
    r`\varepsilon`,
    r`\varphi`,
    r`\theta`,
    r`\lambda`,
    r`\mu`,
    r`\sigma`,
    r`\omega`,
  ],
};

// `mathSymbols: null` in the default preset lets an editor's `math-symbols`
// attribute give a set (Lexxy reads only the default preset's keys from
// attributes). The other presets are the symbol sets' tests' (?preset=).
configure({
  global: { extensions: [MathSymbolsExtension] },
  default: { math: true, mathSymbols: null },
  liceum: { mathSymbols: { ...SECONDARY, label: "Liceum i technikum" } },
  liceum_en: { mathSymbols: { ...SECONDARY, label: "Secondary school" } },
  uczen: {
    mathSymbols: {
      categories: ["structures", "relations"],
      symbols: [r`\pi`, r`\le`, r`\left( \right)`, r`\frac`, r`\tfrac{}{}`],
      label: "Dla ucznia",
    },
  },
  podstawy: { mathSymbols: { categories: ["basic"] } },
  relacje: { mathSymbols: { categories: ["relations", "arrows"] } },
  greckie: { mathSymbols: { categories: ["greek"], recent: false } },
  kolory: { mathSymbols: { symbols: [r`\pi`, r`\kaGreen{}`], search: true } },
  wybrane: {
    mathSymbols: { symbols: [r`\le`, r`\left(‸\right)`, r`\sqrt`, r`\sum_{}^{}`], search: false },
  },
  bledy: {
    mathSymbols: { categories: ["basic", "nieznana"], symbols: [r`\nieistnieje`, r`\pi`] },
  },
});

// For the tests that read the catalog, the search and the languages.
window.lexxyMathSymbols = {
  CATEGORIES,
  ITEMS,
  findSymbol,
  forgetSearchFields,
  labelOf,
  previewLatex,
  localeData,
  registerLocale,
  resolveLocale,
  search,
  symbolSet,
  renderMath,
};
