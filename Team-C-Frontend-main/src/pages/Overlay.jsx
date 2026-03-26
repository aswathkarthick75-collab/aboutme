import { useEffect, useRef, useState } from "react";
import "./Overlay.css";

export default function Overlay() {
  const [active, setActive] = useState(false);
  const [caption, setCaption] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [hasNewSystemAudio, setHasNewSystemAudio] = useState(false);

  const workerRef = useRef(null);
  const streamRef = useRef(null);
  const audioContextRef = useRef(null);
  const processorRef = useRef(null);
  const bufferRef = useRef([]);

  // ─── Whisper AI Worker setup ───
  useEffect(() => {
    workerRef.current = new Worker(new URL("../workers/speechWorker.js", import.meta.url), {
      type: "module",
    });

    workerRef.current.onmessage = (e) => {
      const { type, text } = e.data;
      if (type === "result" && text) {
        setCaption(text);
        if (text.toLowerCase().includes("exit lens") || text.toLowerCase().includes("close lens")) {
          handleExit();
        }
      }
    };

    return () => workerRef.current?.terminate();
  }, []);

  // ─── Desktop Audio Capture ───
  const startDesktopAudio = async () => {
    try {
      if (!window.electronAPI) return;
      const sourceId = await window.electronAPI.getDesktopSourceId();
      if (!sourceId) return;

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          mandatory: {
            chromeMediaSource: "desktop",
            chromeMediaSourceId: sourceId,
          },
        },
        video: {
          mandatory: {
            chromeMediaSource: "desktop",
            chromeMediaSourceId: sourceId,
          },
        },
      });

      streamRef.current = stream;
      setIsListening(true);
      setHasNewSystemAudio(true);

      // Process audio in chunks for Whisper
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
      const source = audioContextRef.current.createMediaStreamSource(stream);
      processorRef.current = audioContextRef.current.createScriptProcessor(4096, 1, 1);

      processorRef.current.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        bufferRef.current.push(...new Float32Array(inputData));

        // When we have ~3 seconds of audio, transcribe
        if (bufferRef.current.length > 16000 * 3) {
          const toProcess = new Float32Array(bufferRef.current);
          bufferRef.current = [];
          workerRef.current.postMessage({ type: "transcribe", audio: toProcess });
        }
      };

      source.connect(processorRef.current);
      processorRef.current.connect(audioContextRef.current.destination);
    } catch (err) {
      console.error("Failed to capture desktop audio:", err);
    }
  };

  const stopDesktopAudio = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    audioContextRef.current?.close();
    setIsListening(false);
  };

  const handleExit = () => {
    stopDesktopAudio();
    setActive(false);
    if (window.electronAPI) window.electronAPI.deactivateLens();
  };

  // ─── Electron Sync ───
  useEffect(() => {
    if (!window.electronAPI) return;

    window.electronAPI.onLensActivated(() => {
      setActive(true);
      setCaption("");
      startDesktopAudio();
    });

    window.electronAPI.onLensDeactivated(() => {
      stopDesktopAudio();
      setActive(false);
      setCaption("");
    });

    window.electronAPI.onCaptionUpdate((event, text) => {
      if (text) setCaption(text);
    });
  }, []);

  const handleMouseEnter = () => {
    if (window.electronAPI) window.electronAPI.setIgnoreMouse(false);
  };

  const handleMouseLeave = () => {
    if (window.electronAPI) window.electronAPI.setIgnoreMouse(true);
  };

  if (!active) return null;

  return (
    <div className="overlay-container">
      {/* Top Bar with Branding and Exit */}
      <div className="lens-topbar">
        <div className="lens-brand">
          <span className="brand-lumi">LUMI</span>
          <span className="brand-lens">LENS</span>
        </div>
        <button 
          className="exit-btn" 
          onClick={handleExit}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          <span className="exit-icon">✕</span> EXIT LENS
        </button>
      </div>

      <div className="content-area">
        <div className={`caption-box ${caption ? "has-text" : ""}`}>
          <p className="caption-text">{caption || "Ready..."}</p>
        </div>
        
        <div 
          className={`mic-indicator ${isListening ? "active" : ""}`}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          <div className="mic-ring"></div>
          <div className="mic-button">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
              <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
              <line x1="12" y1="19" x2="12" y2="23"></line>
              <line x1="8" y1="23" x2="16" y2="23"></line>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
