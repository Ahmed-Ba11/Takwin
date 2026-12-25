import { lazy, Suspense, useEffect, useState } from "react";
import { Toaster, ready, useRoute, store } from "./bits.jsx";
import Home from "./Home.jsx";
import Landing from "./Landing.jsx";

const load = { write: () => import("./Write.jsx"), read: () => import("./Read.jsx") };
const Write = lazy(load.write);
const Read = lazy(load.read);

export default function App() {
  const [ok, setOk] = useState(false);
  const [screen, arg] = useRoute();
  useEffect(() => {
    ready.then(() => setOk(true));
    // The editor is fetched while the home page is idle, so opening a text feels instant.
    (window.requestIdleCallback || setTimeout)(() => (load.write(), load.read()));
  }, []);
  useEffect(() => {
    scrollTo(0, 0);
    if (ok && screen !== "w") store.dropEmpty(screen === "p" ? arg : null);
    if (!["w", "p", "r"].includes(screen)) document.title = "تكوين";
  }, [screen, arg, ok]);
  if (!ok && screen !== "r") return null;
  return (
    <>
      <Suspense fallback={null}>
        {screen === "w" ? <Write key={arg} id={arg} /> : screen === "p" ? <Read key={arg} id={arg} /> : screen === "r" ? <Read key={arg} code={arg} /> : screen === "mine" ? <Home /> : <Landing />}
      </Suspense>
      <Toaster />
    </>
  );
}
