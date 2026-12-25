# Handoff — Takween

Prompt for the next agent: continue Takween in `C:\Users\Ahmed\Desktop\Projects\Takwin` (branch main, repo Ahmed-Ba11/Takwin, live https://ahmed-ba11.github.io/Takwin/). Reply to the user in Saudi-friendly Arabic. Read README.md first (file map, commands), then docs/QA.md (what was and was not tested).

## User decisions
- A blog that gathers everything someone writes. Phone first, then laptop. Smooth, simple, Apple-like; one purpose per page; few elements.
- Simple clear MSA copy, no slogans. No sample text on the front page. «ابدأ الكتابة» opens a blank page.
- No slides, no HTML export. PDF must look like the screen. Arabic-Indic digits, step numbers on the right.
- Select a word, sentence or paragraph, then format; removing formatting must be obvious.
- Liquid Glass through the `glisse` library. No bubbles/orbs in the background.
- Texts stay on the device. Delete always has undo. The site must respond instantly.
- Push every change to main (it deploys). Never commit `desktop.ini`, `.claude/`, font binaries. Do not touch `fonts.css` or `legacy-v3.html`.

## Design of the code
- A document is a flat list of paragraphs: `{k, al, tn, sp, …, r: runs}`; a run is `{t, b, i, u, s, c, h, z, f, a}`. Only named tokens, never CSS. `cleanDoc` guards every way in (link, backup, paste, old data).
- One page look (`page.css`) for editor, reader and PDF. It must stay within html2canvas: literal colours (no `color-mix`), no CSS counters (`attr(data-n)`), no backdrop-filter.
- IndexedDB `takween-library`/`docs`; items of version 5 are converted on open (`toItem`), the old draft once (`importOldDraft`).

## Traps
- glisse: segments are 84px wide unless `--lg-tab-width` is set (`Segments` in bits.jsx measures it and reverses items for RTL). `tools/build.mjs` patches a delayed measurement that throws after unmount; the build stops if glisse changes there.
- glisse menus act on pointerup; `main.jsx` swallows the browser click that follows, or it presses what was under the menu.
- Do not mark the animated background with `data-glisse-backdrop`: it halves the frame rate.
- The share sheet keeps one height on all tabs: if it shrinks under a tap, the tap lands outside and closes it.
- On phones the format tray replaces the keyboard with `inputmode="none"`; buttons use `holdFocus` so the selection survives.
- PDF draws four pages per html2canvas call (Safari's canvas limit) and turns each into a JPEG at once.

## Next, by priority
1. Test on a real iPhone and Android phone: keyboard and tray, share sheet, glass, long PDF.
2. Selectable text in the PDF.
3. Short links and publishing need a server: ask the user first.
