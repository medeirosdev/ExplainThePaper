import { useMemo } from "react";
import { tex } from "../lib/render";

/**
 * Ilustração animada do hero: uma janela com o paper à esquerda e cards sendo
 * "desenhados" à direita. Só CSS/SVG, sem imagens.
 */
export function HeroArt() {
  const eq = useMemo(
    () =>
      tex(
        String.raw`\mathrm{softmax}\!\left(\frac{\textcolor{#5B9BFF}{Q}\,\textcolor{#FF9F43}{K}^{\top}}{\sqrt{\textcolor{#B38CFF}{d_k}}}\right)\textcolor{#3DDC97}{V}`,
        true,
      ),
    [],
  );

  return (
    <div className="hero-art" aria-hidden="true">
      <div className="mock-window">
        <div className="mock-bar">
          <i />
          <i />
          <i />
          <span>attention-is-all-you-need.pdf</span>
        </div>
        <div className="mock-body">
          <div className="mock-paper">
            <div className="mp-title" />
            <div className="mp-sub" />
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="mp-line" style={{ width: `${88 - ((i * 13) % 30)}%` }} />
            ))}
            <div className="mp-line hl" />
            <div className="mp-line hl short" />
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="mp-line" style={{ width: `${92 - ((i * 17) % 34)}%` }} />
            ))}
            <div className="mp-figure">
              <div />
              <div />
              <div />
            </div>
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="mp-line" style={{ width: `${85 - ((i * 11) % 25)}%` }} />
            ))}
          </div>

          <div className="mock-cards">
            <div className="mock-card mc1">
              <span className="mc-tag t-svg">intuição</span>
              <svg viewBox="0 0 300 120" className="draw">
                <defs>
                  <marker id="ha" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                    <path d="M0 0L10 5L0 10z" fill="#9AA0A6" />
                  </marker>
                </defs>
                <rect x="10" y="40" width="56" height="40" rx="10" stroke="#5B9BFF" fill="#5B9BFF22" />
                <text x="38" y="65" fill="#5B9BFF">Q</text>
                <rect x="122" y="10" width="56" height="34" rx="10" stroke="#FF9F43" fill="#FF9F4322" />
                <text x="150" y="32" fill="#FF9F43">K₁</text>
                <rect x="122" y="76" width="56" height="34" rx="10" stroke="#FF9F43" fill="#FF9F4322" />
                <text x="150" y="98" fill="#FF9F43">K₂</text>
                <rect x="234" y="40" width="56" height="40" rx="10" stroke="#3DDC97" fill="#3DDC9722" />
                <text x="262" y="65" fill="#3DDC97">V</text>
                <path d="M68 56 Q95 30 118 27" stroke="#9AA0A6" markerEnd="url(#ha)" />
                <path d="M68 66 Q95 92 118 93" stroke="#9AA0A6" markerEnd="url(#ha)" strokeDasharray="4 4" />
                <path d="M180 27 Q210 34 230 52" stroke="#9AA0A6" markerEnd="url(#ha)" />
                <path d="M180 93 Q210 86 230 70" stroke="#9AA0A6" markerEnd="url(#ha)" />
                <text x="96" y="20" className="hand" fill="#FFD166">0.9</text>
                <text x="92" y="114" className="hand" fill="#9AA0A6">0.1</text>
              </svg>
            </div>

            <div className="mock-card mc2">
              <span className="mc-tag t-equation">equação</span>
              <div className="mc-eq" dangerouslySetInnerHTML={{ __html: eq }} />
              <div className="mc-terms">
                <span style={{ ["--c" as string]: "#5B9BFF" }}>o que procuro</span>
                <span style={{ ["--c" as string]: "#FF9F43" }}>o que ofereço</span>
                <span style={{ ["--c" as string]: "#3DDC97" }}>o que entrego</span>
              </div>
            </div>

            <div className="mock-card mc3">
              <span className="mc-tag t-widget">interativo</span>
              <div className="mc-widget">
                <div className="mc-bars">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <i key={i} style={{ animationDelay: `${i * -0.35}s` }} />
                  ))}
                </div>
                <div className="mc-slider">
                  <span>temperatura</span>
                  <div className="track">
                    <div className="thumb" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <svg className="hero-arrow" viewBox="0 0 160 90">
        <path d="M8 70 C 40 20, 100 10, 150 34" />
        <path d="M138 22 L151 34 L134 40" />
      </svg>
      <span className="hero-note">aha!</span>
    </div>
  );
}
