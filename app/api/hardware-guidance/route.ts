import { NextResponse } from "next/server";
import recipeJson from "@/knowledge/recipes/esp-wroom-32-external-green-led-gpio23-v1.json";
import {
  isHardwareGuidanceToolInput,
  resolveHardwareGuidanceTool,
  type ConnectionRecipe,
} from "@/lib/hardware-guidance";

export const runtime = "nodejs";

const recipe = recipeJson as ConnectionRecipe;

export async function POST(request: Request) {
  let input: unknown;

  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (!isHardwareGuidanceToolInput(input)) {
    return NextResponse.json(
      { error: "Request body does not match the hardware guidance tool contract." },
      { status: 400 },
    );
  }

  return NextResponse.json(resolveHardwareGuidanceTool(recipe, input));
}
