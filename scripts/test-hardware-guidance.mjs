import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  compileHardwareGuidance,
  isHardwareGuidanceToolInput,
  mapToolInputToLookup,
  resolveHardwareGuidanceTool,
  validateDiagramSpecForRenderer,
} from "../lib/hardware-guidance.ts";

const workspace = process.cwd();

async function readJson(path) {
  return JSON.parse(await readFile(resolve(workspace, path), "utf8"));
}

const recipe = await readJson("knowledge/recipes/esp-wroom-32-external-green-led-gpio23-v1.json");
const suite = await readJson("knowledge/fixtures/esp-wroom-32-led-scenarios.json");

const productionResult = compileHardwareGuidance(recipe, suite.scenarios[1].input);
assert.equal(productionResult.status, "ready");

for (const scenario of suite.scenarios) {
  const result = compileHardwareGuidance(recipe, scenario.input, { evaluationMode: true });

  if (scenario.expected.status === "needs_clarification") {
    assert.deepEqual(result, scenario.expected, `Scenario failed: ${scenario.id}`);
    continue;
  }

  assert.equal(result.status, "ready", `Scenario failed: ${scenario.id}`);
  assert.deepEqual(
    result.diagramSpec,
    scenario.expected.diagramSpec,
    `DiagramSpec mismatch: ${scenario.id}`,
  );
}

const missingInventoryResult = compileHardwareGuidance(
  recipe,
  {
    ...suite.scenarios[1].input,
    identifiedComponentIds: ["module:esp-wroom-32", "component:development-board-unresolved"],
  },
  { evaluationMode: true },
);

assert.equal(missingInventoryResult.status, "unsupported");
assert.deepEqual(missingInventoryResult.missingKnowledge, [
  "component:breadboard-830",
  "component:jumper-wire-male-male",
  "component:led-5mm-green",
  "component:resistor-220-ohm",
]);

console.log("Hardware guidance compiler tests passed.");

const unknownHeaderToolInput = {
  goal: "blink_external_led",
  moduleMarking: "ESP-WROOM-32",
  boardHeaderLabel: "not_checked",
  hasBreadboard: true,
  hasMaleToMaleJumpers: true,
  ledColor: "green",
  resistorValue: "220_ohm",
};

assert.equal(isHardwareGuidanceToolInput(unknownHeaderToolInput), true);
assert.deepEqual(mapToolInputToLookup(unknownHeaderToolInput), suite.scenarios[0].input);
assert.deepEqual(resolveHardwareGuidanceTool(recipe, unknownHeaderToolInput), suite.scenarios[0].expected);

const confirmedHeaderToolInput = {
  ...unknownHeaderToolInput,
  boardHeaderLabel: "23_or_io23",
};
const confirmedToolResult = resolveHardwareGuidanceTool(recipe, confirmedHeaderToolInput);
assert.equal(confirmedToolResult.status, "ready");
assert.deepEqual(confirmedToolResult.diagramSpec, suite.scenarios[1].expected.diagramSpec);
assert.deepEqual(validateDiagramSpecForRenderer(confirmedToolResult.diagramSpec), { ok: true });

const alteredTopology = structuredClone(confirmedToolResult.diagramSpec);
alteredTopology.connections[0].from.portId = "IO22";
assert.deepEqual(validateDiagramSpecForRenderer(alteredTopology), {
  ok: false,
  reason: "topology_mismatch",
});

const unresolvedDiagram = structuredClone(confirmedToolResult.diagramSpec);
unresolvedDiagram.unresolvedFacts.push("physical board header mapping");
assert.deepEqual(validateDiagramSpecForRenderer(unresolvedDiagram), {
  ok: false,
  reason: "unresolved_facts",
});

assert.equal(isHardwareGuidanceToolInput({ ...unknownHeaderToolInput, resistorValue: "330_ohm" }), false);
assert.equal(isHardwareGuidanceToolInput({ ...unknownHeaderToolInput, moduleMarking: "ESP32-C3" }), false);

console.log(
  `Validated ${suite.scenarios.length} scenarios, production publication, tool mapping, and missing-inventory gates.`,
);
