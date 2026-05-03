export default function SampleCard() {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "#f3f4f6",
        fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
      }}
    >
      <div
        style={{
          width: 360,
          borderRadius: 16,
          background: "#ffffff",
          boxShadow: "0 10px 30px rgba(0, 0, 0, 0.08)",
          padding: 24,
        }}
      >
        <p style={{ margin: 0, color: "#6b7280", fontSize: 13 }}>
          Mockup Preview
        </p>
        <h1 style={{ margin: "8px 0 10px", fontSize: 24, color: "#111827" }}>
          SampleCard
        </h1>
        <p style={{ margin: 0, color: "#374151", lineHeight: 1.5 }}>
          This component confirms the preview server routing works correctly.
        </p>
      </div>
    </div>
  );
}
