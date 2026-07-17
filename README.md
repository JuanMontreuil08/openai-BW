# BenchPilot audiovisual spike

A minimal desktop web experience for validating a voice tutor that looks through the camera only when the user asks.

## Run locally

1. Add `OPENAI_API_KEY` to `.env.local`.
2. Install dependencies with `npm install`.
3. Start the app with `npm run dev`.
4. Open `http://localhost:3000` in Chrome and allow camera and microphone access.

The standard API key is used only by the server route. Camera video remains local; one JPEG frame is sent to the active Realtime conversation only after the model calls `capture_frame` in response to user voice intent.

## Spike scope

- Realtime voice over WebRTC
- Local camera preview
- Semantic, voice-authorized `capture_frame` tool
- One image per accepted tool call
- Spoken visual response
- Minimal transcript and session controls

No authentication, persistence, device integration, advanced reconnection, or production telemetry is included.
