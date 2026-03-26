import { useState, useRef } from "react";

const SpeechRecognitionAPI =
  typeof window !== "undefined"
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;

export function useSpeechToText() {
  const [transcript, setTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState("");

  // shouldListenRef = user's intent to keep listening (survives session restarts)
  const shouldListenRef = useRef(false);
  const recognitionRef = useRef(null);
  // Text accumulated across auto-restarted sessions within one "listening" period
  const cumulativeRef = useRef("");
  // Final results from the current session (used to carry over on auto-restart)
  const sessionFinalRef = useRef("");

  const supported = Boolean(SpeechRecognitionAPI);

  function startSession() {
    const recognition = new SpeechRecognitionAPI();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      let sessionFinal = "";
      let sessionInterim = "";
      for (let i = 0; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          sessionFinal += event.results[i][0].transcript;
        } else {
          sessionInterim += event.results[i][0].transcript;
        }
      }
      sessionFinalRef.current = sessionFinal;
      setTranscript(cumulativeRef.current + sessionFinal + sessionInterim);
    };

    recognition.onerror = (event) => {
      // "aborted" = we called abort() ourselves — expected, ignore.
      // "no-speech" = silence timeout — we auto-restart, so ignore silently.
      if (event.error === "aborted" || event.error === "no-speech") return;

      const messages = {
        "not-allowed":
          "Microphone access denied. Click the lock icon in the address bar and allow microphone.",
        network:
          "Speech recognition blocked on this network. Try on a mobile hotspot or home Wi-Fi.",
        "audio-capture":
          "No microphone found. Please connect a microphone and try again.",
        "service-not-allowed":
          "Speech service blocked. Make sure the page is on localhost or HTTPS.",
      };
      setError(messages[event.error] || `Speech error: ${event.error}`);
      shouldListenRef.current = false; // real error — stop auto-restarting
    };

    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return; // stale instance

      if (shouldListenRef.current) {
        // Session ended due to silence/no-speech — carry over text and restart.
        cumulativeRef.current += sessionFinalRef.current;
        sessionFinalRef.current = "";
        setTimeout(() => {
          if (shouldListenRef.current) startSession();
        }, 150); // small delay avoids Chrome throttling rapid restarts
      } else {
        setIsListening(false);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch (err) {
      setError(`Could not start: ${err.message}`);
      shouldListenRef.current = false;
      setIsListening(false);
    }
  }

  const startListening = () => {
    if (!SpeechRecognitionAPI || shouldListenRef.current) return;
    setError("");
    setTranscript("");
    cumulativeRef.current = "";
    sessionFinalRef.current = "";
    shouldListenRef.current = true;
    setIsListening(true);
    startSession();
  };

  const stopListening = () => {
    shouldListenRef.current = false;
    if (recognitionRef.current) {
      try { recognitionRef.current.abort(); } catch (_) {}
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  return { transcript, isListening, startListening, stopListening, supported, error };
}
