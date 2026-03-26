import { useState, useRef, useEffect } from "react";
import { useSpeechToText } from "../hooks/useSpeechToText";

/**
 * VoiceInput
 * Text appears in real-time as you speak.
 * Spoken text is appended across sessions; manual editing allowed when idle.
 */
export default function VoiceInput() {
  const { transcript, isListening, startListening, stopListening, supported, error } =
    useSpeechToText();

  const savedTextRef = useRef("");
  const [displayText, setDisplayText] = useState("");

  // While listening, show saved text + live transcript.
  // When listening stops (manual or unexpected), sync savedTextRef.
  useEffect(() => {
    if (isListening) {
      setDisplayText(savedTextRef.current + transcript);
    } else {
      savedTextRef.current = displayText;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcript, isListening]);

  const handleToggle = () => {
    if (isListening) {
      // Commit this session before stopping.
      savedTextRef.current = displayText;
      stopListening();
    } else {
      startListening();
    }
  };

  const handleChange = (e) => {
    if (!isListening) {
      setDisplayText(e.target.value);
      savedTextRef.current = e.target.value;
    }
  };

  if (!supported) {
    return (
      <p style={{ color: "#c0392b", fontWeight: 500 }}>
        Speech recognition is not supported. Please use Chrome or Edge.
      </p>
    );
  }

  return (
    <div style={styles.container}>
      <textarea
        value={displayText}
        onChange={handleChange}
        readOnly={isListening}
        placeholder="Click 'Speak' and start talking — text appears instantly as you speak."
        rows={5}
        style={{
          ...styles.textarea,
          cursor: isListening ? "not-allowed" : "text",
          borderColor: isListening ? "#e67e22" : "#8B5E3C",
        }}
      />

      <button onClick={handleToggle} style={styles.button(isListening)}>
        {isListening ? "Stop Listening \uD83C\uDFA4" : "Speak \uD83C\uDFA4"}
      </button>

      {isListening && <span style={styles.indicator}>● Listening…</span>}
      {error && <p style={styles.error}>{error}</p>}
    </div>
  );
}

const styles = {
  container: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "12px",
    width: "100%",
    maxWidth: "600px",
    margin: "0 auto",
  },
  textarea: {
    width: "100%",
    padding: "12px 16px",
    fontSize: "16px",
    lineHeight: "1.6",
    borderRadius: "10px",
    border: "2px solid",
    background: "rgba(255,255,255,0.08)",
    color: "#f5e6d3",
    resize: "vertical",
    outline: "none",
    fontFamily: "inherit",
    transition: "border-color 0.2s",
    boxSizing: "border-box",
  },
  button: (listening) => ({
    padding: "10px 28px",
    fontSize: "15px",
    fontWeight: 600,
    borderRadius: "8px",
    border: "none",
    cursor: "pointer",
    background: listening
      ? "linear-gradient(135deg, #c0392b, #e74c3c)"
      : "linear-gradient(135deg, #8B5E3C, #c47d4f)",
    color: "#fff",
    boxShadow: "0 4px 14px rgba(0,0,0,0.35)",
    transition: "background 0.25s",
    letterSpacing: "0.5px",
  }),
  indicator: {
    fontSize: "13px",
    color: "#e67e22",
    fontWeight: 500,
    letterSpacing: "0.5px",
  },
  error: {
    fontSize: "13px",
    color: "#e74c3c",
    fontWeight: 500,
    textAlign: "center",
    margin: 0,
    maxWidth: "500px",
  },
};
