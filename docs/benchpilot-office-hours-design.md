# BenchPilot: Audiovisual Tutor for Physical Skills

Status: product direction approved; implementation has not started  
Primary engineering plan: [`benchpilot-audiovisual-mvp-engineering-plan.md`](./benchpilot-audiovisual-mvp-engineering-plan.md)

## 1. Vision

BenchPilot is a tutor that can listen, look when asked, remember the active session, and guide a person through a physical task by voice.

The first product question is not whether every future device integration works. It is whether the tutor feels present, understands when visual help is needed, looks only with the user's permission, and responds quickly enough to sustain a natural interaction.

## 2. Problem

Most technical learning tools separate explanation from action:

- manuals explain but cannot observe;
- videos demonstrate but cannot react;
- chatbots answer but often lack live physical context;
- human experts are not always available.

A useful tutor for physical work must close the loop:

```text
User acts → asks the tutor to look → tutor observes → tutor explains → user adjusts
```

The hard product problem is trust. The user must always know:

- whether the tutor is listening;
- whether the camera is only previewing locally;
- when an image is captured;
- what the tutor is analyzing;
- whether the session still remembers prior steps;
- how to interrupt, cancel, recover, or end the session.

## 3. Core Experience

The user opens one desktop session and grants microphone and camera permission. The camera dominates the screen so the user can frame the work area. A minimal right panel shows the tutor's status and recent conversation.

The user speaks naturally. When visual help is needed, the user may say:

- “Can you look at this?”
- “Is this right?”
- “What am I holding?”
- “Check how this looks.”
- “Tell me whether I connected it correctly.”

The tutor understands intent from context and calls a controlled capture tool. It acknowledges the request, shows a short preparation cue, captures one selected frame, analyzes it, and responds by voice.

There is no capture button. The tutor never captures by itself.

## 4. Primary Product Moment

The defining moment is:

```text
User: “Can you check this?”
Tutor: “Let me take a look.”
[short visual cue and flash]
Tutor: “I can see the part you mean. The connection on the left looks loose.”
```

This moment succeeds only when:

- the request can be phrased naturally;
- the camera action is visible and predictable;
- latency stays low enough to feel conversational;
- the tutor does not pretend to see more than the image supports;
- the tutor remembers why the user asked and what happened earlier.

## 5. OpenAI Architecture

### 5.1 Live conversation

Use `gpt-realtime-2.1` for:

- live speech input and output;
- turn detection;
- semantic recognition of visual intent;
- tool calling;
- interruptions;
- visual analysis of a requested frame;
- active-session conversational context.

Use WebRTC in the browser and create ephemeral credentials on the server.

### 5.2 Visual-intent tool

Conceptual tool:

```ts
capture_frame({
  reason: string,
  delay_ms?: number
})
```

The model may request the tool, but the application decides whether state and permissions allow execution. The model does not receive a continuous video stream.

### 5.3 Deeper reasoning

Do not add a second model to the first MVP.

If measured evaluations later show that Realtime cannot reliably handle difficult visual reasoning, test `gpt-5.6-terra` as a supervisor for selected cases. Use Sol only where maximum capability clearly justifies latency and cost. Use Luna only for proven high-volume, simpler work.

### 5.4 Knowledge and local tools

Future product versions may use technical documentation, device tools, or local workflows. These are deferred until the audiovisual interaction is validated.

## 6. Visual Capture Protocol

### Trigger

- Capture is initiated only by voice intent attributable to the user.
- Use semantic understanding, not exact phrase matching.
- If the request is ambiguous, ask: “Would you like me to look through the camera?”
- A confirmation question never captures by itself.

### Preparation

- Acknowledge with a short phrase such as “Let me take a look.”
- Use about one second of preparation by default.
- Respect natural timing requests such as “look in three seconds.”
- Let “now,” “not yet,” and “cancel” modify or stop the pending capture.

### Capture

- Keep the camera preview local and continuous.
- Use a short local burst to select a sharp frame.
- Treat the burst as one logical capture and send only one image.
- Show a brief flash and non-verbal tone at the selected frame.
- Do not store image bytes after analysis.

### Failure behavior

- Do not retry automatically.
- If the frame is dark, blurred, or poorly framed, explain the problem and ask for another voice request.
- Never turn an uncertain visual result into a confident claim.

## 7. Tutor State

The tutor must be in one valid state at a time:

```text
STARTING → LISTENING → GET_READY → CAPTURING → ANALYZING → SPEAKING
                  ↘ CANCELLED → LISTENING
ACTIVE → RECONNECTING → LISTENING | CONNECTION_ERROR
LISTENING → ENDING → ENDED
```

This prevents duplicate captures, late responses from cancelled work, and overlapping audio.

Each asynchronous operation has an ID. If an operation is cancelled or replaced, later results from that operation are ignored.

## 8. Interruption and Control

- The microphone remains active while the tutor speaks.
- User speech interrupts the tutor immediately.
- The tutor's own speaker output cannot trigger capture.
- “Cancel” stops preparation or suppresses a pending analysis result.
- An interrupted answer does not resume automatically.
- Ending the session clears its memory.

## 9. Active-Session Memory

The tutor remembers the entire interaction while the page remains open:

- user and tutor utterances;
- requested and cancelled captures;
- what each analyzed image showed;
- advice already given;
- corrections and user progress;
- errors and reconnections.

The application owns an in-memory event timeline. Images are replaced by structured textual observations after analysis. When context grows, older segments are summarized without losing the task goal, visual findings, decisions, progress, or next steps.

A brief network interruption does not end the session. Refreshing, closing the page, or selecting `End session` does.

## 10. Minimal Desktop Interface

There is one screen, not a collection of separate screens.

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

Design principles:

- desktop only for the MVP;
- camera is the dominant visual surface;
- fixed right panel with status first and recent conversation second;
- minimal neutral design with high contrast and little chrome;
- no dashboard cards, decorative gradients, ornamental icons, or excessive rounding;
- no capture button and no text field;
- all UI and spoken language is English.

Only four states need prominent labels:

- `Listening`
- `Getting ready to look`
- `Analyzing what you showed me…`
- `Connection issue. Your session is still here.`

Other technical states remain internal unless the user must take action.

## 11. Structured Telemetry

Telemetry records behavior and latency, not sensitive content.

Track:

- intent-detection latency;
- preparation and capture time;
- image-to-first-audio latency;
- interruption latency;
- capture outcomes;
- reconnects;
- tokens and estimated cost.

Do not record audio, images, data URLs, full transcripts, API keys, or ephemeral secrets.

## 12. Fallbacks

| Failure | Product response |
|---|---|
| Microphone denied | Explain that voice is required and offer retry. |
| Camera denied | Continue voice but explain that visual help is unavailable. |
| Camera unavailable | Offer retry without ending the session. |
| Ambiguous request | Ask whether the user wants the tutor to look. |
| Poor image | Explain the issue and request another voice-triggered capture. |
| Analysis failure | Do not invent an answer. Ask to try again. |
| Network loss | Preserve local memory and reconnect. |
| Reconnection failure | Offer retry or end session. |
| Long context | Summarize older turns and preserve relevant memory. |

## 13. MVP Scope

### Included

- One desktop browser session.
- Live voice conversation.
- Continuous local camera preview.
- Voice-only visual intent.
- One controlled frame per request.
- Visual analysis and spoken response.
- Interruptions, cancellation, reconnect, and active-session memory.
- Minimal right panel and structured telemetry.
- Cost-limited evaluations.

### Deferred

- Physical-device integration and automation.
- Continuous model vision.
- Mobile-native experience.
- Accounts and memory between sessions.
- Saved sessions, audio, or images.
- Multiple tutors or supervisor models.
- Generated video guidance.
- Production deployment and billing.

## 14. Success Criteria

The audiovisual MVP succeeds when:

1. the user can speak naturally with the tutor;
2. varied natural requests correctly trigger visual capture;
3. no capture occurs without user voice intent;
4. preparation and capture are obvious without cluttering the camera;
5. the tutor analyzes one frame and begins speaking within the latency target;
6. interruptions and cancellation behave predictably;
7. the tutor remembers conversation and visual findings throughout the session;
8. a brief reconnect preserves continuity;
9. ending the session clears memory;
10. tests and telemetry verify behavior without storing audio or images;
11. evaluation spending remains within a configured limit.

## 15. Recommended Sequence

1. Finalize the minimal session design.
2. Build the Realtime voice spike with a fake capture tool.
3. Add the local camera preview.
4. Add semantic voice-triggered capture.
5. Add visual analysis and spoken response.
6. Add interruption, cancellation, memory, reconnect, and fallbacks.
7. Validate latency, intent accuracy, privacy, and cost.
8. Consider physical integrations only after the experience passes evaluation.

## 16. Future Opportunity

The entry point is technical learning. The broader opportunity is a laboratory companion for physical skills where knowledge currently lives in manuals, videos, and scarce experts.

A future task profile may combine:

- observable state;
- safe instructions;
- available tools;
- evidence of success;
- known mistakes;
- skill progression.

The core product advantage remains the same: a tutor that can converse, look with permission, remember, and adapt while the user works.

## 17. Sources

- [GPT-Realtime-2.1](https://developers.openai.com/api/docs/models/gpt-realtime-2.1)
- [Realtime and audio](https://developers.openai.com/api/docs/guides/realtime)
- [Voice agents](https://developers.openai.com/api/docs/guides/voice-agents)
- [OpenAI Realtime Agents reference repository](https://github.com/openai/openai-realtime-agents)
- [GPT-5.6 model guidance](https://developers.openai.com/api/docs/guides/latest-model)

## 18. Next Step

Complete `plan-design-review` on the audiovisual session plan. Do not implement yet and do not add physical-device integration.
