"use client";

import { useEffect, useMemo, useState } from "react";

type Mode = "chord" | "scale";

function normalizeNote(input: string) {
  const s = input.trim().replace(/[0-9]/g, "");
  if (!s) return "";

  const m = s.match(/^([A-Ga-g])([#b])?$/);
  if (!m) return "";

  const letter = m[1].toUpperCase();
  const accidental = m[2] || "";
  return `${letter}${accidental}`;
}

// Normalização enharmônica só para VALIDAÇÃO
const CANONICAL_MAP: Record<string, string> = {
  C: "C",
  "B#": "C",

  "C#": "C#",
  Db: "C#",

  D: "D",

  "D#": "D#",
  Eb: "D#",

  E: "E",
  Fb: "E",

  F: "F",
  "E#": "F",

  "F#": "F#",
  Gb: "F#",

  G: "G",

  "G#": "G#",
  Ab: "G#",

  A: "A",

  "A#": "A#",
  Bb: "A#",

  B: "B",
  Cb: "B",
};

function canonical(pc: string) {
  const n = normalizeNote(pc);
  return CANONICAL_MAP[n] || n;
}

function parseTarget(text: string) {
  return text
    .split(/[\n,]+/)
    .flatMap((v) => v.split(/\s+/))
    .map((v) => normalizeNote(v))
    .filter(Boolean);
}

type NoteBtn = {
  label: string;
  canon: string;
};

const NATURALS: NoteBtn[] = [
  { label: "C", canon: canonical("C") },
  { label: "D", canon: canonical("D") },
  { label: "E", canon: canonical("E") },
  { label: "F", canon: canonical("F") },
  { label: "G", canon: canonical("G") },
  { label: "A", canon: canonical("A") },
  { label: "B", canon: canonical("B") },
];

const SHARPS: NoteBtn[] = [
  { label: "C#", canon: canonical("C#") },
  { label: "D#", canon: canonical("D#") },
  { label: "E#", canon: canonical("E#") },
  { label: "F#", canon: canonical("F#") },
  { label: "G#", canon: canonical("G#") },
  { label: "A#", canon: canonical("A#") },
  { label: "B#", canon: canonical("B#") },
];

const FLATS: NoteBtn[] = [
  { label: "Cb", canon: canonical("Cb") },
  { label: "Db", canon: canonical("Db") },
  { label: "Eb", canon: canonical("Eb") },
  { label: "Fb", canon: canonical("Fb") },
  { label: "Gb", canon: canonical("Gb") },
  { label: "Ab", canon: canonical("Ab") },
  { label: "Bb", canon: canonical("Bb") },
];

type Picked = {
  canon: string;
  label: string;
  order: number;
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
  const targetOriginal = useMemo(() => parseTarget(targetNotesText), [targetNotesText]);
  const targetCanonical = useMemo(
    () => targetOriginal.map((n) => canonical(n)),
    [targetOriginal]
  );

  const [picked, setPicked] = useState<Picked[]>([]);
  const [done, setDone] = useState(false);
  const [ok, setOk] = useState<boolean | null>(null);

  // Reset completo ao trocar de exercício
  useEffect(() => {
    setPicked([]);
    setDone(false);
    setOk(null);
  }, [targetNotesText, maxNotes, mode]);

  const width = 600;
  const height = 240;
  const staffTop = 70;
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

  // Região-base melhor para a FUNDAMENTAL do acorde na clave de sol
  function baseIndexForRootLabel(label: string) {
    const root = normalizeNote(label);

    const map: Record<string, number> = {
      C: 10,
      "C#": 10,
      Db: 10,

      D: 9,
      "D#": 9,
      Eb: 9,

      E: 8,
      Fb: 8,

      F: 7,
      "F#": 7,
      Gb: 7,
      "E#": 7,

      G: 6,
      "G#": 6,
      Ab: 6,

      A: 5,
      "A#": 5,
      Bb: 5,

      B: 4,
      Cb: 4,
      "B#": 3,
    };

    return map[root] ?? 8;
  }

  // Empilha o acorde em terças visuais a partir da fundamental
  function indexForChord(label: string, order: number, rootLabel: string) {
    const base = baseIndexForRootLabel(rootLabel);
    return base - order * 2;
  }

  // Desenho de escala / melodia pela LETRA da nota na clave de sol
  // F topo = 0 ... E linha inferior = 8, D abaixo = 9, C abaixo = 10
  function indexForLabel(label: string) {
    const letter = normalizeNote(label)[0];

    const map: Record<string, number> = {
      C: 10,
      D: 9,
      E: 8,
      F: 7,
      G: 6,
      A: 5,
      B: 4,
    };

    return map[letter] ?? 8;
  }

  function toggleNote(btn: NoteBtn) {
    if (done) return;

    const idx = picked.findIndex((p) => p.label === btn.label);
    if (idx >= 0) {
      const copy = [...picked];
      copy.splice(idx, 1);
      const reindexed = copy.map((p, i) => ({ ...p, order: i }));
      setPicked(reindexed);
      return;
    }

    if (picked.length >= maxNotes) return;

    setPicked([
      ...picked,
      {
        canon: btn.canon,
        label: btn.label,
        order: picked.length,
      },
    ]);
  }

  function confirmar() {
    if (done) return;

    const chosenCanon = picked.map((p) => p.canon);

    let result = false;

    if (mode === "chord") {
      const a = new Set(chosenCanon);
      const b = new Set(targetCanonical);
      result = a.size === b.size && [...a].every((v) => b.has(v));
    } else {
      result =
        chosenCanon.length === targetCanonical.length &&
        chosenCanon.every((v, i) => v === targetCanonical[i]);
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

  const notesForDraw = useMemo(() => {
    const rootLabel = picked[0]?.label || "C";

    return picked.map((p) => {
      const index =
        mode === "chord"
          ? indexForChord(p.label, p.order, rootLabel)
          : indexForLabel(p.label);

      return { ...p, index };
    });
  }, [picked, mode]);

  function xFor(order: number) {
    if (mode === "chord") return width / 2;
    return 170 + order * 40;
  }

  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ opacity: 0.85, fontSize: 15, lineHeight: 1.4 }}>
          Selecione <b>{maxNotes}</b> notas{" "}
          <span style={{ opacity: 0.75 }}>
            ({mode === "chord" ? "acorde" : "escala"})
          </span>
        </div>
      </div>

      <div style={{ marginTop: 10, display: "grid", gap: 10 }}>
        <Row title="Naturais" notes={NATURALS} picked={picked} done={done} onToggle={toggleNote} />
        <Row title="Sustenidos" notes={SHARPS} picked={picked} done={done} onToggle={toggleNote} />
        <Row title="Bemóis" notes={FLATS} picked={picked} done={done} onToggle={toggleNote} />
      </div>

      <div style={{ marginTop: 10, opacity: 0.9, fontSize: 14, lineHeight: 1.4 }}>
        <b>Selecionado:</b>{" "}
        {picked.length ? picked.map((p) => p.label).join(" - ") : "—"}
      </div>

      <div
        style={{
          marginTop: 10,
          borderRadius: 12,
          overflow: "hidden",
          border: "1px solid rgba(168,85,247,0.2)",
          background: "rgba(255,255,255,0.03)",
        }}
      >
        <svg width="100%" viewBox={`0 0 ${600} ${240}`} style={{ display: "block" }}>
          {[0, 1, 2, 3, 4].map((i) => {
            const y = staffTop + i * lineSpacing;
            return (
              <line
                key={i}
                x1="40"
                x2={560}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.25)"
                strokeWidth="2"
              />
            );
          })}

          <text
            x="50"
            y={staffTop + 3 * lineSpacing - 5}
            fontSize="52"
            fill="rgba(255,255,255,0.55)"
            fontFamily="serif"
          >
            𝄞
          </text>

          {notesForDraw.map((p) => {
            const y = yFromIndex(p.index);
            const x = xFor(p.order);
            const ledgers = ledgerLineIndicesFor(p.index);

            return (
              <g key={`${p.label}-${p.order}`}>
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

      <div style={{ marginTop: 10, display: "grid", gap: 10 }}>
        <button
          onClick={confirmar}
          disabled={!canConfirm}
          style={{
            padding: "14px 14px",
            borderRadius: 10,
            border: "none",
            background: !canConfirm ? "#5b3a7a" : "#a855f7",
            color: "white",
            cursor: !canConfirm ? "not-allowed" : "pointer",
            fontSize: 16,
            fontWeight: 700,
          }}
        >
          Confirmar
        </button>

        <button
          onClick={limpar}
          style={{
            padding: "14px 14px",
            borderRadius: 10,
            border: "1px solid rgba(168,85,247,0.3)",
            background: "transparent",
            color: "white",
            cursor: "pointer",
            fontSize: 16,
          }}
        >
          Limpar
        </button>

        {done && <div style={{ fontSize: 16 }}>{ok ? "✅ Correto!" : "❌ Errado."}</div>}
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
          const active = picked.some((p) => p.label === btn.label);
          return (
            <button
              key={btn.label}
              onClick={() => onToggle(btn)}
              disabled={done}
              style={{
                padding: "12px 0",
                borderRadius: 10,
                border: active
                  ? "1px solid rgba(168,85,247,0.95)"
                  : "1px solid rgba(168,85,247,0.25)",
                background: active ? "rgba(168,85,247,0.18)" : "rgba(255,255,255,0.03)",
                color: "white",
                cursor: done ? "default" : "pointer",
                fontWeight: 800,
                fontSize: 15,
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