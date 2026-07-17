# BenchPilot agent guidance

## Communication and language

- Communicate with Juan in Spanish.
- Write all code, identifiers, comments, technical documentation, tests, and product UI copy in English.
- The current Realtime tutor experiment responds in neutral Latin American Spanish using the `marin` voice.

## Product intent

BenchPilot is an audiovisual tutor for hands-on technical work. The current spike validates one interaction: a user describes a build, starts a live voice session, asks the tutor to look, and receives guidance based on one camera frame.

## Safety and privacy invariants

- Never read, print, modify, or commit `.env.local` or its values.
- Never expose `OPENAI_API_KEY` to the browser. It may only be used in server-side code.
- Keep the continuous camera preview local.
- Send a camera frame only after a clear user-authored visual request causes the model to call `capture_frame`.
- Never add autonomous, timed, motion-triggered, keyboard-triggered, or button-triggered capture without explicit product approval.
- Do not add persistence for audio, images, transcripts, or session briefs unless explicitly requested.
- Do not claim that OpenAI retains zero data. Distinguish application storage from OpenAI API retention policies.

## Current architecture

- Next.js App Router with TypeScript and React.
- OpenAI Realtime over browser WebRTC.
- The server route at `app/api/realtime/route.ts` creates the Realtime call using the standard API key.
- `components/bench-pilot.tsx` owns onboarding, media, WebRTC, capture, transcript, and UI state for the spike.
- `app/globals.css` contains the current visual system.
- There is no database, authentication, account system, or cross-session memory.

## Product constraints

- Keep the MVP desktop-first and visually minimal.
- Product UI copy remains in English even while the tutor speaks Spanish.
- The onboarding is one task-brief screen, not a multi-step form.
- The live camera remains the dominant surface after onboarding.
- Do not add ESP32 firmware or physical-device integration during the audiovisual validation phase.

## Working conventions

- Preserve user changes and keep diffs narrowly scoped.
- Use typed boundaries for Realtime events and tools.
- Prefer deterministic state and operation IDs for asynchronous capture work.
- Treat transcripts as UI aids; the Realtime model consumes the audio directly.
- Update `docs/HANDOFF.md` at meaningful stopping points.

## Verification

Run before handing off implementation changes:

```bash
npm run typecheck
npm run build
```

Run `npm run lint` when the ESLint 9 configuration issue documented in `docs/HANDOFF.md` has been resolved.

