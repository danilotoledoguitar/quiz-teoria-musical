export default function Dashboard() {
  return (
    <main style={{
      minHeight: "100vh",
      backgroundColor: "#0d0d0d",
      color: "white",
      padding: "40px",
      fontFamily: "Arial, sans-serif"
    }}>
      <h1 style={{ color: "#a855f7" }}>
        🎸 Dashboard do Aluno
      </h1>

      <p style={{ marginTop: "20px" }}>
        Bem-vindo à sua área exclusiva.
      </p>

      <div style={{ marginTop: "40px" }}>
        <a href="/quiz">
          <button style={{
            backgroundColor: "#a855f7",
            border: "none",
            padding: "12px 24px",
            borderRadius: "8px",
            color: "white",
            cursor: "pointer"
          }}>
            Acessar Quiz de Teoria
          </button>
        </a>
      </div>
    </main>
  )
}