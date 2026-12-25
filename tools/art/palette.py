"""Takween's colours, all made in OKLCH so every look has the same calm: one lightness and one low chroma per role, only the hue changes.
Run: python tools/art/palette.py   (rewrites the colours in src/lib/doc.js, src/lib/render.js and the two style sheets)"""
import math, re, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]

def ok(L, C, h):
    a, b = C * math.cos(math.radians(h)), C * math.sin(math.radians(h))
    l, m, s = (L + .3963377774*a + .2158037573*b)**3, (L - .1055613458*a - .0638541728*b)**3, (L - .0894841775*a - 1.291485548*b)**3
    rgb = (4.0767416621*l - 3.3077115913*m + .2309699292*s, -1.2684380046*l + 2.6097574011*m - .3413193965*s, -.0041960863*l - .7034186147*m + 1.707614701*s)
    f = lambda v: 12.92*v if v <= .0031308 else 1.055*v**(1/2.4) - .055
    return "#" + "".join("%02x" % round(255*min(1, max(0, f(max(0, v))))) for v in rgb)

# name: (label, hue, strength of colour, lightness of the ground)
LIGHT = {"paper": ("ورق", 85, .7, .905), "white": ("نقي", 250, .5, .925), "sky": ("سماء", 240, 1, .85), "olive": ("زيتون", 118, 1, .865), "forest": ("غابة", 160, 1, .80),
         "sea": ("بحر", 205, .9, .855), "rose": ("ورد", 12, .9, .875), "wine": ("عنّابي", 14, 1.15, .775), "peach": ("مشمش", 55, 1.1, .88), "sand": ("رمل", 80, 1.05, .87),
         "lavender": ("خزامى", 295, .95, .865), "gray": ("رمادي", 85, .16, .87)}
DARK = {"ink": ("حبر", 260, 285, 1, .265), "night": ("ليل", 75, 255, .3, .215)}
looks = []
for k, (n, h, s, g) in LIGHT.items():
    pure = k == "white"
    v = [ok(1 if pure else .967, 0 if pure else .011*s, h), ok(.27, .026*s, h), ok(.47, .03*s, h), ok(.44, .075*s if k != "gray" else .012, h), ok(.885, .018*s, h), ok(.93, .016*s, h), ok(.37, .045*s, h), ok(.967, .012, 85)]
    ground = [ok(g, .042*s, h), ok(.958, .015*s, h), ok(g - .055, .05*s, h + (14 if k != "gray" else 0))]
    looks.append(f'  {k}: L("{n}", ' + ", ".join(f'"{c}"' for c in v) + ", [" + ", ".join(f'"{c}"' for c in ground) + "]),")
for k, (n, h, h2, s, b) in DARK.items():
    v = [ok(b, .034*s, h), ok(.945, .012, 85), ok(.77, .02, h), ok(.83, .055, h), ok(b + .11, .035*s, h), ok(b + .055, .034*s, h), ok(b - .06, .03*s, h), ok(.945, .012, 85)]
    ground = [ok(b + .115, .055*s, h), ok(b + .03, .036*s, h), ok(b + .12, .05*s, h2)]
    looks.append(f'  {k}: L("{n}", ' + ", ".join(f'"{c}"' for c in v) + ", [" + ", ".join(f'"{c}"' for c in ground) + "], true),")

HUES = {"red": 22, "orange": 52, "yellow": 86, "green": 148, "blue": 248, "violet": 295, "gray": 260}
def tone(L, C): return {k: ok(L, C*(.12 if k == "gray" else 1.15 if k == "yellow" else 1), h) for k, h in HUES.items()}
obj = lambda t: "{ " + ", ".join(f'{k}: "{v}"' for k, v in t.items()) + " }"
pair = lambda a, b: "{ " + ", ".join(f'{k}: ["{a[k]}", "{b[k]}"]' for k in a) + " }"

p = ROOT/"src/lib/doc.js"; s = p.read_text("utf-8")
s = re.sub(r"export const LOOKS = \{\n.*?\n\};", lambda m: "export const LOOKS = {\n" + "\n".join(looks) + "\n};", s, count=1, flags=re.S); p.write_text(s, "utf-8", newline="\n")
p = ROOT/"src/lib/render.js"; s = p.read_text("utf-8")
s = re.sub(r"const HUE = \[\n.*?\n\];", lambda m: f"const HUE = [\n  {pair(tone(.875, .06), tone(.55, .095))},\n  {pair(tone(.45, .06), tone(.82, .07))},\n];", s, count=1, flags=re.S)
s = re.sub(r"const TINT = \[\n.*?\n\];", lambda m: f"const TINT = [\n  {obj(tone(.48, .095))},\n  {obj(tone(.82, .07))},\n];", s, count=1, flags=re.S); p.write_text(s, "utf-8", newline="\n")
line = lambda x, t: "  " + " ".join(f"--{x}-{k}: {v};" for k, v in t.items())
p = ROOT/"src/styles/page.css"; s = p.read_text("utf-8")
for x, light, dark in (("c", tone(.47, .095), tone(.82, .07)), ("h", tone(.9, .05), tone(.42, .055)), ("t", tone(.945, .02), tone(.325, .026))):
    todo = [light, dark]
    s = re.sub(rf"^  --{x}-red:.*$", lambda m: line(x, todo.pop(0)), s, flags=re.M)
p.write_text(s, "utf-8", newline="\n")
p = ROOT/"src/styles/app.css"; s = p.read_text("utf-8")
for x, t in (("c", tone(.53, .1)), ("h", tone(.88, .065)), ("t", tone(.915, .032))):
    s = re.sub(rf'\[data-sw="{x}-(\w+)"\] \{{ background: #\w+; \}}', lambda m: f'[data-sw="{x}-{m[1]}"] {{ background: {t[m[1]]}; }}', s)
p.write_text(s, "utf-8", newline="\n")
if __name__ == "__main__": print("\n".join(looks))
