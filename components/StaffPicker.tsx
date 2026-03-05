"use client";

import { useMemo, useState } from "react";

type Mode = "chord" | "scale";

function normalizeNote(input: string) {
  const s = input.trim().toUpperCase().replace(/[0-9]/g, "");
  if (!s) return "";
  const m = s.match(/^([A-G])([#B])?$/);
  if (!m) return "";
  const letter = m[1];
  const acc = m[2] === "B" ? "b" : m[2] || "";
  return letter + acc;
}

// Canonical interno (preferimos sustenidos)
const SHARP_EQUIV: Record<string, string> = {
  Db: "C#",
  Eb: "D#",
  Gb: "F#",
  Ab: "G#",
  Bb: "A#",
};

function canonical(pc: string) {
  const n = normalizeNote(pc);
  if (!n) return "";
  if (n.includes("b")) return SHARP_EQUIV[n] || n;
  return n;
}

function parseTarget(text: string) {
  return text
    .split(/[\n,]+/)
    .flatMap((v) => v.split(/\s+/))
    .map((v) => canonical(v))
    .filter(Boolean);
}

type NoteBtn = { label: string; canon: string };

// Painel completo
const NATURALS: NoteBtn[] = [
  { label: "C", canon: "C" },
  { label: "D", canon: "D" },
  { label: "E", canon: "E" },
  { label: "F", canon: "F" },
  { label: "G", canon: "G" },
  { label: "A", canon: "A" },
  { label: "B", canon: "B" },
];

const SHARPS: NoteBtn[] = [
  { label: "C#", canon: "C#" },
  { label: "D#", canon: "D#" },
  { label: "F#", canon: "F#" },
  { label: "G#", canon: "G#" },
  { label: "A#", canon: "A#" },
];

const FLATS: NoteBtn[] = [
  { label: "Db", canon: "C#" },
  { label: "Eb", canon: "D#" },
  { label: "Gb", canon: "F#" },
  { label: "Ab", canon: "G#" },
  { label: "Bb", canon: "A#" },
];

type Picked = {
  canon: string;   // nota canonical (C, C#, D...)
  label: string;   // o rótulo que o aluno clicou (Db ou C#)
  order: number;   // ordem de seleção
};

export default function StaffPicker({
  maxNotes,
  targetNotesText,
  mode,
  onResult,
}: {
  maxNotes: number;
  targetNotesText: string;
  mode: Mode;
  onResult?: (ok: boolean) => void;
}) {
  const target = useMemo(() => parseTarget(targetNotesText), [targetNotesText]);

  const [picked, setPicked] = useState<Picked[]>([]);
  const [done, setDone] = useState(false);
  const [ok, setOk] = useState<boolean | null>(null);

  // ===== Staff geometry (visual) =====
  const width = 820;
  const height = 260;
  const staffTop = 70; // top line y
  const lineSpacing = 20;
  const halfStep = lineSpacing / 2;

  function yFromIndex(index: number) {
    return staffTop + index * halfStep;
  }

  function ledgerLineIndicesFor(index: number) {
    const lines: number[] = [];
    const topLine = 0;
    const bottomLine = 8;

    if (index > bottomLine) {
      for (let i = bottomLine + 2; i <= index; i += 2) lines.push(i);
    }
    if (index < topLine) {
      for (let i = topLine - 2; i >= index; i -= 2) lines.push(i);
    }
    return lines;
  }

  // Para desenhar melhor no staff:
  //  - Acorde: empilha grave->agudo por ordem
  //  - Escala: desenha como melodia, usando um mapeamento fixo por letra
  function indexForOrder(order: number) {
    const base = 12; // maior = mais grave
    const step = 2;  // distância vertical entre as notas do acorde
    return base - order * step;
  }

  function indexForCanon(canonPc: string) {
    // só para visual: mapeia pela letra para ficar no meio do pentagrama
    const letter = canonPc[0]; // C D E F G A B
    const map: Record<string, number> = {
      C: 6, // perto do meio
      D: 5,
      E: 4,
      F: 3,
      G: 2,
      A: 1,
      B: 0,
    };
    return map[letter] ?? 4;
  }

  function isPickedCanon(canonPc: string) {
    return picked.some((p) => p.canon === canonPc);
  }

  function toggleNote(btn: NoteBtn) {
    if (done) return;

    const idx = picked.findIndex((p) => p.canon === btn.canon);
    if (idx >= 0) {
      const copy = [...picked];
      copy.splice(idx, 1);
      // reindexa order para ficar certinho
      const re = copy.map((p, i) => ({ ...p, order: i }));
      setPicked(re);
      return;
    }

    if (picked.length >= maxNotes) return;

    setPicked([...picked, { canon: btn.canon, label: btn.label, order: picked.length }]);
  }

  function confirmar() {
    if (done) return;

    const chosen = picked.map((p) => p.canon);

    let result = false;
    if (mode === "chord") {
      const a = new Set(chosen);
      const b = new Set(target);
      result = a.size === b.size && [...a].every((v) => b.has(v));
    } else {
      result = chosen.length === target.length && chosen.every((v, i) => v === target[i]);
    }

    setDone(true);
    setOk(result);
    onResult?.(result);
  }

  function limpar() {
    setPicked([]);
    setDone(false);
    setOk(null);
  }

  const canConfirm = picked.length === maxNotes && !done;

  // ===== Desenho das notas =====
  const notesForDraw = useMemo(() => {
    return picked.map((p) => {
      const index = mode === "chord" ? indexForOrder(p.order) : indexForCanon(p.canon);
      return { ...p, index };
    });
  }, [picked, mode]);

  // x: acorde empilhado (mesmo x), escala como melodia (x andando)
  function xFor(order: number) {
    if (mode === "chord") return width / 2;
    return 250 + order * 52; // melodia
  }

  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ opacity: 0.85 }}>
          Selecione <b>{maxNotes}</b> notas{" "}
          <span style={{ opacity: 0.75 }}>
            ({mode === "chord" ? "acorde" : "escala"})
          </span>
        </div>
      </div>

      {/* Painel de notas */}
      <div style={{ marginTop: 10, display: "grid", gap: 10 }}>
        <Row title="Naturais" notes={NATURALS} picked={picked} done={done} onToggle={toggleNote} />
        <Row title="Sustenidos" notes={SHARPS} picked={picked} done={done} onToggle={toggleNote} />
        <Row title="Bemóis" notes={FLATS} picked={picked} done={done} onToggle={toggleNote} />
      </div>

      <div style={{ marginTop: 10, opacity: 0.9, fontSize: 14 }}>
        <b>Selecionado:</b>{" "}
        {picked.length ? picked.map((p) => p.label).join(" - ") : "—"}
      </div>

      {/* Pentagrama (visual) */}
      <div
        style={{
          marginTop: 10,
          borderRadius: 12,
          overflow: "hidden",
          border: "1px solid rgba(168,85,247,0.2)",
          background: "rgba(255,255,255,0.03)",
        }}
      >
        <svg width="100%" viewBox={`0 0 ${width} ${height}`} style={{ display: "block" }}>
          {/* linhas */}
          {[0, 1, 2, 3, 4].map((i) => {
            const y = staffTop + i * lineSpacing;
            return (
              <line
                key={i}
                x1="40"
                x2={width - 40}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.25)"
                strokeWidth="2"
              />
            );
          })}

          {/* clave */}
          <text
            x="58"
            y={staffTop + 3 * lineSpacing - 5}
            fontSize="58"
            fill="rgba(255,255,255,0.55)"
            fontFamily="serif"
          >
            𝄞
          </text>

          {/* notas */}
          {notesForDraw.map((p) => {
            const y = yFromIndex(p.index);
            const x = xFor(p.order);
            const ledgers = ledgerLineIndicesFor(p.index);

            return (
              <g key={`${p.canon}-${p.order}`}>
                {ledgers.map((li) => {
                  const ly = yFromIndex(li);
                  return (
                    <line
                      key={li}
                      x1={x - 16}
                      x2={x + 16}
                      y1={ly}
                      y2={ly}
                      stroke="rgba(255,255,255,0.85)"
                      strokeWidth="2"
                    />
                  );
                })}

                <ellipse cx={x} cy={y} rx="9" ry="7" fill="#a855f7" />
                <text x={x + 14} y={y + 5} fontSize="14" fill="white">
                  {p.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div style={{ marginTop: 10, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <button
          onClick={confirmar}
          disabled={!canConfirm}
          style={{
            padding: "10px 14px",
            borderRadius: 10,
            border: "none",
            background: !canConfirm ? "#5b3a7a" : "#a855f7",
            color: "white",
            cursor: !canConfirm ? "not-allowed" : "pointer",
          }}
        >
          Confirmar
        </button>

        <button
          onClick={limpar}
          style={{
            padding: "10px 14px",
            borderRadius: 10,
            border: "1px solid rgba(168,85,247,0.3)",
            background: "transparent",
            color: "white",
            cursor: "pointer",
          }}
        >
          Limpar
        </button>

        {done && <div style={{ fontSize: 16 }}>{ok ? "✅ Correto!" : "❌ Errado."}</div>}
      </div>

      <div style={{ marginTop: 10, opacity: 0.85, fontSize: 13 }}>
        <b>Alvo:</b>{" "}
        {mode === "chord"
          ? Array.from(new Set(target)).join(" - ")
          : target.join(" - ")}
      </div>
    </div>
  );
}

function Row({
  title,
  notes,
  picked,
  done,
  onToggle,
}: {
  title: string;
  notes: NoteBtn[];
  picked: Picked[];
  done: boolean;
  onToggle: (btn: NoteBtn) => void;
}) {
  return (
    <div>
      <div style={{ opacity: 0.75, fontSize: 13, marginBottom: 6 }}>{title}</div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${notes.length}, minmax(0, 1fr))`,
          gap: 8,
        }}
      >
        {notes.map((btn) => {
          const active = picked.some((p) => p.canon === btn.canon);
          return (
            <button
              key={btn.label}
              onClick={() => onToggle(btn)}
              disabled={done}
              style={{
                padding: "10px 0",
                borderRadius: 10,
                border: active
                  ? "1px solid rgba(168,85,247,0.95)"
                  : "1px solid rgba(168,85,247,0.25)",
                background: active ? "rgba(168,85,247,0.18)" : "rgba(255,255,255,0.03)",
                color: "white",
                cursor: done ? "default" : "pointer",
                fontWeight: 800,
              }}
            >
              {btn.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}