# BenchPilot: Audiovisual MVP Engineering Plan

Status: approved for planning; implementation has not started  
Date: 2026-07-16  
Product reference: `docs/benchpilot-office-hours-design.md`

## 1. Goal

Validate the core experience of an audiovisual tutor that:

1. holds a natural voice conversation;
2. understands when the user wants it to look at something;
3. captures the camera only after a voice request;
4. analyzes one image in the active conversation;
5. responds by voice with low latency;
6. accepts voice interruptions and cancellations;
7. remembers the full interaction while the session remains open.

The MVP proves that the experience feels intelligent, controllable, and close to real time. It does not prove the full physical product.

## 2. Locked Decisions

- Use OpenAI Realtime over WebRTC.
- Start with `gpt-realtime-2.1` and `reasoning.effort: low`.
- Voice intent is the only capture trigger. There is no capture button, keyboard shortcut, automatic timer, or motion trigger.
- Detect intent through semantic tool calling, not a fixed phrase list.
- Ask for verbal confirmation when visual intent is ambiguous.
- Keep a continuous local camera preview, but do not stream video to the model.
- One authorized request produces one logical capture.
- Show a short visual and audio preparation cue before capture.
- Let the user interrupt the tutor or cancel by voice.
- Use one model for conversation and vision in the MVP.
- Keep GPT-5.6 Terra as a possible future supervisor only if evaluations prove it is needed. Sol and Luna are outside the MVP.
- Keep memory only during the active browser session.
- Do not persist images or audio.
- Keep API evaluations small; run most tests locally with fakes.
- All product speech, prompts, labels, errors, and UI copy are in English.

## 3. Not in Scope

- Physical-device integration, firmware, serial communication, build or flashing workflows.
- Automatic movement detection or tutor-initiated capture.
- Continuous video streaming to OpenAI.
- Capture buttons, keyboard capture shortcuts, or text input.
- Authentication, accounts, or cross-session memory.
- Databases or stored audio and images.
- Generated instructional videos.
- Multiple agents, GPT-5.6 supervision, or model handoffs.
- Native mobile apps, telephony, production billing, or user analytics.

## 4. What Already Exists

The workspace contains product and engineering documents but no application or tests. Implementation will start from scratch and use [`openai/openai-realtime-agents`](https://github.com/openai/openai-realtime-agents) as a pattern library, not as code to copy blindly.

Patterns to reuse:

- Next.js and TypeScript;
- `RealtimeSession` and `OpenAIRealtimeWebRTC` from the Agents SDK;
- server-created ephemeral credentials;
- transport and history events;
- spoken-output interruption;
- separation of model history, visible transcript, and event logs;
- typed tools with observable results.

Necessary differences:

- use the current Realtime GA interface and model;
- add visual input and a controlled capture protocol;
- replace important `any` boundaries with typed events;
- add deterministic state, telemetry, fallbacks, and tests;
- do not add the supervisor pattern until measurements justify it.

## 5. Architecture

```mermaid
flowchart LR
    U["User"] -->|"audio"| W["Web client"]
    W <-->|"WebRTC"| R["GPT-Realtime 2.1"]
    R -->|"capture_frame tool"| C["Capture coordinator"]
    C --> P["Local camera preview"]
    P --> S["Local frame selection"]
    S -->|"one image"| R
    R -->|"audio"| W
    W --> T["In-memory timeline"]
    W --> M["Content-free telemetry"]
```

Keep the MVP as one deployable web application, not a set of microservices.

Core modules:

1. **Web application:** camera, session screen, status, and transcript.
2. **Session route:** creates ephemeral credentials; the standard API key never reaches the browser.
3. **Realtime adapter:** connection, audio, tool calls, interruption, and reconnection.
4. **Tutor coordinator:** deterministic state and stale-result protection.
5. **Capture coordinator:** preparation, cancellation, short burst, and frame selection.
6. **Session timeline:** conversation, observations, actions, and rolling summary.
7. **Telemetry:** latency, transitions, usage, and errors without audio or images.

## 6. Visual Intent Tool

Conceptual tool:

```ts
capture_frame({
  reason: string,
  delay_ms?: number
})
```

Agent policy:

- Call the tool when the user explicitly or implicitly asks the tutor to inspect, verify, identify, or comment on something visible.
- Use conversation context, not only the final phrase.
- Ask, “Would you like me to look through the camera?” when intent is ambiguous.
- Never call the tool for general questions or on the tutor's initiative.
- Understand natural requests such as “Is this right?”, “What am I holding?”, and “Check how this looks” when context makes the visual need clear.

The local handler validates the state before using the camera. The model proposes the action; the application controls the device.

## 7. Capture Protocol

```mermaid
sequenceDiagram
    participant U as User
    participant R as Realtime
    participant A as Application
    participant C as Camera

    U->>R: Visual request by voice
    R->>A: capture_frame(reason, delay_ms)
    A->>U: “Let me take a look” + short cue
    alt user cancels
        U->>R: “Cancel”
        R->>A: cancel_capture
        A-->>U: Capture cancelled
    else continue
        A->>C: Short local burst
        C-->>A: Temporary frames
        A->>A: Select the sharpest frame
        A->>R: One image + minimal context
        R-->>U: Spoken response
        A->>A: Delete image bytes
    end
```

Rules:

- Default preparation is about one second.
- Requests such as “look in three seconds” adjust the delay within safe bounds.
- “Now” may advance a prepared capture; “not yet” may pause it.
- Show a short countdown or halo, then a brief flash and non-verbal tone.
- Send only one selected image.
- Do not retry automatically after motion, darkness, or poor framing. Ask the user to request another look.

## 8. Tutor State

```text
STARTING → LISTENING → GET_READY → CAPTURING → ANALYZING → SPEAKING
                  ↘ CANCELLED → LISTENING
ANY ACTIVE STATE → RECONNECTING → LISTENING | CONNECTION_ERROR
LISTENING → ENDING → ENDED
```

Each asynchronous operation carries an `operation_id`. Results from a cancelled or replaced operation are ignored.

Rules:

- A tool call is accepted only from a valid state.
- A duplicate request cannot produce a second capture.
- Speaking stops as soon as the user interrupts.
- Cancellation prevents a late analysis from being spoken or remembered.
- A network interruption preserves the local timeline and enters reconnection.
- Only explicit session completion or closing the page clears memory.

## 9. Active-Session Memory

The application owns an in-memory timeline instead of relying only on the model context:

```ts
type SessionEvent =
  | UserUtterance
  | TutorUtterance
  | CaptureRequested
  | CaptureCancelled
  | VisualObservation
  | TutorAction
  | ConnectionEvent
  | ErrorEvent;
```

A visual observation stores meaning, not image bytes:

```json
{
  "capture_id": "cap_007",
  "user_intent": "verify a connection",
  "observations": ["red wire appears connected to ground"],
  "assessment": "the connection may be incorrect",
  "suggested_action": "verify the intended power pin",
  "confidence": 0.91
}
```

- Keep the image until analysis finishes.
- Then remove local bytes and the visual conversation item after a sufficient textual observation exists.
- Keep conversation and observations until the user ends the session.
- Summarize older turns when context grows, preserving goals, progress, errors, observations, and next steps.
- On reconnect, hydrate Realtime with the summary and recent turns.
- Refreshing or closing the page ends the session in the MVP.

## 10. Fallbacks

| Condition | User experience |
|---|---|
| Microphone permission denied | Explain that voice is required and offer a retry. |
| Camera permission denied | Keep voice available but explain that the tutor cannot look. |
| Camera unavailable | Explain the problem and allow retry without ending the session. |
| Motion or darkness | Ask the user to adjust and request another look. |
| Object outside the frame | Say so without inventing an observation. |
| Ambiguous intent | Ask for verbal confirmation without capturing. |
| Duplicate tool call | Ignore it through state and `operation_id`. |
| Analysis takes over two seconds | Keep `Analyzing` visible. |
| Analysis takes over five seconds | Give a brief spoken delay notice when possible. |
| Analysis fails | Do not answer about the image; request another capture. |
| Network loss | Preserve the timeline and reconnect with limited backoff. |
| Reconnection fails | Show a clear retry or end-session choice. |
| Context approaches its limit | Summarize older turns and rehydrate the session. |

## 11. Telemetry

Record structured events for:

- intent-detection latency;
- capture preparation and frame selection;
- image-to-first-audio latency;
- interruption latency;
- requested, completed, cancelled, and failed captures;
- reconnects;
- token usage and estimated cost.

Never record audio, images, data URLs, secrets, or full transcripts in telemetry.

## 12. Performance Targets

| Segment | MVP target |
|---|---:|
| End of speech to detected intent | ≤500 ms |
| End of speech to spoken acknowledgement | ≤700 ms |
| Normal preparation | ~1 s |
| Capture and frame selection | ≤350 ms |
| Image sent to first spoken audio | ≤2 s |
| Spoken-output interruption | ≤250 ms |

These are measurement targets, not promises before device and network testing.

## 13. Cost-Efficient Testing

Run without API usage:

- state transitions and invalid transitions;
- duplicate tool calls and stale `operation_id` results;
- cancellation in every state;
- timers and “now” behavior;
- local frame selection with fixtures;
- permissions and fallbacks;
- simulated reconnect and rehydration;
- memory deletion at session end;
- telemetry schemas and sensitive-content rejection.

Use a fake Realtime adapter for routine development.

Run small manual API evaluations only when the prompt, model, or Realtime flow changes:

| Evaluation | Cases per iteration |
|---|---:|
| Text intent | 12–20 |
| Realtime audio | 5–8 |
| Vision with small reusable images | 3–5 |

Controls:

- one- or two-sentence evaluation responses;
- compressed reusable image fixtures;
- short sessions;
- token and cost measurement;
- a configurable hard spending limit;
- no full API evaluation on every commit;
- no Sol, Terra, or Luna evaluations in the MVP.

Initial acceptance:

- at least 95% of clear visual requests call the tool;
- zero autonomous captures in the negative set;
- at most one logical capture per request;
- every valid cancellation suppresses the result;
- no test finds stored audio or images.

## 14. Minimal Desktop Experience

There is one desktop session screen.

```text
┌──────────────────────────────────────────────┬──────────────────────┐
│                                              │  BENCHPILOT          │
│                                              │                      │
│                                              │  ● Listening         │
│             LOCAL CAMERA                     │                      │
│             ~75% of viewport                 │  Recent conversation │
│                                              │                      │
│                                              │                      │
│  AI looks only when you ask                  │  End session         │
└──────────────────────────────────────────────┴──────────────────────┘
```

Hierarchy:

1. Camera and framing.
2. Current tutor status.
3. Recent conversation.
4. Secondary `End session` action.

Keep only four prominent user-facing states:

| State | Right panel | Camera surface |
|---|---|---|
| Listening | `Listening` and `Ask me to look whenever you need visual help.` | Clean local preview. |
| Get ready | `Getting ready to look` | Short countdown or halo plus `Cancel`. |
| Analyzing | `Analyzing what you showed me…` | Clean preview after the flash. |
| Connection issue | `Connection issue. Your session is still here.` | Preserve the local preview when possible. |

Other technical states may exist internally but must not add interface complexity. Use a brief flash at capture time. Show contextual camera errors only when the user must act.

Design direction:

- desktop only;
- minimal APP UI, not a marketing page;
- camera is the single visual anchor;
- fixed right panel with status first and transcript second;
- calm neutral surfaces, high contrast, little chrome;
- no dashboard cards, decorative gradients, ornamental icons, or excessive rounding;
- no capture button and no text field;
- body copy at least 16 px and interactive targets at least 44 px;
- all visible and spoken language is English.

## 15. Future Implementation Order

This plan does not authorize implementation yet. Once authorized:

1. Create the Next.js/TypeScript shell and test setup.
2. Define typed contracts, state reducer, and fake Realtime adapter.
3. Add ephemeral credentials and a GA WebRTC connection.
4. Add voice conversation, transcript, and interruptions.
5. Add local preview and the capture coordinator.
6. Expose `capture_frame` and send one image.
7. Add the timeline, observations, and reconnect hydration.
8. Add fallbacks, telemetry, and evaluation spending limits.
9. Run local tests, then the minimum real evaluation set.

## 16. MVP Exit Criteria

The spike succeeds when:

1. the user can converse naturally with the tutor;
2. natural visual requests activate one voice-authorized capture;
3. no capture occurs without attributable user intent;
4. the user can tell when capture and analysis happen;
5. the tutor responds by voice within the target latency;
6. interruption and cancellation work;
7. conversation and observations remain available throughout the active session;
8. a brief reconnect preserves continuity;
9. ending the session deletes memory;
10. telemetry and tests prove behavior without stored audio or images;
11. evaluation spending stays below the configured limit.

## 17. Sources

- [OpenAI Realtime Agents reference repository](https://github.com/openai/openai-realtime-agents)
- [Realtime and audio](https://developers.openai.com/api/docs/guides/realtime)
- [Voice agents](https://developers.openai.com/api/docs/guides/voice-agents)
- [Realtime conversations](https://developers.openai.com/api/docs/guides/realtime-conversations)
- [Realtime WebRTC](https://developers.openai.com/api/docs/guides/realtime-webrtc)
- [Realtime prompting](https://developers.openai.com/api/docs/guides/realtime-models-prompting)
- [GPT-5.6 model guidance](https://developers.openai.com/api/docs/guides/latest-model)

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope and strategy | 0 | NOT RUN | — |
| Codex Review | `/codex review` | Independent second opinion | 0 | NOT RUN | — |
| Eng Review | `/plan-eng-review` | Architecture and tests (required) | 1 | CLEAN (PLAN) | 10 decisions incorporated; 0 unresolved; 0 critical gaps |
| Design Review | `/plan-design-review` | UI/UX gaps | 1 | IN PROGRESS | Mockups explicitly skipped; review simplified for MVP |
| DX Review | `/plan-devex-review` | Developer experience gaps | 0 | NOT RUN | — |

**VERDICT:** Engineering review cleared. Design review is in progress. Implementation has not started.
