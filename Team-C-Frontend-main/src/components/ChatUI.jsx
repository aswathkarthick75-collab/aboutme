import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { sendCommand } from "../services/api";

const SpeechRecognitionAPI =
  typeof window !== "undefined"
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;

/**
 * ChatUI Component
 * Voice-first chat interface — auto-listens and restarts after each response
 */
export default function ChatUI() {
  const navigate = useNavigate();
  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem("lumi_messages");
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasGreeted, setHasGreeted] = useState(false);

  // Conversational follow-up state
  // null  = no pending follow-up
  // { pending_command, followup_type }  = waiting for user's next input
  const [pendingFollowup, setPendingFollowup] = useState(null);

  // Voice state
  const [assistantState, setAssistantState] = useState("ready");
  const [autoListen, setAutoListen] = useState(true);

  // Refs
  const recognitionRef = useRef(null);
  const shouldListenRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const isProcessingRef = useRef(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const lastCommandRef = useRef("");  // Prevent duplicate commands
  const selectedVoiceRef = useRef(null);  // Cache selected female voice
  const processCommandRef = useRef(null); // Always-current ref — avoids stale closure in recognition

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Persist conversation to localStorage so it survives navigation
  useEffect(() => {
    if (messages.length > 0) {
      try {
        localStorage.setItem("lumi_messages", JSON.stringify(messages.slice(-100)));
      } catch { /* storage quota exceeded — ignore */ }
    }
  }, [messages]);

  // ── Get/cache female voice ────────────────────────────────────────
  const getFemaleVoice = useCallback(() => {
    if (selectedVoiceRef.current) return selectedVoiceRef.current;

    const voices = window.speechSynthesis.getVoices();
    console.log("Available voices:", voices.map(v => v.name));

    // Known male voice names to exclude
    const maleVoices = ["david", "mark", "james", "richard", "george", "daniel", "male"];

    // Filter to English voices only, excluding male voices
    const englishVoices = voices.filter(v => 
      v.lang.startsWith("en") && 
      !maleVoices.some(male => v.name.toLowerCase().includes(male))
    );

    // Priority order: Microsoft Zira > Samantha > Hazel > other female Windows voices > any non-male English
    const femaleVoice = 
      englishVoices.find(v => v.name.includes("Microsoft Zira")) ||
      englishVoices.find(v => v.name.includes("Samantha")) ||
      englishVoices.find(v => v.name.includes("Microsoft Hazel")) ||
      englishVoices.find(v => v.name.includes("Microsoft Susan")) ||
      englishVoices.find(v => v.name.toLowerCase().includes("female")) ||
      englishVoices.find(v => v.name.includes("Google UK English Female")) ||
      englishVoices[0]; // First available non-male English voice

    if (femaleVoice) {
      selectedVoiceRef.current = femaleVoice;
      console.log("LUMI Voice selected:", femaleVoice.name);
    } else {
      console.warn("No female voice found, available:", voices.map(v => v.name));
    }
    return femaleVoice;
  }, []);

  // ── Speech Synthesis ──────────────────────────────────────────────
  const speakText = useCallback((text) => {
    return new Promise((resolve) => {
      if (!text || !window.speechSynthesis) { resolve(); return; }

      // Stop recognition while speaking to prevent LUMI hearing itself
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch (_) { /* ignore */ }
      }

      // Cancel any ongoing speech to prevent overlap
      window.speechSynthesis.cancel();
      isSpeakingRef.current = true;
      setAssistantState("speaking");

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      utterance.lang = "en-US";

      // Use consistent female voice
      const voice = getFemaleVoice();
      if (voice) utterance.voice = voice;

      utterance.onend = () => {
        isSpeakingRef.current = false;
        resolve();
      };

      utterance.onerror = (e) => {
        console.error("Speech synthesis error:", e);
        isSpeakingRef.current = false;
        resolve();
      };

      window.speechSynthesis.speak(utterance);
    });
  }, [getFemaleVoice]);

  // ── Recognition helpers ───────────────────────────────────────────
  const pauseRecognition = useCallback(() => {
    shouldListenRef.current = false;
    if (recognitionRef.current) {
      try { recognitionRef.current.abort(); } catch (_) { /* ignore */ }
    }
  }, []);

  const startRecognition = useCallback(() => {
    console.log("startRecognition called. SpeechAPI:", !!SpeechRecognitionAPI, "speaking:", isSpeakingRef.current, "processing:", isProcessingRef.current);
    
    if (!SpeechRecognitionAPI) {
      console.error("SpeechRecognition API not available");
      return;
    }
    
    if (isSpeakingRef.current || isProcessingRef.current) {
      console.log("Cannot start recognition - speaking or processing");
      return;
    }
    
    // Abort any existing recognition
    if (recognitionRef.current) {
      try { recognitionRef.current.abort(); } catch (_) { /* ignore */ }
    }

    const recognition = new SpeechRecognitionAPI();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      console.log("Recognition started");
      setAssistantState("listening");
    };

    recognition.onresult = (event) => {
      const last = event.results[event.results.length - 1];
      if (!last.isFinal) return;
      const transcript = last[0].transcript.trim().toLowerCase();

      // Ignore background noise or extremely short utterances
      if (!transcript || transcript.length < 3) return;

      // Prevent duplicate commands (same command within short time)
      if (transcript === lastCommandRef.current) {
        console.log("Duplicate command ignored:", transcript);
        return;
      }
      lastCommandRef.current = transcript;

      // Clear duplicate check after 3 seconds
      setTimeout(() => {
        if (lastCommandRef.current === transcript) {
          lastCommandRef.current = "";
        }
      }, 3000);

      shouldListenRef.current = false;
      // Use ref so we always call the CURRENT processCommand, not the stale first-render version
      if (processCommandRef.current) {
        processCommandRef.current(transcript, true);
      }
    };

    recognition.onerror = (event) => {
      console.log("Speech recognition error:", event.error);
      
      // For no-speech/aborted/network, just let onend handle the restart
      if (["no-speech", "aborted"].includes(event.error)) {
        // Ensure we'll restart on onend
        return;
      }
      
      // Network error - wait a bit longer before restart
      if (event.error === "network") {
        console.log("Network error, will retry...");
        return;
      }
      
      console.error("Speech error:", event.error);
      setError(
        event.error === "not-allowed"
          ? "Microphone access denied. Allow mic in your browser settings."
          : `Speech error: ${event.error}`
      );
      shouldListenRef.current = false;
      setAssistantState("ready");
    };

    recognition.onend = () => {
      console.log("Recognition ended. shouldListen:", shouldListenRef.current, "speaking:", isSpeakingRef.current, "processing:", isProcessingRef.current);
      
      if (shouldListenRef.current && !isSpeakingRef.current && !isProcessingRef.current) {
        // Restart recognition after a short delay
        setTimeout(() => {
          if (shouldListenRef.current && !isSpeakingRef.current && !isProcessingRef.current) {
            console.log("Restarting recognition...");
            startRecognition();
          }
        }, 300);
      } else if (!isProcessingRef.current && !isSpeakingRef.current) {
        setAssistantState("ready");
      }
    };

    recognitionRef.current = recognition;
    shouldListenRef.current = true;

    try { recognition.start(); }
    catch (err) {
      console.error("Could not start recognition:", err);
      shouldListenRef.current = false;
      setAssistantState("ready");
    }
  }, []);

  const resumeListeningAfterResponse = useCallback(() => {
    if (autoListen && SpeechRecognitionAPI) {
      // 1000ms delay so the mic doesn't pick up the tail-end of TTS
      setTimeout(() => {
        if (!isSpeakingRef.current && !isProcessingRef.current) {
          shouldListenRef.current = true;
          startRecognition();
        }
      }, 1000);
    } else {
      setAssistantState("ready");
    }
  }, [autoListen, startRecognition]);

  // ── Process command (typed or spoken) ─────────────────────────────
  const processCommand = async (command, isVoice = false) => {
    if (!command.trim() || isLoading) return;

    // ── About page voice navigation ────────────────────────────────
    const lower = command.toLowerCase();
    if (
      lower.includes("about lumi") ||
      lower.includes("open about") ||
      lower.includes("tell me about lumi") ||
      lower.includes("what is lumi")
    ) {
      navigate("/about");
      return;
    }

    pauseRecognition();
    isProcessingRef.current = true;

    // ── Follow-up handling ─────────────────────────────────────────
    // If there is a pending follow-up (e.g. user was asked for a meeting title),
    // this input IS the answer — combine it with the original command and
    // clear the pending state before sending.
    let actualCommand = command;
    if (pendingFollowup) {
      if (pendingFollowup.followup_type === "meeting_title") {
        actualCommand = `${pendingFollowup.pending_command} titled ${command.trim()}`;
        console.log("[LUMI] Follow-up resolved. Combined command:", actualCommand);
        console.log("[LUMI] Clearing pending follow-up state.");
        setPendingFollowup(null);
      }
    }

    setMessages((prev) => [...prev, { id: Date.now(), type: "user", text: command, isVoice }]);
    setInputValue("");
    setIsLoading(true);
    setAssistantState("processing");
    setError("");

    try {
      const response = await sendCommand(actualCommand);

      // display_text — shown in chat bubble (may contain full details like file paths)
      const displayText = response.message || "Command executed successfully.";
      // speech_text — short, natural version for TTS; falls back to displayText
      const ttsText = response.speech_text || displayText;

      // ── Store pending follow-up if backend requests one ────────────
      if (response.needs_followup) {
        console.log("[LUMI] Setting pending follow-up state:", {
          followup_type: response.followup_type,
          pending_command: response.pending_command,
        });
        setPendingFollowup({
          followup_type: response.followup_type,
          pending_command: response.pending_command,
        });
      }

      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, type: "assistant", text: displayText },
      ]);

      isProcessingRef.current = false;
      await speakText(ttsText);
      resumeListeningAfterResponse();
    } catch (err) {
      setError("Failed to connect to backend. Make sure the server is running.");
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, type: "error", text: "Connection error. Ensure the backend is running on http://localhost:8000" },
      ]);
      isProcessingRef.current = false;
      resumeListeningAfterResponse();
    } finally {
      setIsLoading(false);
    }
  };

  // Keep processCommandRef in sync with the latest processCommand on every render
  useEffect(() => {
    processCommandRef.current = processCommand;
  });

  // ── Load voices on mount ──────────────────────────────────────────
  useEffect(() => {
    // Voices may load asynchronously in some browsers
    const loadVoices = () => {
      getFemaleVoice();
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [getFemaleVoice]);

  // ── Greeting + auto-start on mount ────────────────────────────────
  useEffect(() => {
    if (!hasGreeted) {
      setHasGreeted(true);

      if (messages.length === 0) {
        // Fresh session — full greeting
        const greeting =
          "Hello! I'm LUMI, your personal AI assistant. Just speak a command and I'll help you.";
        setMessages([{ id: Date.now(), type: "assistant", text: greeting }]);

        setTimeout(() => {
          speakText(greeting).then(() => {
            if (autoListen && SpeechRecognitionAPI) {
              shouldListenRef.current = true;
              startRecognition();
            }
          });
        }, 100);
      } else {
        // Restored session — skip greeting, start listening directly
        setTimeout(() => {
          if (autoListen && SpeechRecognitionAPI) {
            shouldListenRef.current = true;
            startRecognition();
          }
        }, 500);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      shouldListenRef.current = false;
      if (recognitionRef.current) { try { recognitionRef.current.abort(); } catch (_) { /* ignore */ } }
      window.speechSynthesis.cancel();
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await processCommand(inputValue.trim());
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSubmit(e); }
  };

  const toggleListening = () => {
    if (shouldListenRef.current) {
      console.log("Stopping listening...");
      shouldListenRef.current = false;
      setAutoListen(false);
      pauseRecognition();
      setAssistantState("ready");
    } else {
      console.log("Starting listening...");
      setAutoListen(true);
      shouldListenRef.current = true;
      startRecognition();
    }
  };

  const getStatusText = () => {
    switch (assistantState) {
      case "listening":  return "🎤 Listening...";
      case "processing": return "⚙️ Processing...";
      case "speaking":   return "🔊 Speaking...";
      default:           return "● Ready";
    }
  };

  const getStatusColor = () => {
    switch (assistantState) {
      case "listening":  return "#f97316";
      case "processing": return "#eab308";
      case "speaking":   return "#22c55e";
      default:           return "#4ade80";
    }
  };

  const isListening = assistantState === "listening";

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <h1 style={styles.title}>LUMI Assistant</h1>
        <span style={{ ...styles.status, color: getStatusColor() }}>
          {getStatusText()}
        </span>
      </div>

      {/* Messages */}
      <div style={styles.messagesContainer}>
        {messages.map((msg) => (
          <div
            key={msg.id}
            style={{
              ...styles.message,
              ...(msg.type === "user" ? styles.userMessage : {}),
              ...(msg.type === "assistant" ? styles.assistantMessage : {}),
              ...(msg.type === "error" ? styles.errorMessage : {}),
            }}
          >
            <span style={styles.messageLabel}>
              {msg.type === "user"
                ? msg.isVoice ? "You 🎤" : "You"
                : msg.type === "error" ? "Error" : "LUMI"}
            </span>
            <p style={styles.messageText}>{msg.text}</p>
          </div>
        ))}
        {isLoading && (
          <div style={{ ...styles.message, ...styles.assistantMessage }}>
            <span style={styles.messageLabel}>LUMI</span>
            <p style={styles.messageText}>
              <span style={styles.typingIndicator}>●●●</span>
            </p>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Form */}
      <form onSubmit={handleSubmit} style={styles.inputForm}>
        <button
          type="button"
          onClick={toggleListening}
          style={{
            ...styles.micButton,
            background: isListening
              ? "linear-gradient(135deg, #dc2626, #ef4444)"
              : "linear-gradient(135deg, #8B5E3C, #c47d4f)",
            animation: isListening ? "pulse 1.2s infinite" : "none",
          }}
          disabled={isLoading}
          title={isListening ? "Stop listening" : "Start listening"}
        >
          {isListening ? "⏹️" : "🎤"}
        </button>

        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type or speak a command..."
          style={styles.input}
          disabled={isLoading}
        />
        <button
          type="submit"
          style={{
            ...styles.sendButton,
            opacity: isLoading || !inputValue.trim() ? 0.6 : 1,
          }}
          disabled={isLoading || !inputValue.trim()}
        >
          {isLoading ? "..." : "Send"}
        </button>
      </form>

      {/* Quick Commands */}
      <div style={styles.quickCommands}>
        <span style={styles.quickLabel}>Quick commands:</span>
        {["what time is it", "battery status", "take screenshot", "increase volume"].map(
          (cmd) => (
            <button
              key={cmd}
              style={styles.quickButton}
              onClick={() => processCommand(cmd)}
              disabled={isLoading}
            >
              {cmd}
            </button>
          )
        )}
      </div>

      {/* Voice status banner */}
      <div style={styles.voiceInstructions}>
        <p>
          {!SpeechRecognitionAPI
            ? "⚠️ Speech recognition not supported. Use Chrome or Edge."
            : isListening
            ? "🎤 Listening — speak a command now..."
            : "💡 LUMI auto-listens after each response. Click 🎤 to start manually."}
        </p>
      </div>

      {error && <p style={styles.errorText}>{error}</p>}

      <style>{`
        @keyframes pulse {
          0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(239,68,68,0.5); }
          50% { transform: scale(1.05); box-shadow: 0 0 15px 5px rgba(239,68,68,0.3); }
        }
      `}</style>
    </div>
  );
}

const styles = {
  container: {
    display: "flex",
    flexDirection: "column",
    height: "100%",
    maxWidth: "800px",
    margin: "0 auto",
    padding: "16px",
    boxSizing: "border-box",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "16px",
    padding: "12px 16px",
    background: "rgba(255,255,255,0.05)",
    borderRadius: "12px",
  },
  title: {
    margin: 0,
    fontSize: "24px",
    fontWeight: 600,
    color: "#f5e6d3",
  },
  status: {
    fontSize: "14px",
    fontWeight: 500,
  },
  messagesContainer: {
    flex: 1,
    overflowY: "auto",
    padding: "16px",
    background: "rgba(0,0,0,0.3)",
    borderRadius: "12px",
    marginBottom: "16px",
    minHeight: "300px",
    maxHeight: "calc(100vh - 400px)",
  },
  message: {
    marginBottom: "12px",
    padding: "12px 16px",
    borderRadius: "12px",
    maxWidth: "85%",
  },
  userMessage: {
    marginLeft: "auto",
    background: "linear-gradient(135deg, #8B5E3C, #c47d4f)",
    color: "#fff",
  },
  assistantMessage: {
    marginRight: "auto",
    background: "rgba(255,255,255,0.08)",
    color: "#f5e6d3",
  },
  errorMessage: {
    marginRight: "auto",
    background: "rgba(220, 38, 38, 0.2)",
    color: "#fca5a5",
    border: "1px solid rgba(220, 38, 38, 0.3)",
  },
  messageLabel: {
    display: "block",
    fontSize: "12px",
    fontWeight: 600,
    marginBottom: "4px",
    opacity: 0.7,
  },
  messageText: {
    margin: 0,
    fontSize: "15px",
    lineHeight: 1.5,
  },
  typingIndicator: {
    animation: "pulse 1.5s ease-in-out infinite",
  },
  inputForm: {
    display: "flex",
    gap: "12px",
  },
  micButton: {
    width: "52px",
    height: "52px",
    fontSize: "20px",
    fontWeight: 600,
    borderRadius: "50%",
    border: "none",
    cursor: "pointer",
    color: "#fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transition: "transform 0.2s, background 0.2s",
    flexShrink: 0,
  },
  input: {
    flex: 1,
    padding: "14px 18px",
    fontSize: "15px",
    borderRadius: "12px",
    border: "2px solid #8B5E3C",
    background: "rgba(255,255,255,0.08)",
    color: "#f5e6d3",
    outline: "none",
    transition: "border-color 0.2s",
  },
  sendButton: {
    padding: "14px 28px",
    fontSize: "15px",
    fontWeight: 600,
    borderRadius: "12px",
    border: "none",
    cursor: "pointer",
    background: "linear-gradient(135deg, #8B5E3C, #c47d4f)",
    color: "#fff",
    transition: "opacity 0.2s, transform 0.1s",
  },
  quickCommands: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    marginTop: "12px",
    alignItems: "center",
  },
  quickLabel: {
    fontSize: "13px",
    color: "#a8a29e",
    marginRight: "4px",
  },
  quickButton: {
    padding: "6px 12px",
    fontSize: "12px",
    borderRadius: "16px",
    border: "1px solid rgba(139, 94, 60, 0.5)",
    background: "rgba(139, 94, 60, 0.2)",
    color: "#f5e6d3",
    cursor: "pointer",
    transition: "background 0.2s",
  },
  voiceInstructions: {
    marginTop: "12px",
    padding: "10px 14px",
    background: "rgba(139, 94, 60, 0.15)",
    borderRadius: "8px",
    fontSize: "13px",
    color: "#d4c0a8",
    textAlign: "center",
  },
  errorText: {
    marginTop: "12px",
    fontSize: "13px",
    color: "#fca5a5",
    textAlign: "center",
  },
};
