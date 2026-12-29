import { useEffect, useState } from "react";
import type { AgentKind, Settings } from "@etp/shared";
import { api } from "../api";

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const [s, setS] = useState<Settings>();
  const [agents, setAgents] = useState<Record<AgentKind, boolean>>();
  const [dataDir, setDataDir] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.settings().then(setS);
    api.health().then((h) => {
      setAgents(h.agents);
      setDataDir(h.dataDir);
    });
  }, []);

  if (!s) return null;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS({ ...s, [k]: v });

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <h2>Configurações</h2>

        <label className="field">
          <span>Agente</span>
          <div className="segmented">
            {(["claude", "agy"] as AgentKind[]).map((a) => (
              <button key={a} className={s.agent === a ? "active" : ""} onClick={() => set("agent", a)}>
                {a === "claude" ? "Claude Code" : "Antigravity"}
                <small>{agents ? (agents[a] ? "instalado" : "não encontrado") : "…"}</small>
              </button>
            ))}
          </div>
        </label>

        <div className="field-row">
          <label className="field">
            <span>Modelo do planner</span>
            <input
              placeholder={s.agent === "claude" ? "padrão (ex: opus)" : "padrão do agy"}
              value={s.plannerModel}
              onChange={(e) => set("plannerModel", e.target.value)}
            />
          </label>
          <label className="field">
            <span>Modelo das ilustrações</span>
            <input
              placeholder={s.agent === "claude" ? "padrão (ex: sonnet)" : "padrão do agy"}
              value={s.generatorModel}
              onChange={(e) => set("generatorModel", e.target.value)}
            />
          </label>
        </div>

        <label className="field">
          <span>Profundidade</span>
          <div className="segmented">
            {(
              [
                ["intuitive", "Intuitiva", "curioso, sem pré-requisitos"],
                ["undergrad", "Graduação", "álgebra linear e ML básico"],
                ["expert", "Especialista", "foco no que é novo"],
              ] as const
            ).map(([v, label, hint]) => (
              <button key={v} className={s.depth === v ? "active" : ""} onClick={() => set("depth", v)}>
                {label}
                <small>{hint}</small>
              </button>
            ))}
          </div>
        </label>

        <div className="field-row">
          <label className="field">
            <span>Idioma das explicações</span>
            <input value={s.language} onChange={(e) => set("language", e.target.value)} />
          </label>
          <label className="field">
            <span>Seções em paralelo</span>
            <input
              type="number"
              min={1}
              max={8}
              value={s.concurrency}
              onChange={(e) => set("concurrency", Number(e.target.value))}
            />
          </label>
        </div>

        <p className="muted small">
          As mudanças valem para as próximas gerações. Dados em <code>{dataDir}</code>
        </p>
        <div className="dialog-actions">
          <button className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="btn primary"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              await api.saveSettings(s);
              onClose();
            }}
          >
            Salvar
          </button>
        </div>
      </div>
    </div>
  );
}
