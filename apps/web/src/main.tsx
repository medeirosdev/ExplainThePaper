import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource/kalam/400.css";
import "@fontsource/kalam/700.css";
import "katex/dist/katex.min.css";
import "./styles.css";
import { Library } from "./components/Library";
import { Reader } from "./components/Reader";
import { SettingsDialog } from "./components/SettingsDialog";

/** Roteamento por hash: funciona igual no navegador e dentro do app desktop (file:// / tauri://). */
function useHashRoute() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const m = hash.match(/^#\/paper\/([^/]+)/);
  return m ? { page: "paper" as const, id: decodeURIComponent(m[1]) } : { page: "library" as const };
}

function App() {
  const route = useHashRoute();
  const [settings, setSettings] = useState(false);
  return (
    <>
      {route.page === "paper" ? (
        <Reader key={route.id} id={route.id} onBack={() => (location.hash = "#/")} onSettings={() => setSettings(true)} />
      ) : (
        <Library onOpen={(id) => (location.hash = `#/paper/${encodeURIComponent(id)}`)} onSettings={() => setSettings(true)} />
      )}
      {settings && <SettingsDialog onClose={() => setSettings(false)} />}
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
