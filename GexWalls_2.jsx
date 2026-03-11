import { useState, useRef } from "react";

const SLOT_LABELS = [
  { icon: "📊", label: "GEX CHART", sub: "main gamma exposure" },
  { icon: "📉", label: "THETA CHART", sub: "theta exposure / decay" },
  { icon: "📈", label: "IV CHART", sub: "implied volatility" },
  { icon: "➕", label: "EXTRA", sub: "any other chart" },
  { icon: "➕", label: "EXTRA", sub: "any other chart" },
  { icon: "➕", label: "EXTRA", sub: "any other chart" },
];

const API_LABELS = ["GEX chart", "Theta exposure chart", "IV/implied volatility chart", "Additional chart", "Additional chart", "Additional chart"];

export default function GexWalls() {
  const [images, setImages] = useState(new Array(6).fill(null));
  const [types, setTypes] = useState(new Array(6).fill("image/png"));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [dragging, setDragging] = useState(null);
  const inputRefs = useRef([]);

  function loadFile(file, idx) {
    const type = file.type || "image/png";
    const reader = new FileReader();
    reader.onload = (e) => {
      const b64 = e.target.result.split(",")[1];
      setImages(prev => { const n = [...prev]; n[idx] = { b64, src: e.target.result }; return n; });
      setTypes(prev => { const n = [...prev]; n[idx] = type; return n; });
    };
    reader.readAsDataURL(file);
  }

  function handleDrop(e, idx) {
    e.preventDefault();
    setDragging(null);
    if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0], idx);
  }

  async function analyze() {
    setLoading(true);
    setError("");
    setResult(null);

    const content = [];
    images.forEach((img, i) => {
      if (img) {
        content.push({ type: "text", text: `[Chart ${i + 1}: ${API_LABELS[i]}]` });
        content.push({ type: "image", source: { type: "base64", media_type: types[i], data: img.b64 } });
      }
    });

    content.push({
      type: "text", text:
`You are the most precise GEX options flow analyst alive. Your only job: find the exact NDX strike prices where dealer hedging is the most forced and most urgent right now.

You have been given up to 6 charts. Use ALL of them together. Cross-reference GEX, theta, and IV to score each wall.

SCORING — rank each wall by ALL of these simultaneously:
1. GEX SIZE at that strike — larger = bigger dealer hedge obligation
2. THETA at that strike — LOW theta = options still have full time value = hedge obligation is LIVE and large. High theta = decaying fast = dealers hedge less
3. IV LEVEL — if IV chart is provided, read the current IV. Lower IV = tighter dealer hedging bands = walls are stickier. Higher IV = wider bands = walls can blow through faster.
4. DISTANCE FROM SPOT — closer to current price = more delta sensitivity = dealers must act NOW

Best walls = large GEX + low theta + near spot.

RETURN ONLY THIS JSON. No text. No markdown. No backticks. Nothing else:
{
  "bias": "bullish|bearish|neutral",
  "iv_read": "IV level read from chart as a string, or null",
  "call_walls": [
    {"ndx": number, "urgency": "HIGH|MED|LOW", "reason": "under 12 words why this is a hard wall"},
    {"ndx": number, "urgency": "HIGH|MED|LOW", "reason": "under 12 words"},
    {"ndx": number, "urgency": "HIGH|MED|LOW", "reason": "under 12 words"}
  ],
  "put_walls": [
    {"ndx": number, "urgency": "HIGH|MED|LOW", "reason": "under 12 words why this is a hard wall"},
    {"ndx": number, "urgency": "HIGH|MED|LOW", "reason": "under 12 words"},
    {"ndx": number, "urgency": "HIGH|MED|LOW", "reason": "under 12 words"}
  ]
}

RULES:
- Exactly 3 call walls, exactly 3 put walls — strongest first
- ndx = raw NDX index price only (NOT NQ futures price)
- Only use levels clearly visible in the charts
- Be precise — do not round unless chart shows rounded numbers`
    });

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 800, messages: [{ role: "user", content }] })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error.message);
      const raw = data.content.map(i => i.text || "").join("").replace(/```json|```/g, "").trim();
      setResult(JSON.parse(raw));
    } catch (e) {
      setError(e.message || "Failed. Try a sharper screenshot.");
    } finally {
      setLoading(false);
    }
  }

  function copyLevels() {
    if (!result) return;
    const lines = [`NDX GEX WALLS — ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`];
    lines.push(`BIAS: ${(result.bias || "neutral").toUpperCase()}${result.iv_read ? " | IV: " + result.iv_read : ""}`, "");
    lines.push("CALL WALLS:");
    (result.call_walls || []).forEach((w, i) => lines.push(`  #${i + 1}  ${w.ndx}  [${w.urgency}]  ${w.reason}`));
    lines.push("", "PUT WALLS:");
    (result.put_walls || []).forEach((w, i) => lines.push(`  #${i + 1}  ${w.ndx}  [${w.urgency}]  ${w.reason}`));
    navigator.clipboard.writeText(lines.join("\n"));
  }

  const hasMain = !!images[0];
  const biasColor = result?.bias === "bullish" ? "#00ff88" : result?.bias === "bearish" ? "#ff3355" : "#ffd93d";

  const mono = { fontFamily: "'Share Tech Mono', monospace" };

  return (
    <div style={{ background: "#060809", minHeight: "100vh", color: "#a0b8c0", ...mono, padding: "24px 16px" }}>
      <link href="https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap" rel="stylesheet" />

      {/* Header */}
      <div style={{ borderBottom: "1px solid #161e24", paddingBottom: 12, marginBottom: 20, display: "flex", alignItems: "baseline", gap: 14 }}>
        <span style={{ fontSize: 18, color: "#00ff88", letterSpacing: 5 }}>GEX WALLS</span>
        <span style={{ fontSize: 9, color: "#3a5060", letterSpacing: 3 }}>NDX LEVELS // NQ FUTURES</span>
      </div>

      {/* Top 2 big slots */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
        {[0, 1].map(i => <Slot key={i} idx={i} info={SLOT_LABELS[i]} img={images[i]} dragging={dragging} setDragging={setDragging} onDrop={handleDrop} onFile={loadFile} inputRef={el => inputRefs.current[i] = el} big />)}
      </div>

      {/* Bottom 4 small slots */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 10, marginBottom: 14 }}>
        {[2, 3, 4, 5].map(i => <Slot key={i} idx={i} info={SLOT_LABELS[i]} img={images[i]} dragging={dragging} setDragging={setDragging} onDrop={handleDrop} onFile={loadFile} inputRef={el => inputRefs.current[i] = el} />)}
      </div>

      {/* Thumbs */}
      {images.some(Boolean) && (
        <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap" }}>
          {images.map((img, i) => img ? <img key={i} src={img.src} style={{ height: 44, width: "auto", border: "1px solid #161e24", objectFit: "cover" }} /> : null)}
        </div>
      )}

      {/* Analyze button */}
      <button
        onClick={analyze}
        disabled={!hasMain || loading}
        style={{
          width: "100%", padding: 14, background: "transparent",
          border: "1px solid #00ff88", color: loading ? "transparent" : "#00ff88",
          ...mono, fontSize: 12, letterSpacing: 6, cursor: hasMain && !loading ? "pointer" : "not-allowed",
          opacity: !hasMain ? 0.2 : 1, marginBottom: 16, position: "relative", overflow: "hidden",
          transition: "all 0.15s"
        }}
      >
        {loading ? "ANALYZING..." : "FIND WALLS"}
      </button>

      {/* Error */}
      {error && (
        <div style={{ background: "rgba(255,51,85,0.06)", border: "1px solid rgba(255,51,85,0.25)", color: "#ff3355", padding: "12px 14px", fontSize: 10, letterSpacing: 1, marginBottom: 14 }}>
          ⚠ {error}
        </div>
      )}

      {/* Results */}
      {result && (
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid #161e24", paddingBottom: 10, marginBottom: 16 }}>
            <span style={{ fontSize: 8, color: "#3a5060", letterSpacing: 2 }}>
              RAN AT {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
            <span style={{ fontSize: 10, letterSpacing: 3, padding: "5px 12px", border: `1px solid ${biasColor}`, color: biasColor }}>
              {(result.bias || "NEUTRAL").toUpperCase()}{result.iv_read ? `  //  IV ${result.iv_read}` : ""}
            </span>
          </div>

          <div style={{ fontSize: 8, letterSpacing: 4, color: "#3a5060", marginBottom: 6 }}>CALL WALLS — RESISTANCE</div>
          {(result.call_walls || []).map((w, i) => <WallRow key={i} w={w} rank={i + 1} type="call" />)}

          <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "14px 0 4px", fontSize: 8, color: "#3a5060", letterSpacing: 3 }}>
            <div style={{ flex: 1, height: 1, background: "#161e24" }} />
            PUT WALLS — SUPPORT
            <div style={{ flex: 1, height: 1, background: "#161e24" }} />
          </div>
          {(result.put_walls || []).map((w, i) => <WallRow key={i} w={w} rank={i + 1} type="put" />)}

          <button onClick={copyLevels} style={{ marginTop: 16, padding: "9px 18px", background: "transparent", border: "1px solid #3a5060", color: "#3a5060", ...mono, fontSize: 9, letterSpacing: 3, cursor: "pointer" }}>
            ⎘ COPY NDX LEVELS
          </button>
        </div>
      )}
    </div>
  );
}

function Slot({ idx, info, img, dragging, setDragging, onDrop, onFile, inputRef, big }) {
  const mono = { fontFamily: "'Share Tech Mono', monospace" };
  const isOver = dragging === idx;
  return (
    <div
      onDragOver={e => { e.preventDefault(); setDragging(idx); }}
      onDragLeave={() => setDragging(null)}
      onDrop={e => onDrop(e, idx)}
      onClick={() => inputRef?.click()}
      style={{
        border: `1px dashed ${img ? "rgba(0,255,136,0.5)" : isOver ? "#00ff88" : "#3a5060"}`,
        padding: big ? "20px 10px" : "12px 8px",
        textAlign: "center", cursor: "pointer", position: "relative",
        fontSize: big ? 9 : 8, letterSpacing: 1,
        color: img ? "#00ff88" : isOver ? "#a0b8c0" : "#3a5060",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        gap: 4, minHeight: big ? 110 : 70,
        background: isOver ? "rgba(0,255,136,0.03)" : "transparent",
        transition: "all 0.15s", ...mono
      }}
    >
      <input ref={inputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={e => { if (e.target.files[0]) onFile(e.target.files[0], idx); }} />
      <div style={{ fontSize: big ? 20 : 16, opacity: img ? 1 : 0.4 }}>{img ? "✓" : info.icon}</div>
      <div style={{ letterSpacing: 2 }}>{img ? "LOADED" : info.label}</div>
      {!img && <div style={{ fontSize: 7, color: "#161e24", letterSpacing: 1 }}>{info.sub}</div>}
    </div>
  );
}

function WallRow({ w, rank, type }) {
  const mono = { fontFamily: "'Share Tech Mono', monospace" };
  const borderColor = type === "call" ? "#00ff88" : "#ff3355";
  const priceColor = type === "call" ? "#00ff88" : "#ff3355";
  const tagColor = w.urgency === "HIGH" ? "#ffd93d" : w.urgency === "MED" ? "#3a5060" : "#161e24";
  const tagLabel = w.urgency === "HIGH" ? "⚡ HIGH" : w.urgency === "MED" ? "MED" : "LOW";

  return (
    <div style={{ display: "flex", alignItems: "center", padding: "12px 14px", borderLeft: `3px solid ${borderColor}`, background: "rgba(255,255,255,0.012)", gap: 12, marginBottom: 4, ...mono }}>
      <div style={{ fontSize: 9, color: "#3a5060", width: 14, flexShrink: 0 }}>#{rank}</div>
      <div style={{ fontSize: 26, color: priceColor, flexShrink: 0, minWidth: 105, letterSpacing: 1 }}>
        {Number(w.ndx || 0).toLocaleString()}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
        <div>
          <span style={{ fontSize: 7, letterSpacing: 2, padding: "2px 5px", border: `1px solid ${tagColor}`, color: tagColor }}>{tagLabel}</span>
        </div>
        <div style={{ fontSize: 9, color: "#3a5060", letterSpacing: 0.5, lineHeight: 1.4 }}>{w.reason}</div>
      </div>
    </div>
  );
}
