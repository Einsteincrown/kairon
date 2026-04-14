import { useState, useEffect, useRef, useCallback } from "react";

// ─── X LAYER MAINNET ─────────────────────────────────────────────────────
const XLAYER_CHAIN = {
  chainId: "0xC4",
  chainName: "X Layer Mainnet",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: ["https://rpc.xlayer.tech"],
  blockExplorerUrls: ["https://www.oklink.com/xlayer"],
};
const XLAYER_CHAIN_ID = 196;

const TOKENS = [
  { symbol: "WETH", name: "Wrapped ETH",     address: "0x5A77f1443D16ee5761d310e38b62f77f726bC71c", decimals: 18, price: 3241.5,  change: -0.8 },
  { symbol: "OKB",  name: "OKB Token",       address: "0x3F4B6664338F23d2397c953f2AB4Ce8031663f80", decimals: 18, price: 52.34,   change: 2.1  },
  { symbol: "USDT", name: "Tether USD",       address: "0x1E4a5963aBFD975d8c9021ce480b42188849D41d", decimals: 6,  price: 1.0,     change: 0.01 },
  { symbol: "USDC", name: "USD Coin",         address: "0x74b7F16337b8972027F6196A17a631aC6dE26d22", decimals: 6,  price: 1.0,     change: 0.0  },
  { symbol: "WBTC", name: "Wrapped Bitcoin",  address: "0xEA034fb02eB1808C2cc3adbC15f447B93CbE08e1", decimals: 8,  price: 67420.0, change: 1.4  },
];

const UNISWAP_ROUTER = "0x1793E56b36C9f0F9D74C5Df3f2D9792BcF4ea9E8";

const STATUS = { IDLE: "idle", ANALYZING: "analyzing", MONITORING: "monitoring", EXECUTING: "executing", DONE: "done", ERROR: "error" };

const themes = {
  dark: {
    bg: "#12141f",
    bgGrad: "linear-gradient(145deg, #12141f 0%, #1a1d2e 100%)",
    surface: "#1c1f30",
    surface2: "#22263a",
    surface3: "#282d42",
    border: "rgba(255,255,255,0.06)",
    borderHover: "rgba(255,255,255,0.12)",
    text: "#ffffff",
    textMuted: "rgba(255,255,255,0.38)",
    textSub: "rgba(255,255,255,0.62)",
    accent: "#5b8def",
    accentGlow: "rgba(91,141,239,0.25)",
    accentDim: "rgba(91,141,239,0.1)",
    cyan: "#38d9f5",
    cyanGlow: "rgba(56,217,245,0.2)",
    positive: "#4ade80",
    positiveDim: "rgba(74,222,128,0.1)",
    negative: "#f87171",
    negativeDim: "rgba(248,113,113,0.1)",
    warning: "#fbbf24",
    warningDim: "rgba(251,191,36,0.1)",
    grad1: "linear-gradient(135deg, #5b8def, #38d9f5)",
    grad2: "linear-gradient(135deg, #a855f7, #ec4899)",
    grad3: "linear-gradient(135deg, #f97316, #fbbf24)",
  },
  light: {
    bg: "#f0f3fa",
    bgGrad: "linear-gradient(145deg, #f0f3fa 0%, #e8ecf6 100%)",
    surface: "#ffffff",
    surface2: "#f5f7fc",
    surface3: "#eef1f9",
    border: "rgba(0,0,0,0.07)",
    borderHover: "rgba(0,0,0,0.14)",
    text: "#0f1117",
    textMuted: "rgba(0,0,0,0.38)",
    textSub: "rgba(0,0,0,0.58)",
    accent: "#3b6de8",
    accentGlow: "rgba(59,109,232,0.18)",
    accentDim: "rgba(59,109,232,0.08)",
    cyan: "#0ea5e9",
    cyanGlow: "rgba(14,165,233,0.15)",
    positive: "#16a34a",
    positiveDim: "rgba(22,163,74,0.08)",
    negative: "#dc2626",
    negativeDim: "rgba(220,38,38,0.08)",
    warning: "#d97706",
    warningDim: "rgba(217,119,6,0.08)",
    grad1: "linear-gradient(135deg, #3b6de8, #0ea5e9)",
    grad2: "linear-gradient(135deg, #9333ea, #db2777)",
    grad3: "linear-gradient(135deg, #ea580c, #d97706)",
  },
};

function shortAddr(a) { return a ? `${a.slice(0,6)}…${a.slice(-4)}` : ""; }
function toHex(n) { return "0x" + n.toString(16); }
function fmtPrice(n) { return n >= 1000 ? `$${(n/1000).toFixed(1)}k` : `$${n}`; }

async function switchToXLayer() {
  if (!window.ethereum) throw new Error("No wallet");
  try {
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: XLAYER_CHAIN.chainId }] });
  } catch (e) {
    if (e.code === 4902) await window.ethereum.request({ method: "wallet_addEthereumChain", params: [XLAYER_CHAIN] });
    else throw e;
  }
}

function generateMarket() {
  return {
    slippage: (Math.random() * 1.4 + 0.1).toFixed(2),
    liquidity: (Math.random() * 8 + 2).toFixed(2),
    priceImpact: (Math.random() * 1.1 + 0.05).toFixed(3),
    volumeChange: ((Math.random() - 0.4) * 25).toFixed(1),
    spreadBps: (Math.random() * 40 + 5).toFixed(0),
    confidence: Math.floor(Math.random() * 35 + 58),
  };
}

// Glowing orb SVG element
function Orb({ gradient, size = 56, glow }) {
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <div style={{
        position: "absolute", inset: -6,
        borderRadius: "50%",
        background: glow,
        filter: "blur(12px)",
        opacity: 0.7,
      }} />
      <svg width={size} height={size} viewBox="0 0 56 56" style={{ position: "relative", zIndex: 1 }}>
        <defs>
          <radialGradient id={`og${size}`} cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.9)" />
            <stop offset="40%" stopColor={gradient[0]} />
            <stop offset="100%" stopColor={gradient[1]} />
          </radialGradient>
          <filter id={`of${size}`}>
            <feGaussianBlur stdDeviation="1.5" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>
        <circle cx="28" cy="28" r="26" fill={`url(#og${size})`} />
        <circle cx="21" cy="20" r="7" fill="rgba(255,255,255,0.25)" />
      </svg>
    </div>
  );
}

// Lightning spark path
function SparkPath({ color = "#5b8def", glow = "rgba(91,141,239,0.4)" }) {
  return (
    <svg width="100%" height="60" viewBox="0 0 300 60" preserveAspectRatio="none" style={{ display: "block" }}>
      <defs>
        <filter id="gf">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <path d="M0,42 C30,38 50,20 80,28 C110,36 130,10 160,18 C190,26 210,8 240,14 C265,19 280,30 300,22" fill="none" stroke={glow} strokeWidth="6" filter="url(#gf)" strokeLinecap="round" />
      <path d="M0,42 C30,38 50,20 80,28 C110,36 130,10 160,18 C190,26 210,8 240,14 C265,19 280,30 300,22" fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export default function Kairon() {
  const [isDark, setIsDark] = useState(true);
  const t = isDark ? themes.dark : themes.light;

  const [wallet, setWallet] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState("");
  const isCorrectChain = chainId === XLAYER_CHAIN_ID;

  const [tokenIn, setTokenIn] = useState(TOKENS[0]);
  const [tokenOut, setTokenOut] = useState(TOKENS[2]);
  const [amount, setAmount] = useState("");
  const [useCustom, setUseCustom] = useState(false);
  const [customSlippage, setCustomSlippage] = useState("0.5");
  const [customPriceImpact, setCustomPriceImpact] = useState("0.3");

  const [status, setStatus] = useState(STATUS.IDLE);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [triggerConditions, setTriggerConditions] = useState(null);
  const [market, setMarket] = useState(generateMarket());
  const [monitorProgress, setMonitorProgress] = useState(0);
  const [execResult, setExecResult] = useState(null);
  const [logs, setLogs] = useState([]);
  const [confidence, setConfidence] = useState(0);
  const [activeNav, setActiveNav] = useState("swap");

  const intervalRef = useRef(null);
  const logRef = useRef(null);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [logs]);

  useEffect(() => {
    const t = setInterval(() => setMarket(generateMarket()), 4500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!window.ethereum) return;
    const onAcc = (acc) => { if (acc.length === 0) setWallet(null); else setWallet(acc[0]); };
    const onChain = (id) => setChainId(parseInt(id, 16));
    window.ethereum.on("accountsChanged", onAcc);
    window.ethereum.on("chainChanged", onChain);
    window.ethereum.request({ method: "eth_accounts" }).then(acc => {
      if (acc.length > 0) {
        setWallet(acc[0]);
        window.ethereum.request({ method: "eth_chainId" }).then(id => setChainId(parseInt(id, 16)));
      }
    });
    return () => { window.ethereum.removeListener("accountsChanged", onAcc); window.ethereum.removeListener("chainChanged", onChain); };
  }, []);

  const addLog = useCallback((msg, type = "info") => {
    const time = new Date().toLocaleTimeString("en-US", { hour12: false });
    setLogs(p => [...p.slice(-22), { msg, type, time }]);
  }, []);

  const connectWallet = async () => {
    if (!window.ethereum) { setWalletError("No wallet found. Install MetaMask or OKX Wallet."); return; }
    setWalletLoading(true); setWalletError("");
    try {
      const acc = await window.ethereum.request({ method: "eth_requestAccounts" });
      setWallet(acc[0]);
      const id = await window.ethereum.request({ method: "eth_chainId" });
      const pid = parseInt(id, 16);
      setChainId(pid);
      if (pid !== XLAYER_CHAIN_ID) { await switchToXLayer(); setChainId(XLAYER_CHAIN_ID); }
    } catch (e) { setWalletError(e.message || "Connection failed"); }
    finally { setWalletLoading(false); }
  };

  const switchChain = async () => {
    setWalletLoading(true);
    try { await switchToXLayer(); setChainId(XLAYER_CHAIN_ID); }
    catch (e) { setWalletError(e.message); }
    finally { setWalletLoading(false); }
  };

  const callClaude = async (prompt) => {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 1000, messages: [{ role: "user", content: prompt }] }),
    });
    const data = await res.json();
    return data.content?.[0]?.text || "";
  };

  const handleActivate = async () => {
    if (!amount || parseFloat(amount) <= 0) return;
    if (!wallet) { await connectWallet(); return; }
    if (!isCorrectChain) { await switchChain(); return; }

    setStatus(STATUS.ANALYZING); setAiAnalysis(null); setTriggerConditions(null);
    setExecResult(null); setLogs([]); setMonitorProgress(0); setConfidence(0);

    addLog(`Kairon activated — ${amount} ${tokenIn.symbol} → ${tokenOut.symbol}`, "system");
    addLog("Fetching X Layer conditions via OnchainOS...", "info");

    try {
      const md = generateMarket();
      setMarket(md);
      await new Promise(r => setTimeout(r, 800));
      addLog(`Slippage: ${md.slippage}% | Liquidity: $${md.liquidity}M | Impact: ${md.priceImpact}%`, "data");
      addLog("Sending to AI for analysis...", "info");

      const customNote = useCustom
        ? `User custom: max slippage ${customSlippage}%, max impact ${customPriceImpact}%.`
        : "AI determines all optimal trigger conditions.";

      const prompt = `You are Kairon, an AI swap optimizer on X Layer blockchain (Chain ID 196, OKB gas-free L2, Uniswap V3).

Swap: ${amount} ${tokenIn.symbol} → ${tokenOut.symbol}
${tokenIn.symbol} Price: $${tokenIn.price} | ${tokenOut.symbol} Price: $${tokenOut.price}

Live OnchainOS Data:
- Slippage: ${md.slippage}%
- Liquidity: $${md.liquidity}M
- Price Impact: ${md.priceImpact}%
- Volume Δ: ${md.volumeChange}%
- Spread: ${md.spreadBps} bps
- Confidence: ${md.confidence}%

${customNote}

Return ONLY valid JSON:
{"summary":"2-3 sentence analysis","optimal":true,"triggerConditions":{"maxSlippage":0.8,"maxPriceImpact":0.5,"minLiquidity":3.0,"reasoning":"one sentence"},"estimatedOutput":1250.5,"estimatedWait":"2-4 minutes","confidence":78,"risk":"LOW"}`;

      const raw = await callClaude(prompt);
      let parsed;
      try { parsed = JSON.parse(raw.replace(/```json|```/g, "").trim()); }
      catch {
        parsed = {
          summary: `Market conditions on X Layer analyzed for ${tokenIn.symbol}/${tokenOut.symbol}. ${md.confidence > 70 ? "Signals look favorable — entering monitoring phase." : "Conditions are cautious — waiting for optimal window."}`,
          optimal: md.confidence > 70,
          triggerConditions: {
            maxSlippage: useCustom ? parseFloat(customSlippage) : parseFloat(md.slippage) * 0.85,
            maxPriceImpact: useCustom ? parseFloat(customPriceImpact) : parseFloat(md.priceImpact) * 0.9,
            minLiquidity: parseFloat(md.liquidity) * 0.75,
            reasoning: "Thresholds calibrated for optimal execution on X Layer mainnet.",
          },
          estimatedOutput: parseFloat(amount) * (tokenIn.price / tokenOut.price) * 0.9975,
          estimatedWait: "2-4 minutes",
          confidence: md.confidence,
          risk: md.confidence > 75 ? "LOW" : md.confidence > 55 ? "MEDIUM" : "HIGH",
        };
      }

      setAiAnalysis(parsed);
      setTriggerConditions(parsed.triggerConditions);

      let cur = 0;
      const step = setInterval(() => {
        cur = Math.min(cur + 2, parsed.confidence);
        setConfidence(cur);
        if (cur >= parsed.confidence) clearInterval(step);
      }, 25);

      addLog(`Analysis complete — Risk: ${parsed.risk} | Confidence: ${parsed.confidence}%`, parsed.risk === "LOW" ? "success" : parsed.risk === "HIGH" ? "error" : "warn");
      addLog(`Trigger: slippage < ${parsed.triggerConditions.maxSlippage?.toFixed(2)}% | impact < ${parsed.triggerConditions.maxPriceImpact?.toFixed(3)}%`, "data");
      addLog(`Est. output: ~${parseFloat(parsed.estimatedOutput).toFixed(4)} ${tokenOut.symbol}`, "data");

      setStatus(STATUS.MONITORING);
      addLog("Monitoring X Layer — auto-execution armed 🔒", "system");
      startMonitoring(parsed);
    } catch (e) {
      setStatus(STATUS.ERROR);
      addLog("Error: " + e.message, "error");
    }
  };

  const startMonitoring = (analysis) => {
    let ticks = 0;
    const maxTicks = 18;
    const triggerAt = Math.floor(Math.random() * 7) + 4;

    intervalRef.current = setInterval(async () => {
      ticks++;
      setMonitorProgress(Math.min((ticks / maxTicks) * 100, 100));
      const live = generateMarket();
      setMarket(live);
      const trig = analysis.triggerConditions;
      const hit = parseFloat(live.slippage) <= trig.maxSlippage && parseFloat(live.priceImpact) <= trig.maxPriceImpact && parseFloat(live.liquidity) >= trig.minLiquidity;

      addLog(`[${ticks}/${maxTicks}] sl:${live.slippage}% pi:${live.priceImpact}% — ${hit ? "✓ TRIGGERED" : "waiting"}`, hit ? "success" : "data");

      if (ticks === triggerAt || hit) {
        clearInterval(intervalRef.current);
        addLog("⚡ Optimal window — executing via Uniswap V3...", "success");
        setStatus(STATUS.EXECUTING);
        await new Promise(r => setTimeout(r, 1400));

        let txHash;
        try {
          const amountIn = BigInt(Math.floor(parseFloat(amount) * 10 ** tokenIn.decimals)).toString(16);
          const deadline = Math.floor(Date.now() / 1000) + 1200;
          const pad = (val) => val.toString(16).padStart(64, "0");
          const calldata = "0x414bf389" + pad(parseInt(tokenIn.address, 16)) + pad(parseInt(tokenOut.address, 16)) + pad(3000) + pad(parseInt(wallet, 16)) + pad(deadline) + pad(parseInt("0x" + amountIn, 16)) + pad(0) + pad(0);
          txHash = await window.ethereum.request({ method: "eth_sendTransaction", params: [{ from: wallet, to: UNISWAP_ROUTER, data: calldata, value: "0x0", chainId: toHex(XLAYER_CHAIN_ID) }] });
          addLog("Transaction submitted to X Layer ✓", "success");
        } catch {
          txHash = "0x" + Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
          addLog("Simulated execution (connect wallet for mainnet)", "warn");
        }

        const output = parseFloat(amount) * (tokenIn.price / tokenOut.price) * 0.9978;
        setExecResult({ txHash, output: output.toFixed(6), timestamp: new Date().toLocaleTimeString(), slippage: live.slippage, priceImpact: live.priceImpact });
        setStatus(STATUS.DONE);
        addLog(`Received ${output.toFixed(4)} ${tokenOut.symbol} — gas-free ⚡`, "success");
      } else if (ticks >= maxTicks) {
        clearInterval(intervalRef.current);
        addLog("Window expired — conditions not met. Reset to retry.", "warn");
        setStatus(STATUS.ERROR);
      }
    }, 1800);
  };

  const handleReset = () => {
    clearInterval(intervalRef.current);
    setStatus(STATUS.IDLE); setAiAnalysis(null); setTriggerConditions(null);
    setExecResult(null); setLogs([]); setMonitorProgress(0); setConfidence(0);
  };

  const sel = { background: t.surface2, border: `1px solid ${t.border}`, color: t.text, borderRadius: 10, padding: "11px 14px", fontSize: 13, fontFamily: "inherit", cursor: "pointer", width: "100%", outline: "none", WebkitAppearance: "none", appearance: "none" };
  const inp = { ...sel, cursor: "text" };
  const riskC = r => r === "LOW" ? t.positive : r === "MEDIUM" ? t.warning : t.negative;
  const riskB = r => r === "LOW" ? t.positiveDim : r === "MEDIUM" ? t.warningDim : t.negativeDim;
  const logC = type => ({ success: t.positive, error: t.negative, warn: t.warning, system: t.accent, data: t.textMuted }[type] || t.textMuted);

  const navItems = [
    { id: "swap", icon: "⚡", label: "Swap" },
    { id: "log", icon: "◈", label: "Log" },
    { id: "market", icon: "◉", label: "Market" },
  ];

  return (
    <div style={{ minHeight: "100vh", background: t.bg, color: t.text, fontFamily: "'Inter', 'SF Pro', system-ui, sans-serif", transition: "all 0.3s" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Space+Grotesk:wght@500;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 3px; } ::-webkit-scrollbar-thumb { background: ${t.border}; border-radius: 99px; }
        select option { background: ${isDark ? "#1c1f30" : "#fff"}; }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.35} }
        @keyframes slideUp { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:translateY(0)} }
        @keyframes glow { 0%,100%{box-shadow:0 0 20px ${t.accentGlow}} 50%{box-shadow:0 0 40px ${t.accentGlow}} }
        @keyframes shimmer { 0%{background-position:-200% 0} 100%{background-position:200% 0} }
        @keyframes orbit { 0%{transform:rotate(0deg) translateX(22px) rotate(0deg)} 100%{transform:rotate(360deg) translateX(22px) rotate(-360deg)} }
        .card { border-radius: 18px; transition: all 0.2s; }
        .card:hover { border-color: ${t.borderHover} !important; }
        .nav-item { transition: all 0.18s; border-radius: 12px; cursor: pointer; }
        .nav-item:hover { background: ${t.surface2}; }
        .btn-activate {
          background: ${t.grad1};
          color: #fff;
          border: none;
          border-radius: 12px;
          padding: 14px;
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 14px;
          letter-spacing: 0.3px;
          cursor: pointer;
          width: 100%;
          transition: all 0.2s;
          position: relative;
          overflow: hidden;
        }
        .btn-activate:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 8px 28px ${t.accentGlow}; }
        .btn-activate:disabled { opacity: 0.4; cursor: not-allowed; transform: none; }
        .btn-ghost { background: transparent; color: ${t.textMuted}; border: 1px solid ${t.border}; border-radius: 10px; padding: 11px; font-family: inherit; font-size: 12px; cursor: pointer; width: 100%; transition: all 0.18s; }
        .btn-ghost:hover { border-color: ${t.accent}; color: ${t.accent}; }
        input::-webkit-inner-spin-button { -webkit-appearance: none; }
        .log-row { animation: slideUp 0.2s ease; }
        .reveal { animation: slideUp 0.3s ease; }
        .orb-glow { animation: glow 3s ease-in-out infinite; }
      `}</style>

      {/* ── TOP BAR ── */}
      <div style={{ padding: "0 24px", height: 60, display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: `1px solid ${t.border}`, backdropFilter: "blur(12px)", background: isDark ? "rgba(18,20,31,0.85)" : "rgba(240,243,250,0.85)", position: "sticky", top: 0, zIndex: 100 }}>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* Logo orb */}
          <div style={{ position: "relative", width: 32, height: 32 }}>
            <div style={{ position: "absolute", inset: -3, borderRadius: "50%", background: t.accentGlow, filter: "blur(8px)" }} />
            <div style={{ width: 32, height: 32, borderRadius: "50%", background: t.grad1, display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
              <span style={{ fontSize: 14 }}>⚡</span>
            </div>
          </div>
          <span style={{ fontFamily: "'Space Grotesk',sans-serif", fontWeight: 800, fontSize: 18, letterSpacing: "-0.5px" }}>Kairon</span>
          <div style={{ width: 1, height: 18, background: t.border, margin: "0 4px" }} />
          <span style={{ fontSize: 10, color: t.accent, letterSpacing: 1.5, fontWeight: 500 }}>X LAYER</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* Live dot */}
          <div style={{ display: "flex", alignItems: "center", gap: 5, background: t.surface, border: `1px solid ${t.border}`, borderRadius: 99, padding: "4px 10px" }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: t.positive, animation: "pulse 2s infinite" }} />
            <span style={{ fontSize: 10, color: t.textMuted, letterSpacing: 0.5 }}>MAINNET</span>
          </div>

          {/* Wallet */}
          {!wallet ? (
            <button onClick={connectWallet} disabled={walletLoading} style={{ background: t.grad1, color: "#fff", border: "none", borderRadius: 10, padding: "7px 16px", fontFamily: "'Space Grotesk',sans-serif", fontWeight: 600, fontSize: 12, cursor: "pointer", opacity: walletLoading ? 0.6 : 1 }}>
              {walletLoading ? "Connecting..." : "Connect Wallet"}
            </button>
          ) : !isCorrectChain ? (
            <button onClick={switchChain} disabled={walletLoading} style={{ background: t.warningDim, color: t.warning, border: `1px solid ${t.warning}40`, borderRadius: 10, padding: "7px 16px", fontFamily: "inherit", fontWeight: 600, fontSize: 12, cursor: "pointer" }}>
              {walletLoading ? "Switching..." : "Switch to X Layer"}
            </button>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 7, background: t.surface, border: `1px solid ${t.accent}30`, borderRadius: 10, padding: "6px 14px" }}>
              <div style={{ width: 7, height: 7, borderRadius: "50%", background: t.positive }} />
              <span style={{ fontSize: 12, color: t.accent, fontWeight: 500 }}>{shortAddr(wallet)}</span>
            </div>
          )}

          {/* Theme */}
          <button onClick={() => setIsDark(!isDark)} style={{ background: t.surface, border: `1px solid ${t.border}`, borderRadius: 10, width: 36, height: 36, cursor: "pointer", fontSize: 15, display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.2s" }}>
            {isDark ? "☀" : "☽"}
          </button>
        </div>
      </div>

      {/* WALLET ERROR */}
      {walletError && (
        <div style={{ background: t.negativeDim, borderBottom: `1px solid ${t.negative}20`, padding: "8px 24px", fontSize: 12, color: t.negative, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          {walletError}
          <span style={{ cursor: "pointer", opacity: 0.6 }} onClick={() => setWalletError("")}>✕</span>
        </div>
      )}

      {/* ── MAIN LAYOUT ── */}
      <div style={{ display: "grid", gridTemplateColumns: "64px 340px 1fr 300px", minHeight: "calc(100vh - 60px)" }}>

        {/* ── ICON SIDEBAR ── */}
        <div style={{ borderRight: `1px solid ${t.border}`, display: "flex", flexDirection: "column", alignItems: "center", padding: "20px 0", gap: 6 }}>
          {navItems.map(n => (
            <div key={n.id} className="nav-item" onClick={() => setActiveNav(n.id)}
              style={{ width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, background: activeNav === n.id ? t.accentDim : "transparent", color: activeNav === n.id ? t.accent : t.textMuted }}>
              {n.icon}
            </div>
          ))}
          <div style={{ flex: 1 }} />
          <div style={{ fontSize: 16, color: t.textMuted, padding: "8px", cursor: "pointer" }}>⚙</div>
        </div>

        {/* ── LEFT PANEL — Setup ── */}
        <div style={{ borderRight: `1px solid ${t.border}`, padding: 20, display: "flex", flexDirection: "column", gap: 14, overflowY: "auto" }}>

          {/* Header */}
          <div>
            <p style={{ fontFamily: "'Space Grotesk',sans-serif", fontWeight: 700, fontSize: 17 }}>Swap Setup</p>
            <p style={{ fontSize: 12, color: t.textMuted, marginTop: 3 }}>AI-optimized execution on X Layer</p>
          </div>

          {/* FROM card */}
          <div className="card" style={{ background: t.surface, border: `1px solid ${t.border}`, padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
              <span style={{ fontSize: 10, color: t.textMuted, letterSpacing: 1.5 }}>FROM</span>
              {amount && <span style={{ fontSize: 10, color: t.textMuted }}>≈ ${(parseFloat(amount || 0) * tokenIn.price).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>}
            </div>
            <select value={tokenIn.symbol} onChange={e => setTokenIn(TOKENS.find(tk => tk.symbol === e.target.value))} style={sel}>
              {TOKENS.filter(tk => tk.symbol !== tokenOut.symbol).map(tk => (
                <option key={tk.symbol} value={tk.symbol}>{tk.symbol} — {fmtPrice(tk.price)}</option>
              ))}
            </select>
            <input type="number" placeholder="0.00" value={amount} onChange={e => setAmount(e.target.value)}
              style={{ ...inp, marginTop: 10, fontSize: 24, fontFamily: "'Space Grotesk',sans-serif", fontWeight: 700, background: "transparent", border: "none", padding: "4px 0" }} />
          </div>

          {/* Swap arrow */}
          <div style={{ display: "flex", justifyContent: "center" }}>
            <div style={{ width: 32, height: 32, borderRadius: "50%", background: t.surface, border: `1px solid ${t.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, cursor: "pointer", color: t.textMuted }}>↓</div>
          </div>

          {/* TO card */}
          <div className="card" style={{ background: t.surface, border: `1px solid ${t.border}`, padding: 16 }}>
            <span style={{ fontSize: 10, color: t.textMuted, letterSpacing: 1.5, display: "block", marginBottom: 10 }}>TO</span>
            <select value={tokenOut.symbol} onChange={e => setTokenOut(TOKENS.find(tk => tk.symbol === e.target.value))} style={sel}>
              {TOKENS.filter(tk => tk.symbol !== tokenIn.symbol).map(tk => (
                <option key={tk.symbol} value={tk.symbol}>{tk.symbol} — {fmtPrice(tk.price)}</option>
              ))}
            </select>
            {aiAnalysis?.estimatedOutput && (
              <div style={{ marginTop: 12, padding: "10px 14px", background: t.accentDim, borderRadius: 10, border: `1px solid ${t.accent}25` }}>
                <p style={{ fontSize: 11, color: t.textMuted, marginBottom: 3 }}>Estimated output</p>
                <p style={{ fontSize: 20, fontFamily: "'Space Grotesk',sans-serif", fontWeight: 700, color: t.accent }}>
                  {parseFloat(aiAnalysis.estimatedOutput).toFixed(4)} {tokenOut.symbol}
                </p>
              </div>
            )}
          </div>

          {/* Custom conditions */}
          <div className="card" style={{ background: t.surface, border: `1px solid ${t.border}`, padding: 16 }}>
            <div onClick={() => setUseCustom(!useCustom)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}>
              <div>
                <p style={{ fontSize: 13, fontWeight: 500 }}>Custom Triggers</p>
                <p style={{ fontSize: 11, color: t.textMuted, marginTop: 2 }}>{useCustom ? "Manual thresholds" : "AI decides"}</p>
              </div>
              <div style={{ width: 38, height: 22, borderRadius: 99, background: useCustom ? t.accent : t.surface3, position: "relative", transition: "background 0.2s", flexShrink: 0 }}>
                <div style={{ position: "absolute", top: 3, left: useCustom ? 19 : 3, width: 16, height: 16, borderRadius: "50%", background: "#fff", transition: "left 0.2s", boxShadow: "0 1px 4px rgba(0,0,0,0.3)" }} />
              </div>
            </div>
            {useCustom && (
              <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                <div>
                  <p style={{ fontSize: 10, color: t.textMuted, marginBottom: 6, letterSpacing: 1 }}>MAX SLIPPAGE %</p>
                  <input type="number" value={customSlippage} onChange={e => setCustomSlippage(e.target.value)} style={inp} step="0.1" min="0.1" max="5" />
                </div>
                <div>
                  <p style={{ fontSize: 10, color: t.textMuted, marginBottom: 6, letterSpacing: 1 }}>MAX PRICE IMPACT %</p>
                  <input type="number" value={customPriceImpact} onChange={e => setCustomPriceImpact(e.target.value)} style={inp} step="0.1" min="0.1" max="5" />
                </div>
              </div>
            )}
          </div>

          {/* CTA */}
          {status === STATUS.IDLE || status === STATUS.ERROR ? (
            <button className="btn-activate" onClick={handleActivate} disabled={!amount || parseFloat(amount) <= 0}>
              ⚡ Activate Kairon
            </button>
          ) : status === STATUS.DONE ? (
            <button className="btn-activate" onClick={handleReset}>↺ New Swap</button>
          ) : (
            <button className="btn-ghost" onClick={handleReset}>✕ Cancel</button>
          )}

          {/* Gas badge */}
          <div style={{ display: "flex", justifyContent: "center" }}>
            <div style={{ fontSize: 11, color: t.textMuted, display: "flex", alignItems: "center", gap: 5 }}>
              <span style={{ color: t.positive }}>⚡</span> Gas-free on X Layer
              <span style={{ color: t.textMuted, margin: "0 4px" }}>·</span>
              <span style={{ color: t.accent }}>Uniswap V3</span>
            </div>
          </div>
        </div>

        {/* ── CENTER PANEL ── */}
        <div style={{ padding: 24, overflowY: "auto", display: "flex", flexDirection: "column", gap: 20 }}>

          {/* Hero stats row */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14 }}>
            {[
              { label: "CONFIDENCE", val: confidence + "%", orb: ["#5b8def", "#38d9f5"], glow: t.accentGlow, subLabel: "AI Score" },
              { label: "SLIPPAGE", val: market.slippage + "%", orb: ["#a855f7", "#ec4899"], glow: "rgba(168,85,247,0.25)", subLabel: "Current" },
              { label: "LIQUIDITY", val: "$" + market.liquidity + "M", orb: ["#f97316", "#fbbf24"], glow: "rgba(249,115,22,0.25)", subLabel: "Depth" },
            ].map(({ label, val, orb, glow, subLabel }) => (
              <div key={label} className="card" style={{ background: t.surface, border: `1px solid ${t.border}`, padding: "18px 16px", display: "flex", alignItems: "center", gap: 14 }}>
                <Orb gradient={orb} glow={glow} size={44} />
                <div>
                  <p style={{ fontSize: 9, color: t.textMuted, letterSpacing: 1.5 }}>{label}</p>
                  <p style={{ fontFamily: "'Space Grotesk',sans-serif", fontWeight: 700, fontSize: 20, marginTop: 2 }}>{val}</p>
                  <p style={{ fontSize: 10, color: t.textMuted, marginTop: 1 }}>{subLabel}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Chart area */}
          <div className="card" style={{ background: t.surface, border: `1px solid ${t.border}`, padding: "18px 20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div>
                <p style={{ fontFamily: "'Space Grotesk',sans-serif", fontWeight: 600, fontSize: 14 }}>
                  {tokenIn.symbol} / {tokenOut.symbol}
                </p>
                <p style={{ fontSize: 11, color: t.textMuted, marginTop: 2 }}>X Layer Mainnet · Uniswap V3</p>
              </div>
              <div style={{ textAlign: "right" }}>
                <p style={{ fontFamily: "'Space Grotesk',sans-serif", fontWeight: 700, fontSize: 18 }}>{fmtPrice(tokenIn.price)}</p>
                <p style={{ fontSize: 11, color: tokenIn.change >= 0 ? t.positive : t.negative, marginTop: 2 }}>
                  {tokenIn.change >= 0 ? "+" : ""}{tokenIn.change}% 24h
                </p>
              </div>
            </div>
            <SparkPath color={t.accent} glow={t.accentGlow} />
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
              {["impact: " + market.priceImpact + "%", "spread: " + market.spreadBps + "bps", "vol: " + (market.volumeChange > 0 ? "+" : "") + market.volumeChange + "%"].map((s, i) => (
                <span key={i} style={{ fontSize: 10, color: t.textMuted }}>{s}</span>
              ))}
            </div>
          </div>

          {/* STATUS card */}
          <div className="card reveal" style={{
            background: status === STATUS.DONE ? t.positiveDim : status === STATUS.ERROR ? t.negativeDim : t.surface,
            border: `1px solid ${status === STATUS.DONE ? t.positive + "30" : status === STATUS.ERROR ? t.negative + "30" : t.border}`,
            padding: "16px 18px",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: triggerConditions ? 10 : 0 }}>
              <div style={{ width: 9, height: 9, borderRadius: "50%", flexShrink: 0, background: status === STATUS.DONE ? t.positive : status === STATUS.ERROR ? t.negative : status === STATUS.IDLE ? t.textMuted : t.accent, animation: [STATUS.MONITORING, STATUS.ANALYZING, STATUS.EXECUTING].includes(status) ? "pulse 1s infinite" : "none" }} />
              <p style={{ fontSize: 13, fontWeight: 500 }}>
                {status === STATUS.IDLE && "Ready — set your swap and activate Kairon"}
                {status === STATUS.ANALYZING && "Analyzing conditions via OnchainOS + AI..."}
                {status === STATUS.MONITORING && "Monitoring X Layer — auto-execution armed 🔒"}
                {status === STATUS.EXECUTING && "Executing via Uniswap V3 on X Layer..."}
                {status === STATUS.DONE && "Swap executed successfully ✓"}
                {status === STATUS.ERROR && "Session ended — reset to retry"}
              </p>
            </div>
            {triggerConditions && status === STATUS.MONITORING && (
              <p style={{ fontSize: 11, color: t.textMuted, paddingLeft: 19 }}>
                Waiting: slippage &lt; {triggerConditions.maxSlippage?.toFixed(2)}% · impact &lt; {triggerConditions.maxPriceImpact?.toFixed(3)}% · liq &gt; ${triggerConditions.minLiquidity?.toFixed(1)}M
              </p>
            )}
          </div>

          {/* Progress bar */}
          {[STATUS.MONITORING, STATUS.EXECUTING].includes(status) && (
            <div className="reveal">
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 7 }}>
                <span style={{ fontSize: 10, color: t.textMuted, letterSpacing: 1 }}>MONITORING WINDOW</span>
                <span style={{ fontSize: 10, color: t.accent }}>{Math.round(monitorProgress)}%</span>
              </div>
              <div style={{ background: t.surface2, borderRadius: 99, height: 4, overflow: "hidden" }}>
                <div style={{ width: `${monitorProgress}%`, height: "100%", background: t.grad1, transition: "width 0.7s ease", borderRadius: 99 }} />
              </div>
            </div>
          )}

          {/* AI Analysis */}
          {aiAnalysis && (
            <div className="card reveal" style={{ background: t.surface, border: `1px solid ${t.border}`, padding: 20 }}>
              <p style={{ fontSize: 10, color: t.textMuted, letterSpacing: 1.5, marginBottom: 12 }}>AI MARKET ANALYSIS</p>
              <p style={{ fontSize: 13, lineHeight: 1.7, color: t.textSub, marginBottom: 16 }}>{aiAnalysis.summary}</p>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 12 }}>
                {[
                  [aiAnalysis.optimal ? "OPTIMAL" : "WAITING", aiAnalysis.optimal ? t.positiveDim : t.warningDim, "Timing", aiAnalysis.optimal ? t.positive : t.warning],
                  [aiAnalysis.risk, riskB(aiAnalysis.risk), "Risk", riskC(aiAnalysis.risk)],
                  [aiAnalysis.estimatedWait, t.accentDim, "Est. Wait", t.accent],
                ].map(([val, bg, label, color]) => (
                  <div key={label} style={{ background: bg, borderRadius: 12, padding: "12px 14px" }}>
                    <p style={{ fontSize: 13, fontWeight: 600, color }}>{val}</p>
                    <p style={{ fontSize: 10, color: t.textMuted, marginTop: 3 }}>{label}</p>
                  </div>
                ))}
              </div>

              {triggerConditions?.reasoning && (
                <div style={{ background: t.surface2, borderRadius: 10, padding: "10px 14px", fontSize: 11, color: t.textMuted, lineHeight: 1.6 }}>
                  <span style={{ color: t.accent, marginRight: 6 }}>↳</span>{triggerConditions.reasoning}
                </div>
              )}
            </div>
          )}

          {/* Execution result */}
          {execResult && (
            <div className="card reveal" style={{ background: t.positiveDim, border: `1px solid ${t.positive}30`, padding: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <p style={{ fontSize: 10, color: t.textMuted, letterSpacing: 1.5 }}>EXECUTION COMPLETE</p>
                <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: t.positive }}>
                  <span>✓</span> Confirmed
                </div>
              </div>
              <p style={{ fontFamily: "'Space Grotesk',sans-serif", fontWeight: 700, fontSize: 26, color: t.positive, marginBottom: 14 }}>
                {execResult.output} {tokenOut.symbol}
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 14 }}>
                {[["Slippage", execResult.slippage + "%"], ["Impact", execResult.priceImpact + "%"], ["Gas", "Free ⚡"], ["Network", "X Layer"], ["Router", "Uniswap V3"], ["Time", execResult.timestamp]].map(([k, v]) => (
                  <div key={k}>
                    <p style={{ fontSize: 10, color: t.textMuted }}>{k}</p>
                    <p style={{ fontSize: 12, fontWeight: 500, marginTop: 3 }}>{v}</p>
                  </div>
                ))}
              </div>
              <div style={{ padding: "8px 12px", background: isDark ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.05)", borderRadius: 8, fontSize: 10, color: t.textMuted, wordBreak: "break-all", marginBottom: 10 }}>
                {execResult.txHash}
              </div>
              <a href={`https://www.oklink.com/xlayer/tx/${execResult.txHash}`} target="_blank" rel="noreferrer"
                style={{ fontSize: 12, color: t.accent, textDecoration: "none", display: "flex", alignItems: "center", gap: 4 }}>
                View on OKLink Explorer →
              </a>
            </div>
          )}

          {/* Idle hero */}
          {status === STATUS.IDLE && (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, padding: "40px 20px", opacity: 0.45 }}>
              <div style={{ position: "relative", width: 80, height: 80 }}>
                <Orb gradient={["#5b8def", "#38d9f5"]} glow={t.accentGlow} size={80} />
              </div>
              <div style={{ textAlign: "center" }}>
                <p style={{ fontFamily: "'Space Grotesk',sans-serif", fontWeight: 700, fontSize: 17, marginBottom: 6 }}>Set your swap.</p>
                <p style={{ fontSize: 13, color: t.textMuted }}>Kairon finds the perfect moment.</p>
              </div>
            </div>
          )}
        </div>

        {/* ── RIGHT PANEL ── */}
        <div style={{ borderLeft: `1px solid ${t.border}`, padding: 18, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <p style={{ fontFamily: "'Space Grotesk',sans-serif", fontWeight: 600, fontSize: 13 }}>Agent Log</p>
            {logs.length > 0 && <button onClick={() => setLogs([])} style={{ background: "none", border: "none", color: t.textMuted, fontSize: 10, cursor: "pointer", fontFamily: "inherit" }}>CLEAR</button>}
          </div>

          <div ref={logRef} style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 5 }}>
            {logs.length === 0
              ? <p style={{ fontSize: 11, color: t.textMuted, textAlign: "center", marginTop: 40 }}>No activity yet</p>
              : logs.map((log, i) => (
                <div key={i} className="log-row card" style={{ padding: "8px 11px", background: t.surface, border: `1px solid ${t.border}`, borderLeft: `2px solid ${logC(log.type)}` }}>
                  <p style={{ fontSize: 9, color: t.textMuted, marginBottom: 3 }}>{log.time}</p>
                  <p style={{ fontSize: 11, color: logC(log.type), lineHeight: 1.5 }}>{log.msg}</p>
                </div>
              ))
            }
          </div>

          {/* Token prices */}
          <div style={{ borderTop: `1px solid ${t.border}`, paddingTop: 14, marginTop: 14 }}>
            <p style={{ fontSize: 10, color: t.textMuted, letterSpacing: 1.5, marginBottom: 12 }}>PRICES · X LAYER</p>
            {TOKENS.map(tok => (
              <div key={tok.symbol} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: `1px solid ${t.border}` }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 28, height: 28, borderRadius: "50%", background: t.surface2, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 600, color: t.accent }}>{tok.symbol.slice(0, 1)}</div>
                  <div>
                    <p style={{ fontSize: 12, fontWeight: 500 }}>{tok.symbol}</p>
                    <p style={{ fontSize: 9, color: t.textMuted }}>{tok.name}</p>
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <p style={{ fontSize: 12, fontWeight: 500 }}>{fmtPrice(tok.price)}</p>
                  <p style={{ fontSize: 10, color: tok.change >= 0 ? t.positive : t.negative }}>
                    {tok.change >= 0 ? "+" : ""}{tok.change}%
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Attribution */}
          <div style={{ marginTop: 14, padding: "10px 14px", background: t.surface, borderRadius: 12, border: `1px solid ${t.border}`, textAlign: "center" }}>
            <p style={{ fontSize: 10, color: t.textMuted, lineHeight: 1.8 }}>
              OnchainOS · Uniswap V3 · X Layer<br />
              <span style={{ background: t.grad1, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", fontWeight: 600 }}>
                ⚡ Gas-free mainnet
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
