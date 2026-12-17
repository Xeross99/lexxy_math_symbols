<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero_dark.svg">
    <img src="docs/readme/hero.svg" width="540" alt="A formula being built by clicking symbols in the palette">
  </picture>
</p>

<h1 align="center">Lexxy Math Symbols</h1>

A symbol palette for math formulas in the [Lexxy](https://github.com/basecamp/lexxy) editor.
Click a symbol and it goes into the formula. You write in the formula as you see it, with no need to
know LaTeX.

It is an add-on to [lexxy-math](https://github.com/CharlieLeee/lexxy-math). lexxy-math puts formulas
into the text and saves them. This gem adds the palette and the editing in the formula panel, so saved
content stays exactly as lexxy-math writes it.

**[Try it in your browser →](https://xeross99.github.io/lexxy_math_symbols/)**

<img src="docs/palette.png" width="100%" alt="The formula panel: the quadratic formula being written, its empty denominator marked by a blue box, and the symbol palette below">

## Writing a formula

For teachers and pupils who only use the palette. The interface is in Polish or English, whichever
language the page is in.

1. Click a formula button on the toolbar: **Insert a formula within the text** / „Wstaw wzór w
   zdaniu” or **Insert a formula on its own line** / „Wstaw wzór w osobnym wierszu”. Or click an empty
   formula ("Click to write a formula" / „Kliknij, aby wpisać wzór”).
2. Click a symbol below the formula. A fraction, a root or a power comes with light **boxes**: the
   places still to fill in. A filled place gets a light frame.
3. Type on the keyboard. A blinking line shows where the next character goes, and the place you are
   writing in is **blue**. Click a box or a frame to write there (a click beside them goes to the
   nearest place), or click **Next blank** / „Następne miejsce →”.
4. **Backspace** deletes one symbol at a time. At the start of a place it moves to the place before it
   (from the denominator to the numerator). A fraction or a root disappears once all its places are
   empty. Whatever you type or delete, the formula never breaks.
5. Can't find a symbol? Search for it in your own words: "pierwiastek", "ułamek", "mniejsze lub
   równe", "square root". Or browse the tabs: point at a tab (or reach it with Tab) to see its name.
6. Click **Done** / „Gotowe” (or anywhere outside the panel) to save the formula. **Undo** /
   „Cofnij” takes back the last change.

A formula left empty disappears when you close it. To remove a finished one, put the cursor right after
it in the text and press Backspace.

Two fractions sit side by side in the **Basics** / „Podstawowe” tab. The plain **fraction** / „ułamek” shrinks to the
size of the letters in a formula within the text, so it does not stretch the line. The **large
fraction** / „duży ułamek” (`\dfrac`) keeps its full size there: use it when a fraction in a sentence
must stay easy to read, as in exam sheets. In a formula on its own line the two look the same. The
panel's preview draws every fraction large, so in a formula within the text a note under it says the
formula will be smaller in the text.

For a **system of equations** / „układ równań” click the tile with the brace: one equation per line;
**Next blank** takes you to the next line. A **piecewise function** / „funkcja klamrowa”
(„Macierze i układy” tab) has a second column for the conditions, e.g. x² for x ≥ 0.

Some templates (rows aligned at the equals sign, a numbered equation) work only in a formula on its
own line. In a formula within the text they are faded: close the formula and insert a new one with
**Insert a formula on its own line** / „Wstaw wzór w osobnym wierszu”.

You never have to see LaTeX. **Show code** / „Pokaż kod” is for those who know it: it shows the formula
as LaTeX code, which you can edit directly. While the code is shown, Backspace works as usual, one
character at a time.

## What you get

- **972 symbols in 18 tabs.** Everything KaTeX can draw. The **Basics** tab has what school uses most.
  Every symbol has a plain name in Polish and English (its tooltip).
- **Editing without LaTeX.** The code is hidden by default: you write in the formula itself, with boxes
  for empty places, frames round filled ones and a blinking cursor. Backspace and Delete remove whole
  pieces, so nothing typed can break the formula. **Show code** brings the LaTeX back, and the palette
  remembers the choice.
- **Search** in Polish or English (the editor's language), or by LaTeX command: "pierwiastek",
  "square root", `\sqrt`.
- **Templates with blanks.** A fraction, a root, a matrix. Click **Next blank** (or press Ctrl+]) to jump
  to the next empty place. Nested fractions stay large in the panel's preview, easy to click.
- **Selected text goes inside.** Select `x+1`, click the root, get `\sqrt{x+1}`.
- **Done** and **Undo** buttons.
- **Recently used** symbols, in the first tab.
- **Two toolbar buttons:** a formula in the text, a formula on its own line.
- Works on a **phone**, with the **keyboard** only, and with **screen readers**.

## Install

### Importmap

```ruby
# Gemfile
gem "lexxy_math_symbols"
```

```ruby
# config/importmap.rb
pin "lexxy", to: "lexxy.js"
pin "lexxy-math", to: "lexxy-math.js" # lexxy-math's standalone build in vendor/javascript
```

```js
// app/javascript/lexxy_setup.js
import { configure } from "lexxy";
import MathSymbolsExtension from "lexxy_math_symbols";

configure({
  global: { extensions: [MathSymbolsExtension] },
  default: { math: true },
});
```

```erb
<%# layout %>
<%= stylesheet_link_tag "lexxy", "lexxy_math_symbols/palette" %>
```

`MathSymbolsExtension` replaces lexxy-math's `MathExtension`. Have your own extension?
Then just `import "lexxy_math_symbols"`.

### esbuild

Point the `lexxy_math_symbols` alias at the gem's folder and add `nodePaths`, so `lexxy` and
`lexxy-math` come from your app's `node_modules`:

```js
// esbuild.config.mjs
alias: { lexxy_math_symbols: "<File.dirname(LexxyMathSymbols.javascript_path)>" },
nodePaths: ["node_modules"],
```

From the command line: `NODE_PATH=node_modules esbuild … --alias:lexxy_math_symbols=<folder>`.

Add the stylesheet as above.

## Show only some symbols

Good for pupils. Add `mathSymbols` to a Lexxy preset:

```js
configure({
  global: { extensions: [MathSymbolsExtension] },
  default: { math: true },
  student: {
    mathSymbols: {
      categories: ["basic", "structures"], // whole tabs
      symbols: ["\\le", "\\pi"], // single symbols, in one extra tab
      label: "For pupils", // that extra tab's name
      search: true, // false: no search box
      recent: true, // false: no "Recently used" tab
    },
  },
});
```

```erb
<%= form.rich_textarea :body, preset: "student" %>
```

Editors without the preset still show everything. A set is also stored per preset for "Recently used":
each set has its own list.

To give one editor a set without a preset, put it in the `math-symbols` attribute as JSON. Lexxy reads
an attribute only for keys of its `default` preset, so add `mathSymbols: null` there:

```js
configure({ default: { math: true, mathSymbols: null } });
```

```erb
<%= form.rich_textarea :body, "math-symbols": { categories: ["greek"], recent: false }.to_json %>
```

| Key | Tab |
|---|---|
| `basic` | Basics |
| `structures` | Fractions, powers, roots |
| `greek` | Greek letters |
| `delimiters` | Brackets |
| `functions` | Functions |
| `matrices` | Matrices and systems |
| `bigops` | Sums and integrals |
| `relations` | Relations |
| `binary` | Operations |
| `sets` | Sets and logic |
| `arrows` | Arrows |
| `accents` | Hats, bars and dots over letters |
| `fonts` | Fonts and text |
| `misc` | Dots, angles, shapes and more |
| `negated` | Crossed-out signs |
| `letters` | The number e and special letters |
| `spacing` | Space between symbols |
| `styles` | Colors, boxes and strike-outs |

> [!NOTE]
> This limits the palette, not what can be typed. A pupil can still type any LaTeX by hand.

> [!NOTE]
> Changed in this version: the template `\begin{cases} ‸ & \\ & \end{cases}` (two columns) is now the
> **piecewise function** / „funkcja klamrowa”. The **system of equations** / „układ równań” is
> `\begin{cases} ‸ \\ \end{cases}`, one column. A set listing the old insert in `symbols`, and a
> "Recently used" list that has it, now show the piecewise function.

## Languages

Polish (`pl`) and English (`en`) are built in. The palette follows the nearest `lang` attribute:
on the editor, else on `<html>`. No `lang` at all means Polish. Every symbol has a Polish and an English
name.

Add another language with `registerLocale`. Anything you leave out falls back to English.

```js
import { registerLocale } from "lexxy_math_symbols";

registerLocale("de", {
  strings: { searchPlaceholder: "Suchen: Wurzel, Bruch, Alpha…" },
  categories: { basic: "Grundlagen" },
  keywords: { "\\sqrt{}": "Wurzel" },
});
```

All the keys are in [`locales/en.js`](app/javascript/lexxy_math_symbols/locales/en.js).

## Keyboard

| Keys | What it does |
|---|---|
| Tab | Formula → **Undo**, **Next blank**, **Show code**, **Done** → search → tabs → symbols |
| Arrows | In the formula: move piece by piece. In the palette: move between tabs and symbols |
| Home / End | Start / end of the formula |
| Enter | Insert the symbol (in search: the first result) |
| Backspace / Delete | With the code hidden: remove one symbol; at the edge of a place, move to the place before / after it; a fraction or root whose places are all empty goes as a whole. After **Show code**: an ordinary Backspace / Delete in the LaTeX code |
| Ctrl+] / Ctrl+Shift+] | Next / previous blank |
| Ctrl+Z / Cmd+Z | Undo |
| Esc | Clear the search, then save and close |
| Ctrl+Enter / Cmd+Enter | Save and close |

## Development

```sh
bin/dev              # try it by hand: http://localhost:3001
bin/test             # tests (headless Chrome)
yarn check-catalog   # does the catalog cover KaTeX?
bin/check-package    # does the gem have all its files?
bin/build-demo       # the GitHub Pages demo, into _site
```

`bin/dev` runs the test app with a text full of formulas. Dropdowns at the top switch the symbol set
(all, or secondary school) and the language, and the saved HTML is shown beside the editor.

The tests run Chrome's stable release: on the first run Selenium downloads Chrome for Testing into
`~/.cache/selenium`. Some of them measure the preview with KaTeX's own stylesheet and fonts, so run
`yarn install` first. `frames_catalog_test.rb` checks that every frame stands evenly, for every template
of the catalog.

## License

MIT. See [LICENSE](LICENSE).
