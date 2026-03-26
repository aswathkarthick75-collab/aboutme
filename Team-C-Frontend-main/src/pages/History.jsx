import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../App.css";

export default function History() {
  const navigate = useNavigate();
  const [history, setHistory] = useState([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("chatHistory");
      const parsed = raw ? JSON.parse(raw) : [];
      setHistory(Array.isArray(parsed) ? parsed : []);
    } catch (error) {
      setHistory([]);
    }
  }, []);

  return (
    <div className="app" aria-label="Chat history">
      <div className="glitter-layer" aria-hidden="true" />
      <button className="about-back" type="button" onClick={() => navigate("/")}
      >
        Return
      </button>
      <div className="history-page">
        <div className="history-title">Chat History</div>
        <div className="history-section">
          {history.length === 0 && (
            <div className="history-empty">No chats yet.</div>
          )}
          {history.map((msg, index) => (
            <div key={`history-${index}`} className="history-item">
              <span className="history-tag">{msg.sender}</span>
              <span className="history-text">{msg.text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
