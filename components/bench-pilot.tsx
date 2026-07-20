"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { HardwareDiagram } from "@/components/hardware-diagram";
import {
  isHardwareGuidanceToolInput,
  type DiagramSpec,
  type LookupHardwareGuidanceOutput,
} from "@/lib/hardware-guidance";
import type { FunctionCall, RealtimeEvent, TranscriptEntry, TutorStatus } from "@/lib/realtime-types";

const STATUS_COPY: Record<TutorStatus, string> = {
  idle: "Ready when you are",
  starting: "Starting session…",
  listening: "Listening",
  "getting-ready": "Getting ready to look",
  capturing: "Looking now",
  analyzing: "Analyzing what you showed me…",
  speaking: "Speaking",
  error: "Connection issue",
  ended: "Session ended",
};

function wait(milliseconds: number) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

export function BenchPilot() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const dataChannelRef = useRef<RTCDataChannel | null>(null);
  const mediaRef = useRef<MediaStream | null>(null);
  const operationRef = useRef<string | null>(null);
  const assistantDraftRef = useRef("");
  const [hasEnteredSession, setHasEnteredSession] = useState(false);
  const [sessionBrief, setSessionBrief] = useState("");
  const [status, setStatus] = useState<TutorStatus>("idle");
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState(false);
  const [diagramSpec, setDiagramSpec] = useState<DiagramSpec | null>(null);

  const sendEvent = useCallback((event: object) => {
    const channel = dataChannelRef.current;
    if (!channel || channel.readyState !== "open") throw new Error("Realtime channel is not open.");
    channel.send(JSON.stringify(event));
  }, []);

  const appendTranscript = useCallback((role: TranscriptEntry["role"], text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setTranscript((current) => [...current.slice(-5), { id: crypto.randomUUID(), role, text: clean }]);
  }, []);

  const captureImage = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      throw new Error("The camera is not ready.");
    }

    const maxWidth = 1280;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not capture the camera frame.");
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  }, []);

  const handleCapture = useCallback(
    async (call: FunctionCall) => {
      if (operationRef.current) return;
      const operationId = crypto.randomUUID();
      operationRef.current = operationId;

      try {
        setStatus("getting-ready");
        await wait(900);
        if (operationRef.current !== operationId) return;

        setStatus("capturing");
        setFlash(true);
        const imageUrl = await captureImage();
        window.setTimeout(() => setFlash(false), 180);
        if (operationRef.current !== operationId) return;

        setStatus("analyzing");
        sendEvent({
          type: "conversation.item.create",
          item: {
            type: "function_call_output",
            call_id: call.call_id,
            output: JSON.stringify({ success: true, message: "Se capturó un frame autorizado por el usuario." }),
          },
        });
        sendEvent({
          type: "conversation.item.create",
          item: {
            type: "message",
            role: "user",
            content: [
              { type: "input_text", text: "Este es el frame solicitado. Analízalo según la petición visual del usuario y responde en español." },
              { type: "input_image", image_url: imageUrl },
            ],
          },
        });
        sendEvent({ type: "response.create" });
      } catch (captureError) {
        const message = captureError instanceof Error ? captureError.message : "Capture failed.";
        setError(message);
        setStatus("error");
        sendEvent({
          type: "conversation.item.create",
          item: { type: "function_call_output", call_id: call.call_id, output: JSON.stringify({ success: false, error: message }) },
        });
        sendEvent({ type: "response.create" });
      } finally {
        operationRef.current = null;
      }
    },
    [captureImage, sendEvent],
  );

  const handleHardwareGuidance = useCallback(
    async (call: FunctionCall) => {
      try {
        const input: unknown = JSON.parse(call.arguments);
        if (!isHardwareGuidanceToolInput(input)) {
          throw new Error("The hardware guidance request was incomplete.");
        }

        const response = await fetch("/api/hardware-guidance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const result = (await response.json()) as LookupHardwareGuidanceOutput | { error?: string };
        if (!response.ok) {
          throw new Error("error" in result && result.error ? result.error : "Hardware guidance lookup failed.");
        }

        const guidance = result as LookupHardwareGuidanceOutput;
        setDiagramSpec(guidance.status === "ready" ? guidance.diagramSpec : null);

        sendEvent({
          type: "conversation.item.create",
          item: {
            type: "function_call_output",
            call_id: call.call_id,
            output: JSON.stringify(guidance),
          },
        });
        sendEvent({ type: "response.create" });
      } catch (guidanceError) {
        const message = guidanceError instanceof Error ? guidanceError.message : "Hardware guidance lookup failed.";
        sendEvent({
          type: "conversation.item.create",
          item: {
            type: "function_call_output",
            call_id: call.call_id,
            output: JSON.stringify({ status: "unsupported", explanation: message, missingKnowledge: [] }),
          },
        });
        sendEvent({ type: "response.create" });
      }
    },
    [sendEvent],
  );

  const handleRealtimeEvent = useCallback(
    (event: RealtimeEvent) => {
      if (event.type === "input_audio_buffer.speech_started") setStatus("listening");
      if (event.type === "conversation.item.input_audio_transcription.completed" && event.transcript) {
        appendTranscript("user", event.transcript);
      }
      if (event.type === "response.output_audio_transcript.delta" && event.delta) {
        assistantDraftRef.current += event.delta;
        setStatus("speaking");
      }
      if (event.type === "response.output_audio_transcript.done") {
        appendTranscript("assistant", event.transcript ?? assistantDraftRef.current);
        assistantDraftRef.current = "";
      }
      if (event.type === "response.done") {
        const calls = event.response?.output?.filter(
          (item): item is FunctionCall => item.type === "function_call" && "name" in item && "call_id" in item,
        );
        const captureCall = calls?.find((item) => item.name === "capture_frame");
        const hardwareGuidanceCall = calls?.find((item) => item.name === "lookup_hardware_guidance");
        if (captureCall) void handleCapture(captureCall);
        else if (hardwareGuidanceCall) void handleHardwareGuidance(hardwareGuidanceCall);
        else if (!operationRef.current) setStatus("listening");
      }
      if (event.type === "error") {
        setError(event.error?.message ?? "The Realtime session reported an error.");
        setStatus("error");
      }
    },
    [appendTranscript, handleCapture, handleHardwareGuidance],
  );

  const endSession = useCallback(() => {
    operationRef.current = null;
    dataChannelRef.current?.close();
    peerRef.current?.close();
    mediaRef.current?.getTracks().forEach((track) => track.stop());
    dataChannelRef.current = null;
    peerRef.current = null;
    mediaRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    if (audioRef.current) audioRef.current.srcObject = null;
    setTranscript([]);
    setDiagramSpec(null);
    setStatus("ended");
  }, []);

  const startSession = useCallback(async () => {
    setStatus("starting");
    setError(null);

    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: { width: { ideal: 1920 }, height: { ideal: 1080 }, facingMode: "environment" },
      });
      mediaRef.current = media;
      if (videoRef.current) {
        videoRef.current.srcObject = new MediaStream(media.getVideoTracks());
        await videoRef.current.play();
      }

      const peer = new RTCPeerConnection();
      peerRef.current = peer;
      const remoteAudio = audioRef.current;
      peer.ontrack = (event) => {
        if (remoteAudio) remoteAudio.srcObject = event.streams[0];
      };
      const audioTrack = media.getAudioTracks()[0];
      if (!audioTrack) throw new Error("A microphone is required to use BenchPilot.");
      peer.addTrack(audioTrack, media);

      const channel = peer.createDataChannel("oai-events");
      dataChannelRef.current = channel;
      channel.addEventListener("message", (message) => {
        try {
          handleRealtimeEvent(JSON.parse(message.data) as RealtimeEvent);
        } catch {
          setError("Received an unreadable Realtime event.");
        }
      });
      channel.addEventListener("open", () => {
        setStatus("listening");
        const brief = sessionBrief.trim();
        if (brief) {
          sendEvent({
            type: "conversation.item.create",
            item: {
              type: "message",
              role: "user",
              content: [
                {
                  type: "input_text",
                  text: `Contexto inicial de la sesión proporcionado por el usuario: ${brief}\n\nConfirma brevemente que entendiste su objetivo, adapta tu explicación a su nivel y propón el primer paso. No llames capture_frame hasta que el usuario te pida explícitamente que mires algo.`,
                },
              ],
            },
          });
          sendEvent({ type: "response.create" });
        }
      });
      channel.addEventListener("close", () => {
        if (peerRef.current) setStatus("error");
      });

      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      const response = await fetch("/api/realtime", {
        method: "POST",
        headers: { "Content-Type": "application/sdp" },
        body: offer.sdp,
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "Could not create the Realtime session.");
      }
      await peer.setRemoteDescription({ type: "answer", sdp: await response.text() });
    } catch (startError) {
      const message = startError instanceof Error ? startError.message : "Could not start the session.";
      setError(message);
      setStatus("error");
      mediaRef.current?.getTracks().forEach((track) => track.stop());
      peerRef.current?.close();
      mediaRef.current = null;
      peerRef.current = null;
    }
  }, [handleRealtimeEvent, sendEvent, sessionBrief]);

  const enterSession = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (sessionBrief.trim().length < 10 || status === "starting") return;
      setHasEnteredSession(true);
      void startSession();
    },
    [sessionBrief, startSession, status],
  );

  useEffect(() => endSession, [endSession]);

  const active = !["idle", "ended", "error"].includes(status);

  return (
    <>
      <section className={`onboarding-screen ${hasEnteredSession ? "onboarding-hidden" : ""}`} aria-hidden={hasEnteredSession}>
        <div className="construction-grid" aria-hidden="true" />
        <header className="onboarding-header">
          <span className="onboarding-wordmark">BENCHPILOT</span>
          <span className="prototype-label">VOICE + VISION</span>
        </header>
        <main className="onboarding-main">
          <div className="onboarding-intro">
            <p className="eyebrow">START A BUILD</p>
            <h1>What are you building today?</h1>
            <p>Tell BenchPilot what you want to make, what you have, and how much experience you bring.</p>
          </div>
          <form className="brief-composer" onSubmit={enterSession}>
            <label htmlFor="session-brief" className="sr-only">Describe what you want to build</label>
            <textarea
              id="session-brief"
              value={sessionBrief}
              onChange={(event) => setSessionBrief(event.target.value)}
              placeholder="I want to turn on an LED with my ESP32. I have the components, but I’m a complete beginner. Help me build it step by step."
              rows={5}
              maxLength={1200}
              autoFocus
            />
            <div className="composer-footer">
              <span>{sessionBrief.length > 0 ? `${sessionBrief.length} / 1200` : "Write in English or Spanish"}</span>
              <button type="submit" disabled={sessionBrief.trim().length < 10 || status === "starting"}>
                {status === "starting" ? "Starting…" : "Start session"}<span aria-hidden="true">→</span>
              </button>
            </div>
          </form>
          <p className="onboarding-privacy">Your brief stays in this active session.</p>
        </main>
      </section>

      <main className={`app-shell ${hasEnteredSession ? "session-visible" : "session-hidden"}`} aria-hidden={!hasEnteredSession}>
      <section className="camera-stage" aria-label="Local camera preview">
        <video ref={videoRef} className="camera-video" autoPlay muted playsInline />
        <div className={`camera-placeholder ${mediaRef.current ? "hidden" : ""}`}>
          <span>BENCHPILOT</span>
          <p>Your camera stays local until you ask me to look.</p>
        </div>
        <div className={`capture-flash ${flash ? "visible" : ""}`} />
        {status === "getting-ready" && <div className="capture-cue" aria-live="polite"><span />Getting ready to look</div>}
        {diagramSpec && <HardwareDiagram spec={diagramSpec} onClose={() => setDiagramSpec(null)} />}
        <p className="privacy-note">AI looks only when you ask</p>
      </section>

      <aside className="side-panel">
        <header><span className="wordmark">BENCHPILOT</span><span className="prototype-label">VOICE + VISION</span></header>
        <section className="status-block" aria-live="polite">
          <div className={`status-dot status-${status}`} />
          <div><p className="eyebrow">STATUS</p><h1>{STATUS_COPY[status]}</h1></div>
        </section>

        {!active && (
          <div className="start-block">
            <p>Start a private voice session, then ask me to look at your work.</p>
            <button className="primary-button" onClick={startSession}>{status === "error" ? "Try again" : "Start session"}</button>
            {error && <p className="error-message">{error}</p>}
          </div>
        )}

        {active && (
          <section className="conversation">
            <p className="eyebrow">RECENT CONVERSATION</p>
            <div className="conversation-list">
              {transcript.length === 0 ? <p className="empty-copy">Try saying, “Can you check this?”</p> : transcript.map((entry) => (
                <div className="turn" key={entry.id}><span>{entry.role === "user" ? "You" : "BenchPilot"}</span><p>{entry.text}</p></div>
              ))}
            </div>
          </section>
        )}

        <footer>
          {active && <button className="end-button" onClick={endSession}>End session</button>}
          <p>Audio and images are not stored.</p>
        </footer>
        <audio ref={audioRef} autoPlay />
      </aside>
      </main>
    </>
  );
}
