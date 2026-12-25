import { createRoot } from "react-dom/client";
import "../fonts.css";
import "@fontsource/noto-naskh-arabic/arabic-400.css";
import "@fontsource/noto-naskh-arabic/arabic-700.css";
import "@fontsource/aref-ruqaa/arabic-400.css";
import "@fontsource/aref-ruqaa/arabic-700.css";
import "@fontsource/el-messiri/arabic-400.css";
import "@fontsource/el-messiri/arabic-700.css";
import "glisse/styles.css";
import "./styles/page.css";
import "./styles/app.css";
import App from "./ui/App.jsx";

// A glisse menu acts as the finger lifts, and may be gone when the browser sends the click that follows:
// that click would then press whatever was under the menu.
let ghost = false;
addEventListener("pointerdown", () => (ghost = false), true);
addEventListener("click", (e) => {
  if (!e.isTrusted) ghost ||= !!e.target.closest?.('[role="menuitem"]');
  else if (ghost) {
    ghost = false;
    e.preventDefault();
    e.stopPropagation();
  }
}, true);

createRoot(document.getElementById("root")).render(<App />);
