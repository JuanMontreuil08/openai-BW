import { notFound } from "next/navigation";
import { HardwareDiagram } from "@/components/hardware-diagram";
import recipeJson from "@/knowledge/recipes/esp-wroom-32-external-green-led-gpio23-v1.json";
import {
  resolveHardwareGuidanceTool,
  type ConnectionRecipe,
} from "@/lib/hardware-guidance";

export default function DiagramPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();

  const guidance = resolveHardwareGuidanceTool(recipeJson as ConnectionRecipe, {
    goal: "blink_external_led",
    moduleMarking: "ESP-WROOM-32",
    boardHeaderLabel: "23_or_io23",
    hasBreadboard: true,
    hasMaleToMaleJumpers: true,
    ledColor: "green",
    resistorValue: "220_ohm",
  });

  if (guidance.status !== "ready") notFound();

  return (
    <main className="diagram-preview-shell">
      <HardwareDiagram spec={guidance.diagramSpec} />
    </main>
  );
}
