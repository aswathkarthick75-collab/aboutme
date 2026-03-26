# LUMI Frontend
Interactive user interface for the LUMI assistant ecosystem.
---
## 1. Project Overview
LUMI Frontend is the client application where users interact with the assistant
through text and voice. It captures commands, sends them to backend APIs, and
renders structured responses in a chat-centric UI.
This frontend is designed to be:
- Clear for end users
- Predictable for developers
- Easy to integrate with backend changes
In the full system, frontend is the experience layer while backend is the
execution layer. Frontend does not perform automation itself; it orchestrates
interaction and state visibility.
---
## 2. UI Features (Detailed)
### Chat interface
- Main conversational workspace for command execution
- Displays user and assistant messages in sequence
- Preserves context through message history
### Voice input
- Voice interaction via dedicated input component
- Speech processing pipeline through hooks and workers
- Smooth fallback to text entry when voice is unavailable
### Command suggestions
- Helpful prompts for discoverability
- Improves onboarding for first-time users
### Response display
- Shows success and failure feedback
- Supports follow-up/confirmation interactions
- Renders backend-generated message payloads clearly
### Clean UI behavior
- Fast interaction loop
- Minimal visual clutter
- Focus on practical command outcomes
---
## 3. Frontend Architecture
LUMI Frontend follows a component-based React architecture.
### Architectural layers
- Presentation layer
  - React components for chat, voice, and layout
- Interaction layer
  - Hooks for reusable behavior (for example speech handling)
- Data access layer
  - API service module handling backend HTTP requests
- Background processing
  - Worker scripts for non-blocking speech-related tasks
This structure keeps rendering, business interaction, and transport concerns
separate, making the codebase easier to scale and maintain.
---
## 4. Folder Structure
```text
frontend/
├── public/
│   ├── assets/
│   └── ort-wasm/
├── src/
│   ├── components/
│   │   ├── ChatUI.jsx
│   │   └── VoiceInput.jsx
│   ├── hooks/
│   │   └── useSpeechToText.js
│   ├── pages/
│   │   └── About.jsx
│   ├── services/
│   │   └── api.js
│   ├── workers/
│   │   └── speechWorker.js
│   ├── App.jsx
│   ├── main.jsx
│   ├── App.css
│   └── index.css
├── index.html
├── package.json
├── vite.config.js
└── eslint.config.js
```
---
## 5. Data Flow
### Command lifecycle
```text
User input (text/voice)
  -> UI event
    -> API service request
      -> Backend /command
        -> Structured response
          -> Frontend state update
            -> Chat render
```
### Confirmation lifecycle
```text
User sends risky command
  -> Backend returns requires confirmation
    -> Frontend displays prompt
      -> User answers yes/no
        -> Backend executes or cancels
          -> UI renders final status
```
The frontend keeps this flow explicit so users understand what is happening at
all times.
---
## 6. Tech Stack (Detailed)
### React
- Component composition for UI structure
- State-driven rendering for predictable behavior
- Reusable primitives for interaction consistency
### Vite
- Fast local development server
- Efficient HMR during UI iteration
- Lightweight build pipeline
### JavaScript
- Handles async API communication
- Implements event-driven interaction logic
- Integrates browser capabilities for voice
### CSS
- Global and component-level styling
- Layout and typography control
- Visual clarity for chat experience
---
## 7. Setup Instructions (Step-by-Step)
### Prerequisites
- Node.js 18+
- npm
### 1) Install dependencies
```bash
cd frontend
npm install
```
### 2) Start development server
```bash
npm run dev
```
### 3) Open app
```text
http://localhost:5173
```
---
## 8. Backend Integration
Frontend API service is configured to talk to:
```text
http://localhost:8000
```
Typical local startup order:
1. Start backend server
2. Start frontend dev server
3. Run commands through UI
If backend URL changes, update base URL in the API service module.
---
## 9. UI Behavior Examples
### Example 1: simple command
User:
```text
open google
```
Frontend behavior:
- Sends request to backend
- Receives success payload
- Renders assistant confirmation in chat
### Example 2: confirmation interaction
User:
```text
overwrite file test.py
```
Frontend behavior:
- Receives confirmation-required response
- Displays warning prompt
- User replies yes or no
- Renders execution or cancellation result
### Example 3: longer operation
User:
```text
create python script
```
Frontend behavior:
- Keeps chat responsive
- Waits for backend completion
- Shows returned status and message
---
## 10. Error Handling
The UI should handle transport and execution failures gracefully.
### Backend unavailable
- API calls fail with network errors
- Frontend reports connectivity issue clearly
### Failed command execution
- Backend returns success false with message
- UI displays message without crashing session state
### Invalid/partial responses
- Defensive rendering avoids hard failures
- Fallback messages preserve user experience
---
## 11. Performance Notes
Not all commands return at the same speed.
- Fast responses
  - Lightweight local commands
- Slower responses
  - OpenClaw generation tasks
  - External n8n workflow calls
UI should indicate state clearly when backend work takes longer than usual.
---
## 12. Customization Guide
### Modify styles
- Update App.css and index.css for visual customization
- Keep chat readability and spacing as priority
### Add a new component
1. Create component in src/components
2. Wire it into App.jsx or page layer
3. Connect props/state for behavior
### Add new API action
1. Add method in src/services/api.js
2. Consume method in relevant UI component
3. Render new response fields safely
### Extend voice behavior
- Update speech hook and worker modules
- Keep fallback path to text input
---
## 13. Limitations
- Frontend depends on backend for actual execution
- No full offline command execution mode
- Voice features depend on browser/device support
- Long backend tasks can delay final UI updates
---
## 14. Future Improvements
- Richer visual transitions and animations
- Improved mobile responsiveness
- Better voice status feedback and control
- Progressive response streaming for long operations
- More advanced session history tooling
---
## 15. Operational Notes
- Do not commit node_modules
- Keep build output out of Git
- Maintain environment-specific API configuration
Recommended local run sequence:
```bash
# Terminal 1
cd backend
python3 run_backend.py
# Terminal 2
cd frontend
npm run dev
```
Backend health check:
```text
http://localhost:8000/health
```
LUMI Frontend is built to be practical for daily assistant workflows while
remaining maintainable for production-focused teams.
