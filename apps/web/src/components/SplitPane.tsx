import { useRef, useState, type ReactNode } from "react";

/** Dois painéis com divisor arrastável; a proporção fica salva no localStorage. */
export function SplitPane({ left, right }: { left: ReactNode; right: ReactNode }) {
  const [ratio, setRatio] = useState(() => Number(localStorage.getItem("etp.split") ?? 0.48));
  const box = useRef<HTMLDivElement>(null);

  const onDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const el = box.current;
    if (!el) return;
    document.body.classList.add("dragging");
    const move = (ev: PointerEvent) => {
      const r = el.getBoundingClientRect();
      setRatio(Math.min(0.8, Math.max(0.2, (ev.clientX - r.left) / r.width)));
    };
    const up = () => {
      document.body.classList.remove("dragging");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setRatio((v) => {
        localStorage.setItem("etp.split", String(v));
        return v;
      });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <div className="split" ref={box}>
      <div className="split-left" style={{ width: `${ratio * 100}%` }}>
        {left}
      </div>
      <div className="split-handle" onPointerDown={onDown} onDoubleClick={() => setRatio(0.48)} />
      <div className="split-right">{right}</div>
    </div>
  );
}
