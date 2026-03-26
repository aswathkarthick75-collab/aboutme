import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { sendCommand } from "./services/api";
import "./App.css";

const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

export default function App() {
  const navigate = useNavigate();
  const recognitionRef = useRef(null);
  const manualStopRef = useRef(false);
  const liveTextRef = useRef("");
  const finalTextRef = useRef("");
  const [messages, setMessages] = useState([]);
  const [listening, setListening] = useState(false);
  const [liveText, setLiveText] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [inputText, setInputText] = useState("");
  const [promptIndex, setPromptIndex] = useState(0);

  const prompts = [
    "What would you like to do?!",
    "How are you feeling today?!",
    "What is on your mind?!",
  ];

  useEffect(() => {
    try {
      localStorage.setItem("chatHistory", JSON.stringify(messages));
    } catch {
      // Ignore storage errors
    }
  }, [messages]);

  useEffect(() => {
    liveTextRef.current = liveText;
  }, [liveText]);

  const processVoiceCommand = async (finalText) => {
    if (!finalText) return;
    const lowerText = finalText.toLowerCase();

    // ─── Exit/Close Commands ───
    if (lowerText.includes("exit lens") || lowerText.includes("close lens") || lowerText.includes("go back")) {
      handleMicToggle();
      return;
    }

    // ─── Activate Electron Lens Mode ───
    if (
      lowerText.includes("open youtube") ||
      lowerText.includes("open google") ||
      lowerText.includes("activate lens") ||
      lowerText.includes("lens mode")
    ) {
      if (window.electronAPI) {
        window.electronAPI.activateLens();
        setMessages((prev) => [
          ...prev,
          { text: finalText, sender: "user" },
          { text: "Activating Lens Mode...", sender: "bot" },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { text: finalText, sender: "user" },
          { text: "Lens Mode requires the desktop app (Electron). Run with: npm run electron:dev", sender: "bot" },
        ]);
      }
      return;
    }

    // Send to backend API
    const userMsg = { text: finalText, sender: "user" };
    setMessages((prev) => [...prev, userMsg]);

    try {
      const response = await sendCommand(finalText);
      const botMsg = { text: response.message || "Done.", sender: "bot" };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      const botMsg = { text: "Processing your request...", sender: "bot" };
      setMessages((prev) => [...prev, botMsg]);
    }
  };

  useEffect(() => {
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onstart = () => setListening(true);

    recognition.onresult = (event) => {
      let interimTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0]?.transcript || "";
        if (result.isFinal) {
          const finalText = text.trim();
          if (finalText) {
            processVoiceCommand(finalText);
            signalOverlay("update-caption", finalText);
          }
        } else {
          interimTranscript += text;
        }
      }
      setLiveText(interimTranscript);
      if (interimTranscript) {
        signalOverlay("update-caption", interimTranscript);
      }
    };

    recognition.onend = () => {
      // Auto-restart unless user manually stopped
      if (!manualStopRef.current && recognitionRef.current) {
        try {
          recognition.start();
        } catch {
          setListening(false);
        }
        return;
      }
      setListening(false);
      setLiveText("");
      manualStopRef.current = false;
    };

    recognition.onerror = (event) => {
      console.log("Speech error:", event.error);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setListening(false);
        setMessages((prev) => [...prev, { text: "Microphone access denied. Allow mic in your browser settings.", sender: "bot" }]);
      }
      // For other errors (no-speech, aborted, network) — let onend handle restart
    };

    recognitionRef.current = recognition;
    return () => {
      manualStopRef.current = true;
      try { recognition.stop(); } catch {}
      recognitionRef.current = null;
    };
  }, []);

  // Real-time audio analysis for responsiveness
  useEffect(() => {
    if (!listening) {
      setVoiceLevel(0);
      return;
    }

    let audioCtx;
    let analyser;
    let source;
    let animationFrameId;

    const startAnalysis = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioCtx.createAnalyser();
        source = audioCtx.createMediaStreamSource(stream);
        source.connect(analyser);

        analyser.fftSize = 256;
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        const updateLevel = () => {
          analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < bufferLength; i++) {
            sum += dataArray[i];
          }
          const average = sum / bufferLength;
          // Normalize average (0-255) to a scale suitable for our glow (roughly 0-1.5)
          const level = Math.min(1.5, average / 45); 
          setVoiceLevel(Number(level.toFixed(2)));
          animationFrameId = requestAnimationFrame(updateLevel);
        };

        updateLevel();
      } catch (err) {
        console.error("Audio analysis failed:", err);
      }
    };

    startAnalysis();

    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      if (source) source.disconnect();
      if (audioCtx) audioCtx.close();
    };
  }, [listening]);

  useEffect(() => {
    if (messages.length > 0) return;
    const interval = setInterval(() => {
      setPromptIndex((prev) => (prev + 1) % prompts.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [messages.length, prompts.length]);

  // Signal Electron overlay via local HTTP server
  const signalOverlay = (action, text = "") => {
    fetch("http://127.0.0.1:9876", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, text }),
    }).catch(() => {
      // Electron not running — silently ignore
    });
  };

  const handleMicToggle = () => {
    if (!recognitionRef.current) {
      setMessages((prev) => [...prev, { text: "Speech recognition is not supported.", sender: "bot" }]);
      return;
    }
    if (listening) {
      manualStopRef.current = true;
      recognitionRef.current.stop();
      setLiveText("");
      signalOverlay("update-caption", ""); // Clear overlay
      signalOverlay("hide-overlay");
      return;
    }
    finalTextRef.current = "";
    setLiveText("");
    manualStopRef.current = false;
    try {
      recognitionRef.current.start();
    } catch {
      setMessages((prev) => [...prev, { text: "Could not start mic. Try again.", sender: "bot" }]);
    }
    signalOverlay("show-overlay");
  };

  const handleSend = () => {
    const trimmed = inputText.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();

    // Activate Lens via text
    if (lower.includes("open youtube") || lower.includes("lens mode") || lower.includes("activate lens")) {
      if (window.electronAPI) {
        window.electronAPI.activateLens();
        setMessages((prev) => [...prev, { text: trimmed, sender: "user" }, { text: "Activating Lens Mode...", sender: "bot" }]);
      } else {
        setMessages((prev) => [...prev, { text: trimmed, sender: "user" }, { text: "Lens Mode requires the desktop app.", sender: "bot" }]);
      }
      setInputText("");
      return;
    }

    const userMsg = { text: trimmed, sender: "user" };
    const botMsg = { text: "Processing your request...", sender: "bot" };
    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInputText("");
  };

  return (
    <div className="app">
      <div className="glitter-layer" aria-hidden="true" />
      <div className="glitter-layer-2" aria-hidden="true" />
      <div className="glitter-layer-3" aria-hidden="true" />
      <div className="glitter-layer-4" aria-hidden="true" />
      <div className="glitter-layer-5" aria-hidden="true" />

      <header className="topbar">
        <div className="brand">LUMI</div>
        <div className="menu-wrap">
          <button
            className="menu-button"
            type="button"
            aria-expanded={menuOpen}
            aria-label="Open menu"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span className="menu-line" />
            <span className="menu-line" />
            <span className="menu-line" />
          </button>
          {menuOpen && (
            <div className="menu-dropdown">
              <button className="menu-item" type="button" onClick={() => navigate("/about")}>About Me</button>
              <button className="menu-item" type="button" onClick={() => { setMenuOpen(false); navigate("/history"); }}>History</button>
            </div>
          )}
        </div>
      </header>

      <main className="main">
        <section className="chat">
          <div className="chat-header" />
          <div className="chat-body">
            {messages.length === 0 && (
              <div className="empty-state">
                <div>{prompts[promptIndex]}</div>
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} className={`bubble ${msg.sender}`}>{msg.text}</div>
            ))}
          </div>
          <div className="chat-input">
            <button className={`mic-button ${listening ? "active" : ""}`} type="button" onClick={handleMicToggle}>
              <span className="mic-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" role="presentation">
                  <path d="M12 14.75a3.75 3.75 0 0 0 3.75-3.75v-5a3.75 3.75 0 0 0-7.5 0v5A3.75 3.75 0 0 0 12 14.75Zm6-3.75a.75.75 0 0 0-1.5 0 4.5 4.5 0 0 1-9 0 .75.75 0 0 0-1.5 0 6 6 0 0 0 5.25 5.94V20h-2a.75.75 0 0 0 0 1.5h6a.75.75 0 0 0 0-1.5h-2v-3.06A6 6 0 0 0 18 11Z" />
                </svg>
              </span>
            </button>
            <input
              className="chat-text-input"
              type="text"
              placeholder="Type something!"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleSend(); }}
            />
            <button className="send-button" type="button" onClick={handleSend}>Send</button>
          </div>
        </section>

        <section className="character" aria-label="Character area">
          <div className="status-panel-empty">
            <img src="/avatar png.png" alt="LUMI Avatar" className="character-avatar" />
            <div className="avatar-glow" />
          </div>
        </section>
      </main>

      <div className="voice-glow" style={{ "--level": voiceLevel }} aria-hidden="true">
        <div className="voice-glow-core" />
        <div className="voice-glow-halo" />
      </div>

      {/* ─── Lens Mode Fallback (Browser Only) ─── */}
      {!window.electronAPI && listening && (
        <div className="overlay browser-lens">
          <div className="lens-topbar">
            <div className="lens-brand">
              <span className="lens-mode-badge">(Browser Mode)</span>
            </div>
            <div className="lens-tip">Run 'npm run electron:dev' for Always-On-Top Mode</div>
            <button className="exit-lens-btn" type="button" onClick={handleMicToggle}>
              ✕ Exit
            </button>
          </div>
          <div className="bottom-panel">
            <div className={`caption-bar ${liveText ? "has-text" : ""}`}>
              <div className="caption-text">
                {liveText || <span className="caption-placeholder">Listening...</span>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* The Desktop Lens is managed by the Electron Overlay Window (Always-on-top) */}
    </div>
  );
}