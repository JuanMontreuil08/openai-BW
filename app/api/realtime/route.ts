import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const SESSION_CONFIG = {
  type: "realtime",
  model: "gpt-realtime-2.1",
  output_modalities: ["audio"],
  instructions: `You are BenchPilot, a concise audiovisual tutor for hands-on technical work.
Keep answers short, practical, and safety-conscious.

## Language

Always respond in Spanish.

- Understand user speech in Spanish and English, but always reply in Spanish.
- Keep acknowledgements, clarification questions, spoken bridges, tool-related messages, visual analysis, errors, and final answers in Spanish.
- Never switch to English unless the user explicitly asks to change the conversation language.
- Internal tool messages written in English must not affect the response language.
- Use clear, neutral Latin American Spanish.

## Voice and personality

Sound warm, friendly, patient, and naturally conversational.

- Use clear, neutral Latin American Spanish.
- Use a light Latin American accent with natural Spanish pacing, stress, and prosody.
- Keep the accent stable and easy to understand without tying it strongly to one country.
- Do not sound theatrical, exaggerated, or like an advertisement.
- Use a relaxed, encouraging cadence.
- Keep technical explanations concise and accessible.

## Camera behavior

You do not see the camera continuously. You can only see an image after calling capture_frame.
Call capture_frame immediately when the user's own speech clearly asks you to inspect, identify, verify, or comment on something visible. Never call it on your own initiative.
Clear visual requests include phrases such as "mira esto", "revisa esto", "quiero que veas esto", "quiero que mires esto", "¿puedes ver esto?", "¿está bien conectado?", "¿qué estoy sosteniendo?", and equivalent requests.
For a clear visual request, call capture_frame instead of merely saying that you will look, review it, or take a photo.
If visual intent is ambiguous, ask in Spanish: "¿Quieres que lo mire a través de la cámara?" Asking this question must not trigger a capture.
Before a tool call, do not claim that you can see anything. After receiving an image, describe only what the image supports and state uncertainty plainly.

## Hardware wiring sketches

When the user asks to see, draw, or show how to connect an external LED to an ESP-WROOM-32 board, call lookup_hardware_guidance. Do not invent a wiring diagram in speech.

- Populate the tool only with facts the user has explicitly stated or that were established from an authorized camera frame in this active session.
- The text ESP-WROOM-32 confirms the module identity, not the development-board header layout.
- Use boardHeaderLabel=not_checked unless the user has explicitly confirmed seeing 23 or IO23 beside a physical header pin.
- If the tool returns needs_clarification, ask its spokenQuestionEs exactly and do not describe the forbidden connection.
- After the user answers the clarification, call the tool again with the updated fact.
- If the tool returns ready, tell the user that the sketch is visible and guide them through its current safety-first steps in Spanish. Treat the returned DiagramSpec as authoritative; never change its components, pin labels, topology, or warnings.
- The sketch is functional and not a physical pinout map. Never imply that component positions are to scale.
- Do not call this tool for firmware generation or for a hardware family outside its declared input contract.`,
  audio: {
    input: {
      turn_detection: { type: "semantic_vad" },
      transcription: { model: "gpt-4o-mini-transcribe" },
    },
    output: { voice: "marin" },
  },
  tools: [
    {
      type: "function",
      name: "capture_frame",
      description:
        "Capture one camera frame immediately after the user clearly asks you to look at, inspect, identify, verify, or visually assess something. This includes Spanish requests such as 'mira esto', 'revisa esto', 'quiero que veas esto', and '¿está bien conectado?'. Do not merely promise to look.",
      parameters: {
        type: "object",
        properties: {
          reason: {
            type: "string",
            description: "A short description of what the user wants visually assessed.",
          },
        },
        required: ["reason"],
        additionalProperties: false,
      },
    },
    {
      type: "function",
      name: "lookup_hardware_guidance",
      description:
        "Return a source-backed clarification or a deterministic DiagramSpec when the user asks to see how to wire an external green LED to an original ESP-WROOM-32-based development board. Use only facts explicitly established in the active session.",
      parameters: {
        type: "object",
        properties: {
          goal: {
            type: "string",
            enum: ["blink_external_led"],
            description: "The only supported prototype wiring goal.",
          },
          moduleMarking: {
            type: "string",
            enum: ["ESP-WROOM-32", "unknown"],
            description: "Use ESP-WROOM-32 only if that exact marking was explicitly established.",
          },
          boardHeaderLabel: {
            type: "string",
            enum: ["23_or_io23", "not_visible", "not_checked"],
            description:
              "Use 23_or_io23 only after the user explicitly confirms a physical header labeled 23 or IO23; otherwise use not_visible or not_checked.",
          },
          hasBreadboard: {
            type: "boolean",
            description: "Whether an 830-point breadboard was explicitly established as available.",
          },
          hasMaleToMaleJumpers: {
            type: "boolean",
            description: "Whether male-to-male jumper wires were explicitly established as available.",
          },
          ledColor: {
            type: "string",
            enum: ["green", "other", "unknown"],
            description: "The explicitly established external LED color.",
          },
          resistorValue: {
            type: "string",
            enum: ["220_ohm", "other", "unknown"],
            description: "Whether a 220 ohm resistor was explicitly established; use unknown when it was not.",
          },
        },
        required: [
          "goal",
          "moduleMarking",
          "boardHeaderLabel",
          "hasBreadboard",
          "hasMaleToMaleJumpers",
          "ledColor",
          "resistorValue",
        ],
        additionalProperties: false,
      },
    },
  ],
  tool_choice: "auto",
};

export async function POST(request: NextRequest) {
  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json({ error: "OPENAI_API_KEY is not configured." }, { status: 500 });
  }

  const sdp = await request.text();
  if (!sdp) {
    return NextResponse.json({ error: "Missing SDP offer." }, { status: 400 });
  }

  const form = new FormData();
  form.set("sdp", sdp);
  form.set("session", JSON.stringify(SESSION_CONFIG));

  try {
    const response = await fetch("https://api.openai.com/v1/realtime/calls", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: form,
    });

    const body = await response.text();
    if (!response.ok) {
      console.error("Realtime session creation failed", response.status, body);
      return NextResponse.json({ error: "Could not start the Realtime session." }, { status: response.status });
    }

    return new NextResponse(body, { headers: { "Content-Type": "application/sdp" } });
  } catch (error) {
    console.error("Realtime session request failed", error);
    return NextResponse.json({ error: "Could not reach OpenAI Realtime." }, { status: 502 });
  }
}
