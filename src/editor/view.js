import { EditorState, Plugin, PluginKey, TextSelection } from "prosemirror-state";
import { EditorView, Decoration, DecorationSet } from "prosemirror-view";
import { history, undo, redo } from "prosemirror-history";
import { keymap } from "prosemirror-keymap";
import { baseKeymap, chainCommands } from "prosemirror-commands";
import { inputRules, InputRule } from "prosemirror-inputrules";
import { dropCursor } from "prosemirror-dropcursor";
import { gapCursor } from "prosemirror-gapcursor";
import { schema, docToNode, nodeToDoc } from "./schema.js";
import * as cmd from "./commands.js";
import { direction, localDigits } from "../lib/text.js";
import { parsePlain } from "../lib/plain.js";
import { statSpan } from "../lib/render.js";

const P = schema.nodes.p;

/** Direction, numbers and prompts are drawn over the text, never stored in it. */
function decorate(state, ctx) {
  const out = [];
  let n = 0, last = null;
  const only = state.doc.childCount === 2;
  state.doc.forEach((node, pos, i) => {
    const text = node.textContent;
    const at = { dir: direction(text) };
    if (node.type.name === "title") {
      if (ctx.by)
        out.push(Decoration.widget(pos + node.nodeSize, () => {
          const el = document.createElement("p");
          el.className = "t-by";
          el.contentEditable = "false";
          el.textContent = ctx.by;
          return el;
        }, { side: -1, key: "by" + ctx.by, ignoreSelection: true }));
      if (!text) Object.assign(at, { class: "is-empty", "data-ph": ctx.titlePrompt });
      else out.push(Decoration.inline(pos + 1, pos + node.nodeSize - 1, { class: "t-in" }));
    } else if (node.type === P) {
      const { k, ph } = node.attrs;
      n = k === "ol" || k === "step" ? (k === last ? n + 1 : 1) : 0;
      last = k;
      if (n) at["data-n"] = localDigits(n, at.dir);
      if (!node.content.size) Object.assign(at, { class: "is-empty", "data-ph": ph || (only ? "اكتب هنا…" : "") });
      if (k === "stat") {
        const s = statSpan(text);
        if (s) out.push(Decoration.inline(pos + 1 + s[0], pos + 1 + s[1], { class: "t-num" }));
      }
      if (k === "check")
        out.push(Decoration.widget(pos + 1, (view) => {
          const el = document.createElement("span");
          el.className = "t-tick";
          el.contentEditable = "false";
          el.setAttribute("role", "checkbox");
          el.setAttribute("aria-checked", String(!!node.attrs.ck));
          el.setAttribute("aria-label", "منجزة");
          el.addEventListener("mousedown", (e) => e.preventDefault());
          el.addEventListener("click", () => {
            const p = view.posAtDOM(el, 0) - 1;
            const cur = view.state.doc.nodeAt(p);
            if (cur?.type === P) view.dispatch(view.state.tr.setNodeMarkup(p, null, { ...cur.attrs, ck: cur.attrs.ck ? 0 : 1 }));
          });
          return el;
        }, { side: -1, key: `tick${node.attrs.ck}`, ignoreSelection: true }));
    } else last = null;
    out.push(Decoration.node(pos, pos + node.nodeSize, at));
  });
  return DecorationSet.create(state.doc, out);
}

const looks = (ctx) =>
  new Plugin({
    state: {
      init: (_, s) => decorate(s, ctx),
      apply: (tr, old, _, s) => (tr.docChanged || tr.getMeta("page") ? decorate(s, ctx) : old),
    },
    props: { decorations(s) { return this.getState(s); } },
  });

/** Keeps the selection visible while a panel, not the text, has the focus. */
export const focusKey = new PluginKey("focus");
const heldSelection = new Plugin({
  key: focusKey,
  state: { init: () => true, apply: (tr, v) => tr.getMeta(focusKey) ?? v },
  props: {
    decorations(s) {
      const { from, to, empty } = s.selection;
      return this.getState(s) || empty ? null : DecorationSet.create(s.doc, [Decoration.inline(from, to, { class: "t-held" })]);
    },
    handleDOMEvents: {
      focus: (v) => void v.dispatch(v.state.tr.setMeta(focusKey, true)),
      blur: (v) => void v.dispatch(v.state.tr.setMeta(focusKey, false)),
    },
  },
});

const kindRule = (re, k, attrs) =>
  new InputRule(re, (state, m, start, end) => {
    const $s = state.doc.resolve(start);
    if ($s.parent.type !== P || $s.parent.attrs.k !== "p") return null;
    return state.tr.delete(start, end).setNodeMarkup($s.before(), null, { ...$s.parent.attrs, k, ...attrs?.(m) });
  });
const rules = inputRules({
  rules: [
    kindRule(/^#\s$/, "h1"), kindRule(/^##\s$/, "h2"), kindRule(/^[-*•]\s$/, "ul"), kindRule(/^[1١][.)ـ-]\s$/, "ol"),
    kindRule(/^>\s$/, "quote"), kindRule(/^\[( |x)?\]\s$/, "check", (m) => ({ ck: m[1] === "x" ? 1 : 0 })),
    kindRule(/^\?\?\s$/, "q"), kindRule(/^!!\s$/, "a"),
    new InputRule(/^(---|ـــ|\*\*\*)$/, (state, m, start, end) => {
      const $s = state.doc.resolve(start);
      if ($s.parent.type !== P) return null;
      const pos = $s.before();
      const tr = state.tr.replaceWith(pos, $s.after(), [schema.nodes.hr.create({ v: m[1] === "***" ? "star" : "line" }), P.create()]);
      return tr.setSelection(TextSelection.create(tr.doc, pos + 2));
    }),
  ],
});

/** Paste keeps structure and drops everything else; plain text is read for bullets, numbers and headings. */
const paste = new Plugin({
  props: {
    handlePaste(view, e) {
      const data = e.clipboardData;
      const file = [...(data?.files || [])].find((f) => f.type.startsWith("image/"));
      if (file && view.props.onImage) return view.props.onImage(file), true;
      if (data?.getData("text/html")) return false;
      const text = data?.getData("text/plain") || "";
      if (!/\n/.test(text.trim()) || view.state.selection.$from.parent.type !== P) return false;
      return cmd.insertBlocks(parsePlain(text))(view.state, view.dispatch);
    },
    handleDrop(view, e) {
      const file = [...(e.dataTransfer?.files || [])].find((f) => f.type.startsWith("image/"));
      return file && view.props.onImage ? (e.preventDefault(), view.props.onImage(file), true) : false;
    },
  },
});

const mark = (name) => cmd.toggleMark(name);
const keys = {
  Enter: cmd.enter, "Shift-Enter": cmd.lineBreak, Backspace: chainCommands(cmd.backspace, baseKeymap.Backspace),
  "Mod-z": undo, "Mod-y": redo, "Mod-Shift-z": redo,
  "Mod-b": mark("b"), "Mod-i": mark("i"), "Mod-u": mark("u"), "Mod-Shift-x": mark("s"), "Mod-Shift-h": cmd.toggleMark("h", "yellow"),
  "Mod-\\": cmd.clearFormat, "Mod-Space": cmd.clearFormat,
  "Mod-Alt-0": cmd.setKind("p"), "Mod-Alt-1": cmd.setKind("h1"), "Mod-Alt-2": cmd.setKind("h2"),
  "Alt-ArrowUp": cmd.moveBlock(-1), "Alt-ArrowDown": cmd.moveBlock(1),
};

export function createEditor(mount, { doc, titlePrompt, onChange, onState, onImage }) {
  const ctx = { titlePrompt, by: doc.by };
  const state = EditorState.create({
    doc: docToNode(doc),
    plugins: [rules, keymap(keys), keymap(baseKeymap), history({ newGroupDelay: 600 }), looks(ctx), heldSelection, paste, dropCursor({ color: "currentColor", width: 2 }), gapCursor()],
  });
  const view = new EditorView(mount, {
    state,
    onImage,
    attributes: { class: "t-body", role: "textbox", "aria-multiline": "true", "aria-label": "نص الكتابة", spellcheck: "true", autocapitalize: "sentences", enterkeyhint: "enter" },
    dispatchTransaction(tr) {
      const next = view.state.apply(tr);
      view.updateState(next);
      if (tr.docChanged) onChange?.(() => nodeToDoc(view.state.doc));
      onState?.(next, tr);
    },
  });
  return {
    view,
    run(command, { focus = true } = {}) {
      const ok = command(view.state, view.dispatch);
      if (focus && !view.hasFocus()) view.focus();
      return ok;
    },
    setBy(by) {
      ctx.by = by;
      view.dispatch(view.state.tr.setMeta("page", true));
    },
    undo: () => undo(view.state, view.dispatch),
    redo: () => redo(view.state, view.dispatch),
    getDoc: () => nodeToDoc(view.state.doc),
    destroy: () => view.destroy(),
  };
}
