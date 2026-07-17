export type TutorStatus =
  | "idle"
  | "starting"
  | "listening"
  | "getting-ready"
  | "capturing"
  | "analyzing"
  | "speaking"
  | "error"
  | "ended";

export type TranscriptEntry = {
  id: string;
  role: "user" | "assistant";
  text: string;
};

export type FunctionCall = {
  type: "function_call";
  name: string;
  call_id: string;
  arguments: string;
};

export type RealtimeEvent = {
  type: string;
  event_id?: string;
  transcript?: string;
  delta?: string;
  item_id?: string;
  response?: {
    output?: Array<FunctionCall | Record<string, unknown>>;
  };
  error?: { message?: string };
};
