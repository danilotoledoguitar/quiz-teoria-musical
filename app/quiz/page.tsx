"use client";

import { useEffect, useMemo, useState } from "react";
import Score from "@/components/Score";
import StaffPicker from "@/components/StaffPicker";

type Nivel = "iniciante" | "intermediario" | "avancado";

type Questao = {
  id: number;
  title: { rendered: string };
  acf?: {
    categoria?: string;
    nivel?: Nivel | string;
    tipo?: string;
    modo_da_partitura?: "simples" | "completo";
    musicxml?: string;
    opcoes_texto?: string;
    indice_da_correta?: string | number;
    alvo_notas?: string;
    qtd_notas?: string | number;
  };
};

function decodeHtml(html: string) {
  if (typeof window === "undefined") return html;
  const el = document.createElement("textarea");
  el.innerHTML = html;
  return el.value;
}

function shuffle<T>(arr: T[]) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function labelNivel(n: Nivel) {
  if (n === "iniciante") return "Iniciante";
  if (n === "intermediario") return "Intermediário";
  return "Avançado";
}

function labelCategoria(slug: string) {
  const map: Record<string, string> = {
    leitura: "Leitura musical",
    intervalos: "Intervalos",
    campo_harmonico: "Campo harmônico",
    ritmo: "Ritmo",
    acordes: "Acordes",
    escalas: "Escalas",
  };
  return map[slug] || slug;
}

export default function QuizPage() {
  const token =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("aluno")
      : null;

  if (token !== "dtg2025") {
    return (
      <main
        style={{
          minHeight: "100vh",
          background: "#0d0d0d",
          color: "white",
          padding: 24,
          fontFamily: "Arial, sans-serif",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            maxWidth: 520,
            textAlign: "center",
            border: "1px solid rgba(168,85,247,0.25)",
            borderRadius: 16,
            padding: 24,
            background: "rgba(255,255,255,0.03)",
          }}
        >
          <h2 style={{ color: "#a855f7", marginTop: 0 }}>Acesso restrito</h2>
          <p>Este quiz está disponível apenas para alunos.</p>
        </div>
      </main>
    );
  }

  const [todas, setTodas] = useState<Questao[]>([]);
  const [carregando, setCarregando] = useState(true);

  const [categoria, setCategoria] = useState<string | null>(null);
  const [nivel, setNivel] = useState<Nivel | null>(null);

  const [indice, setIndice] = useState(0);
  const [pontos, setPontos] = useState(0);
  const [feedback, setFeedback] = useState<null | "certo" | "errado">(null);
  const [respondido, setRespondido] = useState(false);
  const [finalizado, setFinalizado] = useState(false);

  const [selecionada, setSelecionada] = useState<number | null>(null);

  const [errosIds, setErrosIds] = useState<number[]>([]);
  const [modo, setModo] = useState<"normal" | "erradas">("normal");
  const [idsRevisao, setIdsRevisao] = useState<number[]>([]);

  const [ultimoResultado, setUltimoResultado] = useState<number | null>(null);
  const [melhorResultado, setMelhorResultado] = useState<number>(0);

  useEffect(() => {
    async function carregar() {
      try {
        setCarregando(true);

        const res = await fetch(
          "https://danilotoledoguitar.com/wp-json/wp/v2/questoes?per_page=100",
          { cache: "no-store" }
        );

        if (!res.ok) {
          throw new Error(`Erro ao carregar questões: ${res.status}`);
        }

        const data = await res.json();
        setTodas(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Erro ao buscar questões:", error);
        setTodas([]);
      } finally {
        setCarregando(false);
      }
    }

    carregar();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const salvo = window.localStorage.getItem("dtg_melhor_resultado");

    if (salvo) {
      setMelhorResultado(Number(salvo));
    }
  }, []);

  const categorias = useMemo(() => {
    const set = new Set<string>();
    for (const q of todas) {
      const c = (q.acf?.categoria || "").toString().trim();
      if (c) set.add(c);
    }
    return Array.from(set).sort();
  }, [todas]);

  const baseQuestoes = useMemo(() => {
    if (!categoria || !nivel) return [];
    return todas.filter(
      (q) =>
        (q.acf?.categoria || "").toString() === categoria &&
        (q.acf?.nivel || "").toString() === nivel
    );
  }, [todas, categoria, nivel]);

  const baseQuestoesOrdenadas = useMemo(() => {
    const lista = [...baseQuestoes];
    for (let i = lista.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    return lista;
  }, [baseQuestoes]);

  const questoes = useMemo(() => {
    if (modo === "normal") return baseQuestoesOrdenadas;

    if (idsRevisao.length === 0) return [];
    const set = new Set(idsRevisao);
    return baseQuestoesOrdenadas.filter((q) => set.has(q.id));
  }, [baseQuestoesOrdenadas, modo, idsRevisao]);

  useEffect(() => {
    setIndice(0);
    setPontos(0);
    setFeedback(null);
    setRespondido(false);
    setFinalizado(false);
    setSelecionada(null);
    setErrosIds([]);
    setModo("normal");
    setIdsRevisao([]);
    setUltimoResultado(null);
  }, [categoria, nivel]);

  const questao = questoes[indice];

  const corretaIndex = useMemo(() => {
    const raw = questao?.acf?.indice_da_correta;
    if (raw === undefined || raw === null || raw === "") return 0;
    const n = typeof raw === "number" ? raw : parseInt(String(raw), 10);
    return Number.isFinite(n) ? n : 0;
  }, [questao?.acf?.indice_da_correta]);

  const opcoes = useMemo(() => {
    const txt = questao?.acf?.opcoes_texto || "";
    const lista = txt
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const comIndiceOriginal = lista.map((texto, originalIndex) => ({
      texto,
      originalIndex,
    }));

    return shuffle(comIndiceOriginal);
  }, [questao?.acf?.opcoes_texto, questao?.id]);

  const isAcordeInterativo = questao?.acf?.tipo === "acorde_interativo";
  const isEscalaInterativa = questao?.acf?.tipo === "escala_interativa";
  const isInterativo = isAcordeInterativo || isEscalaInterativa;

  const alvoNotas = questao?.acf?.alvo_notas || "";
  const qtdNotasRaw = questao?.acf?.qtd_notas;

  const maxNotes = useMemo(() => {
    if (
      qtdNotasRaw !== undefined &&
      qtdNotasRaw !== null &&
      String(qtdNotasRaw).trim() !== ""
    ) {
      const n = Number(qtdNotasRaw);
      if (Number.isFinite(n) && n > 0) return n;
    }

    return alvoNotas
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean).length;
  }, [qtdNotasRaw, alvoNotas]);

  function registrarResultado(ok: boolean) {
    if (respondido) return;
    if (!questao) return;

    setRespondido(true);
    setFeedback(ok ? "certo" : "errado");

    if (ok) {
      setPontos((p) => p + 1);
    } else {
      setErrosIds((prev) =>
        prev.includes(questao.id) ? prev : [...prev, questao.id]
      );
    }
  }

  function responder(opcaoOriginalIndex: number) {
    if (respondido) return;
    if (!questao) return;

    setSelecionada(opcaoOriginalIndex);
    const ok = opcaoOriginalIndex === corretaIndex;
    registrarResultado(ok);
  }

  function proxima() {
    const ultima = indice >= questoes.length - 1;

    if (ultima) {
      const resultadoFinal = pontos;

      setUltimoResultado(resultadoFinal);

      if (typeof window !== "undefined") {
        const melhorSalvo = Number(
          window.localStorage.getItem("dtg_melhor_resultado") || "0"
        );

        if (resultadoFinal > melhorSalvo) {
          window.localStorage.setItem(
            "dtg_melhor_resultado",
            String(resultadoFinal)
          );
          setMelhorResultado(resultadoFinal);
        }
      }

      setFinalizado(true);
      return;
    }

    setFeedback(null);
    setRespondido(false);
    setSelecionada(null);
    setIndice((i) => i + 1);
  }

  function refazerTudo() {
    setModo("normal");
    setIdsRevisao([]);
    setIndice(0);
    setPontos(0);
    setFeedback(null);
    setRespondido(false);
    setFinalizado(false);
    setSelecionada(null);
    setErrosIds([]);
    setUltimoResultado(null);
  }

  function refazerErradas() {
    if (errosIds.length === 0) return;

    setModo("erradas");
    setIdsRevisao(errosIds);
    setIndice(0);
    setPontos(0);
    setFeedback(null);
    setRespondido(false);
    setFinalizado(false);
    setSelecionada(null);
    setUltimoResultado(null);
    setErrosIds([]);
  }

  function voltarCategorias() {
    setNivel(null);
    setCategoria(null);
  }

  function voltarNiveis() {
    setNivel(null);
  }

  if (carregando) {
    return (
      <main
        style={{
          minHeight: "100vh",
          background: "#0d0d0d",
          color: "white",
          padding: 24,
          fontFamily: "Arial, sans-serif",
        }}
      >
        Carregando questões...
      </main>
    );
  }

  if (!carregando && todas.length === 0) {
    return (
      <main
        style={{
          minHeight: "100vh",
          background: "#0d0d0d",
          color: "white",
          padding: 24,
          fontFamily: "Arial, sans-serif",
          maxWidth: 900,
          margin: "0 auto",
        }}
      >
        <h1 style={{ color: "#a855f7" }}>Treino de Teoria Musical</h1>
        <p>
          Não encontrei questões no WordPress. Verifique se você tem questões
          publicadas e se a API está funcionando.
        </p>
      </main>
    );
  }

  if (!categoria) {
    if (categorias.length === 0) {
      return (
        <main
          style={{
            minHeight: "100vh",
            background: "#0d0d0d",
            color: "white",
            padding: 24,
            fontFamily: "Arial, sans-serif",
            maxWidth: 900,
            margin: "0 auto",
          }}
        >
          <h1 style={{ color: "#a855f7" }}>Treino de Teoria Musical</h1>
          <p>
            Não encontrei nenhuma <b>categoria</b> nas suas questões.
          </p>
          <p style={{ opacity: 0.85 }}>
            Edite uma questão no WordPress e selecione um valor no campo{" "}
            <b>Categoria</b>.
          </p>
        </main>
      );
    }

    return (
      <main
        style={{
          minHeight: "100vh",
          background: "#0d0d0d",
          color: "white",
          padding: 24,
          fontFamily: "Arial, sans-serif",
          maxWidth: 900,
          margin: "0 auto",
          display: "grid",
          placeItems: "center",
        }}
      >
        <div style={{ width: "100%" }}>
          <h1 style={{ color: "#a855f7", margin: "0 0 10px 0" }}>
            Treino de Teoria Musical
          </h1>
          <p style={{ opacity: 0.85, marginTop: 0 }}>
            Escolha o tipo de exercício:
          </p>

          <div style={{ display: "grid", gap: 12, marginTop: 18 }}>
            {categorias.map((c) => {
              const totalCat = todas.filter(
                (q) => (q.acf?.categoria || "").toString() === c
              ).length;

              return (
                <button
                  key={c}
                  onClick={() => setCategoria(c)}
                  style={{
                    textAlign: "left",
                    padding: "14px 16px",
                    borderRadius: 14,
                    border: "1px solid rgba(168,85,247,0.3)",
                    background: "rgba(255,255,255,0.03)",
                    color: "white",
                    cursor: "pointer",
                    fontSize: 16,
                  }}
                >
                  {labelCategoria(c)}
                  <div style={{ opacity: 0.75, fontSize: 13, marginTop: 6 }}>
                    {totalCat} questões
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </main>
    );
  }

  if (!nivel) {
    const niveis: Nivel[] = ["iniciante", "intermediario", "avancado"];

    return (
      <main
        style={{
          minHeight: "100vh",
          background: "#0d0d0d",
          color: "white",
          padding: 24,
          fontFamily: "Arial, sans-serif",
          maxWidth: 900,
          margin: "0 auto",
          display: "grid",
          placeItems: "center",
        }}
      >
        <div style={{ width: "100%" }}>
          <h1 style={{ color: "#a855f7", margin: "0 0 10px 0" }}>
            {labelCategoria(categoria)}
          </h1>
          <p style={{ opacity: 0.85, marginTop: 0 }}>
            Escolha o nível para começar:
          </p>

          <button
            onClick={voltarCategorias}
            style={{
              marginTop: 6,
              marginBottom: 14,
              padding: "8px 12px",
              borderRadius: 12,
              border: "1px solid rgba(168,85,247,0.25)",
              background: "transparent",
              color: "white",
              cursor: "pointer",
            }}
          >
            ← Trocar categoria
          </button>

          <div style={{ display: "grid", gap: 12 }}>
            {niveis.map((n) => {
              const totalNivel = todas.filter(
                (q) =>
                  (q.acf?.categoria || "").toString() === categoria &&
                  (q.acf?.nivel || "").toString() === n
              ).length;

              return (
                <button
                  key={n}
                  onClick={() => setNivel(n)}
                  style={{
                    textAlign: "left",
                    padding: "14px 16px",
                    borderRadius: 14,
                    border: "1px solid rgba(168,85,247,0.3)",
                    background: "rgba(255,255,255,0.03)",
                    color: "white",
                    cursor: "pointer",
                    fontSize: 16,
                  }}
                >
                  {labelNivel(n)}
                  <div style={{ opacity: 0.75, fontSize: 13, marginTop: 6 }}>
                    {totalNivel} questões
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </main>
    );
  }

  if (questoes.length === 0) {
    return (
      <main
        style={{
          minHeight: "100vh",
          background: "#0d0d0d",
          color: "white",
          padding: 24,
          fontFamily: "Arial, sans-serif",
          maxWidth: 900,
          margin: "0 auto",
        }}
      >
        <h1 style={{ color: "#a855f7" }}>Treino de Teoria Musical</h1>
        {modo === "erradas" ? (
          <p>Não há questões para revisar.</p>
        ) : (
          <p>
            Não encontrei questões para <b>{labelCategoria(categoria)}</b> no
            nível <b>{labelNivel(nivel)}</b>.
          </p>
        )}

        <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
          <button
            onClick={voltarNiveis}
            style={{
              padding: "10px 14px",
              borderRadius: 12,
              border: "none",
              background: "#a855f7",
              color: "white",
              cursor: "pointer",
            }}
          >
            Trocar nível
          </button>

          <button
            onClick={voltarCategorias}
            style={{
              padding: "10px 14px",
              borderRadius: 12,
              border: "1px solid rgba(168,85,247,0.25)",
              background: "transparent",
              color: "white",
              cursor: "pointer",
            }}
          >
            Trocar categoria
          </button>
        </div>
      </main>
    );
  }

  if (finalizado) {
    return (
      <main
        style={{
          minHeight: "100vh",
          background: "#0d0d0d",
          color: "white",
          padding: 24,
          fontFamily: "Arial, sans-serif",
          maxWidth: 900,
          margin: "0 auto",
          display: "grid",
          placeItems: "center",
        }}
      >
        <div style={{ width: "100%" }}>
          <h1 style={{ color: "#a855f7", margin: "0 0 10px 0" }}>
            {modo === "erradas" ? "Revisão finalizada!" : "Você terminou!"}
          </h1>

          <p style={{ opacity: 0.9, marginTop: 0 }}>
            <b>{labelCategoria(categoria)}</b> · Nível:{" "}
            <b>{labelNivel(nivel)}</b>
            {modo === "erradas" ? " · Revisão: erradas" : ""}
          </p>

          <div
            style={{
              marginTop: 16,
              padding: 16,
              borderRadius: 14,
              border: "1px solid rgba(168,85,247,0.25)",
              background: "rgba(255,255,255,0.03)",
            }}
          >
            <div style={{ fontSize: 18 }}>
              Pontuação: <b>{ultimoResultado ?? pontos}</b> / {questoes.length}
            </div>

            <div style={{ marginTop: 10, opacity: 0.85 }}>
              Último resultado: <b>{ultimoResultado ?? pontos}</b>
            </div>

            <div style={{ marginTop: 6, opacity: 0.85 }}>
              Melhor resultado: <b>{melhorResultado}</b>
            </div>

            {modo === "normal" && (
              <div style={{ marginTop: 10, opacity: 0.85 }}>
                Erradas: <b>{errosIds.length}</b>
              </div>
            )}

            {modo === "erradas" && (
              <div style={{ marginTop: 10, opacity: 0.85 }}>
                Erradas nesta revisão: <b>{errosIds.length}</b>
              </div>
            )}
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
            {modo === "normal" && (
              <button
                onClick={refazerErradas}
                disabled={errosIds.length === 0}
                style={{
                  padding: "10px 14px",
                  borderRadius: 12,
                  border: "none",
                  background: errosIds.length === 0 ? "#5b3a7a" : "#a855f7",
                  color: "white",
                  cursor: errosIds.length === 0 ? "not-allowed" : "pointer",
                }}
              >
                Refazer erradas
              </button>
            )}

            {modo === "erradas" && (
              <button
                onClick={refazerErradas}
                disabled={errosIds.length === 0}
                style={{
                  padding: "10px 14px",
                  borderRadius: 12,
                  border: "none",
                  background: errosIds.length === 0 ? "#5b3a7a" : "#a855f7",
                  color: "white",
                  cursor: errosIds.length === 0 ? "not-allowed" : "pointer",
                }}
              >
                Revisar erradas de novo
              </button>
            )}

            <button
              onClick={refazerTudo}
              style={{
                padding: "10px 14px",
                borderRadius: 12,
                border: "1px solid rgba(168,85,247,0.25)",
                background: "transparent",
                color: "white",
                cursor: "pointer",
              }}
            >
              Refazer tudo
            </button>

            <button
              onClick={voltarNiveis}
              style={{
                padding: "10px 14px",
                borderRadius: 12,
                border: "1px solid rgba(168,85,247,0.25)",
                background: "transparent",
                color: "white",
                cursor: "pointer",
              }}
            >
              Trocar nível
            </button>

            <button
              onClick={voltarCategorias}
              style={{
                padding: "10px 14px",
                borderRadius: 12,
                border: "1px solid rgba(168,85,247,0.25)",
                background: "transparent",
                color: "white",
                cursor: "pointer",
              }}
            >
              Trocar categoria
            </button>
          </div>
        </div>
      </main>
    );
  }

  const titulo = decodeHtml(questao?.title?.rendered || "Questão");
  const progress = questoes.length > 0 ? ((indice + 1) / questoes.length) * 100 : 0;

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#0d0d0d",
        color: "white",
        padding: 24,
        fontFamily: "Arial, sans-serif",
        maxWidth: 980,
        margin: "0 auto",
      }}
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          gap: 12,
          marginBottom: 10,
        }}
      >
        <div>
          <h1 style={{ color: "#a855f7", margin: 0 }}>
            {modo === "erradas" ? "Revisão das erradas" : "Treino de Teoria"}
          </h1>
          <div style={{ opacity: 0.85, marginTop: 6 }}>
            <b>{labelCategoria(categoria)}</b> · Nível: <b>{labelNivel(nivel)}</b>
          </div>
        </div>

        <div style={{ opacity: 0.85, textAlign: "right" }}>
          Questão {indice + 1}/{questoes.length}
          <div style={{ marginTop: 6 }}>Pontos: {pontos}</div>
        </div>
      </header>

      <div style={{ marginBottom: 14 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            opacity: 0.85,
            fontSize: 13,
          }}
        >
          <span>{modo === "erradas" ? "Revisão" : "Progresso"}</span>
          <span>
            {indice + 1}/{questoes.length}
          </span>
        </div>

        <div
          style={{
            marginTop: 8,
            height: 10,
            borderRadius: 999,
            background: "rgba(255,255,255,0.08)",
            overflow: "hidden",
            border: "1px solid rgba(168,85,247,0.18)",
          }}
        >
          <div
            style={{
              height: "100%",
              width: progress + "%",
              background: "#a855f7",
              borderRadius: 999,
              transition: "width 200ms ease",
            }}
          />
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
        <button
          onClick={voltarNiveis}
          style={{
            padding: "8px 12px",
            borderRadius: 12,
            border: "1px solid rgba(168,85,247,0.25)",
            background: "transparent",
            color: "white",
            cursor: "pointer",
          }}
        >
          ← Trocar nível
        </button>

        <button
          onClick={voltarCategorias}
          style={{
            padding: "8px 12px",
            borderRadius: 12,
            border: "1px solid rgba(168,85,247,0.25)",
            background: "transparent",
            color: "white",
            cursor: "pointer",
          }}
        >
          ← Trocar categoria
        </button>
      </div>

      <section style={{ marginBottom: 18 }}>
        <h2 style={{ margin: "8px 0 14px 0" }}>{titulo}</h2>

        {questao?.acf?.tipo === "partitura" && questao?.acf?.musicxml && (
          <Score
            musicXML={questao.acf.musicxml}
            mode={questao.acf.modo_da_partitura || "simples"}
          />
        )}
      </section>

      <section>
        {isInterativo ? (
          <StaffPicker
            mode={isAcordeInterativo ? "chord" : "scale"}
            maxNotes={maxNotes || (isAcordeInterativo ? 3 : 8)}
            targetNotesText={alvoNotas}
            onResult={(ok) => registrarResultado(ok)}
          />
        ) : (
          <>
            {opcoes.length === 0 ? (
              <p style={{ opacity: 0.8 }}>
                Esta questão ainda não tem opções. Preencha <b>opcoes_texto</b>{" "}
                no WordPress.
              </p>
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                {opcoes.map((op) => {
                  const ehCorreta = op.originalIndex === corretaIndex;
                  const ehSelecionada = op.originalIndex === selecionada;

                  let border = "1px solid rgba(168,85,247,0.25)";
                  let bg = respondido
                    ? "rgba(255,255,255,0.06)"
                    : "rgba(255,255,255,0.03)";

                  if (respondido && ehCorreta) {
                    border = "1px solid rgba(34,197,94,0.8)";
                    bg = "rgba(34,197,94,0.12)";
                  }
                  if (respondido && ehSelecionada && !ehCorreta) {
                    border = "1px solid rgba(239,68,68,0.8)";
                    bg = "rgba(239,68,68,0.12)";
                  }

                  return (
                    <button
                      key={`${questao.id}-${op.originalIndex}-${op.texto}`}
                      onClick={() => responder(op.originalIndex)}
                      disabled={respondido}
                      style={{
                        textAlign: "left",
                        padding: "12px 14px",
                        borderRadius: 12,
                        border,
                        background: bg,
                        color: "white",
                        cursor: respondido ? "default" : "pointer",
                        opacity:
                          respondido && !ehSelecionada && !ehCorreta ? 0.75 : 1,
                      }}
                    >
                      {op.texto}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}

        {feedback && (
          <div style={{ marginTop: 14, fontSize: 16 }}>
            {feedback === "certo" ? "✅ Correto!" : "❌ Errado."}
          </div>
        )}

        <div style={{ marginTop: 16, display: "flex", gap: 10 }}>
          <button
            onClick={proxima}
            disabled={!respondido}
            style={{
              padding: "10px 14px",
              borderRadius: 12,
              border: "none",
              background: !respondido ? "#5b3a7a" : "#a855f7",
              color: "white",
              cursor: !respondido ? "not-allowed" : "pointer",
            }}
          >
            {indice >= questoes.length - 1 ? "Finalizar" : "Próxima"}
          </button>
        </div>
      </section>
    </main>
  );
}