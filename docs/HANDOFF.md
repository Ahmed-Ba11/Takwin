# Handoff — Takween

Prompt for the next agent: continue Takween in `C:\Users\Ahmed\Desktop\Projects\Takwin` (branch main, repo Ahmed-Ba11/Takwin, live https://ahmed-ba11.github.io/Takwin/). Reply to the user in Saudi-friendly Arabic. Read README.md first (file map, commands), then docs/QA.md (what was and was not tested).

## User decisions
- Landing page `#/` introduces the site with «شاهد مثالًا»; writings live on `#/mine` as covers; a shared link shows its cover first, then opens into the full text. Apple-like: calm, big type, few elements, one purpose per page. Phone first, then laptop.
- **Never add drawn shapes, characters, faces or decorative icons** to templates, covers or pages (rejected twice). No landscapes, no line backgrounds, no bubbles. Design with type, kashida, colour, paper, glass and the writer's own photo.
- **Colours must be quiet and belong together.** They all come from `tools/art/palette.py` (OKLCH, one lightness and low chroma per role). Never hand-pick one.
- Simple clear MSA copy, no slogans. «ابدأ الكتابة» opens a blank page ready to type. The site's own font is Thmanyah only; writings have many fonts.
- No slides, no HTML export. PDF and images must look like the screen. Arabic-Indic digits, step numbers on the right.
- Select a word, sentence or paragraph, then format; what is applied is shown and one tap removes it.
- Liquid Glass through the `glisse` library.
- Texts stay on the device. Delete always has undo. The site must respond instantly.
- Push every change to main (it deploys). Never commit `desktop.ini`, `.claude/`, font binaries. Do not touch `fonts.css` or `legacy-v3.html`.

## Design of the code
- A document is a flat list of paragraphs: `{k, al, tn, sp, …, r: runs}`; a run is `{t, b, i, u, s, c, h, z, f, a}`. Only named tokens, never CSS. `cleanDoc` guards every way in (link, backup, paste, old data).
- One page look (`page.css`) for editor, reader and PDF. It must stay within html2canvas: literal colours (no `color-mix`), no CSS counters (`attr(data-n)`); `pages.js` works around the rest (frosted glass, glass titles, highlights over several lines, placed svg, font baselines).
- The page is 390 units wide (`--w`, `--u`), so a small copy (`.page.still`) is an exact thumbnail. `doc.design` holds look, bg, fr, hd, tf, bf, sz and the photo; `doc.cover` the outside; `doc.layers` the free pieces.
- IndexedDB `takween-library`/`docs`; items of version 5 are converted on open (`toItem`), the old draft once (`importOldDraft`).

## Traps
- glisse: segments are 84px wide unless `--lg-tab-width` is set (`Segments` in bits.jsx measures it and reverses items for RTL). `tools/build.mjs` patches a delayed measurement that throws after unmount; the build stops if glisse changes there.
- glisse menus act on pointerup; `main.jsx` swallows the browser click that follows, or it presses what was under the menu.
- Do not mark the animated background with `data-glisse-backdrop`: it halves the frame rate.
- The share sheet keeps one height on all tabs: if it shrinks under a tap, the tap lands outside and closes it.
- On phones the format tray replaces the keyboard with `inputmode="none"`; buttons use `holdFocus` so the selection survives.
- html2canvas measures fonts in their regular weight: `compose` loads it even when only bold is used, or titles shift up. Pages are drawn one at a time (Safari's canvas limit).

## Next, by priority
1. Test on a real iPhone and Android phone: keyboard and tray, share sheet, glass, long PDF.
2. Selectable text in the PDF.
3. Short links and publishing need a server: ask the user first.
