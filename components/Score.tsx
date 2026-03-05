"use client";

import React, { useEffect, useRef } from "react";
import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";

export default function Score({
  musicXML,
  mode = "simples",
}: {
  musicXML: string;
  mode?: "simples" | "completo";
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    if (!musicXML?.trim()) return;

    ref.current.innerHTML = "";

    const osmd = new OpenSheetMusicDisplay(ref.current, {
      autoResize: true,
      backend: "svg",
      drawingParameters: mode === "simples" ? "compact" : "default",
      drawTitle: false,
      drawSubtitle: false,
      drawComposer: false,
      drawLyricist: false,
      drawPartNames: false,
      // reduz “cara de folha A4”
      pageBackgroundColor: "#ddddec",
    });

    (async () => {
      await osmd.load(musicXML);

      // 👉 Zoom inicial (ajuste fino)
      osmd.Zoom = mode === "simples" ? 1.35 : 1.05;

      osmd.render();

      // 👉 Pós-render: tenta “encaixar” melhor na largura do container
      // (ajuda muito em telas diferentes)
      const w = ref.current?.clientWidth || 800;
      if (w < 520) osmd.Zoom = mode === "simples" ? 1.15 : 0.95;
      if (w > 1000) osmd.Zoom = mode === "simples" ? 1.5 : 1.15;

      osmd.render();
    })();
  }, [musicXML, mode]);

  return (
    <div
      style={{
        background: "#14141c",
        border: "1px solid rgba(187, 125, 245, 0.25)",
        borderRadius: 16,
        padding: 16,
        overflow: "auto",
        maxHeight: mode === "simples" ? 260 : 620,
      }}
    >
      {/* fundo “papel” pra leitura ficar top no dark */}
      <div
        style={{
          background: "#f7f7fb",
          borderRadius: 12,
          padding: 12,
        }}
      >
        <div ref={ref} />
      </div>
    </div>
  );
}