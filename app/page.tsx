export default function Home() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0f0f13",
        color: "white",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ textAlign: "center" }}>
        <h1 style={{ fontSize: 36, marginBottom: 20 }}>
          Treino de Teoria Musical
        </h1>

        <p style={{ opacity: 0.7, marginBottom: 30 }}>
          Plataforma de exercícios para alunos
        </p>

        <a
          href="/quiz"
          style={{
            padding: "14px 26px",
            background: "#a855f7",
            borderRadius: 10,
            color: "white",
            fontWeight: 700,
            textDecoration: "none",
          }}
        >
          Entrar no Quiz
        </a>
      </div>
    </main>
  );
}