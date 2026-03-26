/**
 * LUMI API Service
 * Handles communication with the FastAPI backend
 */

const API_BASE_URL = "http://localhost:8000";

/**
 * Check backend health
 */
export async function checkHealth() {
  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    });
    return await response.json();
  } catch (error) {
    console.error("Health check failed:", error);
    throw error;
  }
}

/**
 * Get assistant status
 */
export async function getStatus() {
  try {
    const response = await fetch(`${API_BASE_URL}/status`, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    });
    return await response.json();
  } catch (error) {
    console.error("Status check failed:", error);
    throw error;
  }
}

/**
 * Send a command to the backend
 * @param {string} command - The command to execute
 */
export async function sendCommand(command) {
  try {
    const response = await fetch(`${API_BASE_URL}/command`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ command }),
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error("Command failed:", error);
    throw error;
  }
}

/**
 * Send a chat message to the backend
 * @param {string} message - The chat message
 */
export async function sendChatMessage(message) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error("Chat message failed:", error);
    throw error;
  }
}

/**
 * Send audio blob to backend for voice processing
 * @param {Blob} audioBlob - The recorded audio blob
 * @returns {Promise<{success: boolean, command: string|null, response: string|null}>}
 */
export async function sendVoiceAudio(audioBlob) {
  try {
    const formData = new FormData();
    formData.append("audio", audioBlob, "recording.wav");
    
    const response = await fetch(`${API_BASE_URL}/api/voice/process`, {
      method: "POST",
      body: formData,
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error("Voice processing failed:", error);
    throw error;
  }
}

export default {
  checkHealth,
  getStatus,
  sendCommand,
  sendChatMessage,
  sendVoiceAudio,
};
