import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const workspace = process.cwd();

async function readJson(path) {
  return JSON.parse(await readFile(resolve(workspace, path), "utf8"));
}

const evidence = await readJson("knowledge/evidence/esp-wroom-32-led.json");
const recipe = await readJson("knowledge/recipes/esp-wroom-32-external-green-led-gpio23-v1.json");
const suite = await readJson("knowledge/fixtures/esp-wroom-32-led-scenarios.json");

assert.equal(evidence.kind, "hardware-evidence-bundle");
assert.equal(recipe.kind, "connection-recipe");
assert.equal(suite.kind, "hardware-guidance-scenario-suite");
assert.equal(recipe.publicationStatus, "published", "Runtime recipe must be published.");
assert.equal(recipe.runtimeEligible, true, "Published recipe must be runtime eligible.");
assert.equal(recipe.diagramTemplate.style.componentAccuracy, "functional-schematic");
assert.match(recipe.diagramTemplate.diagrammerInstruction, /not a physical pinout map/i);
assert.match(recipe.diagramTemplate.diagrammerInstruction, /board\.IO23 -> resistor\.terminal-a/);
assert.match(recipe.diagramTemplate.diagrammerInstruction, /no other wires/i);
assert.equal(suite.mode, "prepublication-evaluation");
assert.equal(suite.recipeId, recipe.id);
assert.ok(recipe.evidenceBundleIds.includes(evidence.id));

const claims = new Map();
for (const claim of evidence.claims) {
  assert.ok(!claims.has(claim.id), `Duplicate claim id: ${claim.id}`);
  assert.ok(["verified", "verified_with_conditions", "user_confirmed", "inferred", "unverified", "conflicting"].includes(claim.status));
  assert.ok(claim.sourceRefs.length > 0, `Claim has no sources: ${claim.id}`);
  for (const source of claim.sourceRefs) {
    assert.match(source.url, /^https:\/\//, `Source must use HTTPS: ${source.url}`);
  }
  claims.set(claim.id, claim);
}

const preconditions = new Set(recipe.preconditions.map((item) => item.id));
const connections = new Map();

for (const precondition of recipe.preconditions) {
  assert.ok(precondition.evidenceClaimIds.length > 0, `Precondition has no evidence: ${precondition.id}`);
  for (const claimId of precondition.evidenceClaimIds) {
    assert.ok(claims.has(claimId), `Unknown claim ${claimId} in ${precondition.id}`);
  }
}

for (const connection of recipe.connections) {
  assert.ok(!connections.has(connection.id), `Duplicate connection id: ${connection.id}`);
  assert.ok(connection.evidenceClaimIds.length > 0, `Connection has no evidence: ${connection.id}`);
  for (const claimId of connection.evidenceClaimIds) {
    assert.ok(claims.has(claimId), `Unknown claim ${claimId} in ${connection.id}`);
  }
  for (const preconditionId of connection.requiredPreconditionIds) {
    assert.ok(preconditions.has(preconditionId), `Unknown precondition ${preconditionId} in ${connection.id}`);
  }
  connections.set(connection.id, connection);
}

for (const step of recipe.orderedSteps) {
  for (const connectionId of step.highlightConnectionIds) {
    assert.ok(connections.has(connectionId), `Step ${step.index} highlights unknown connection ${connectionId}`);
  }
}

const unknownHeader = suite.scenarios.find((scenario) => scenario.id === "unknown-board-header");
assert.ok(unknownHeader, "Missing unknown-header scenario.");
assert.equal(unknownHeader.expected.status, "needs_clarification");
assert.ok(!unknownHeader.input.resolvedPreconditionIds.includes("precondition-board-header-io23"));
assert.ok(unknownHeader.expected.forbiddenConnectionIds.includes("conn-gpio23-resistor"));

const confirmedHeader = suite.scenarios.find((scenario) => scenario.id === "user-confirmed-board-header");
assert.ok(confirmedHeader, "Missing confirmed-header scenario.");
assert.equal(confirmedHeader.expected.status, "ready");
assert.ok(confirmedHeader.input.resolvedPreconditionIds.includes("precondition-board-header-io23"));
assert.ok(confirmedHeader.input.userConfirmedFacts.length > 0);

const requiredConnections = new Set(confirmedHeader.expected.requiredConnectionIds);
const diagramConnections = new Set(confirmedHeader.expected.diagramSpec.connections.map((connection) => connection.id));
const recipeConnections = new Set(recipe.connections.map((connection) => connection.id));

assert.deepEqual(diagramConnections, requiredConnections, "Ready DiagramSpec must contain exactly the required connections.");
assert.deepEqual(diagramConnections, recipeConnections, "Ready DiagramSpec topology must match the reviewed recipe.");
assert.deepEqual(confirmedHeader.expected.diagramSpec.unresolvedFacts, []);

for (const step of confirmedHeader.expected.diagramSpec.steps) {
  for (const connectionId of step.highlightConnectionIds) {
    assert.ok(diagramConnections.has(connectionId), `Diagram step ${step.index} highlights unknown connection ${connectionId}`);
  }
}

console.log("Hardware knowledge validation passed.");
console.log(`Validated ${claims.size} claims, ${preconditions.size} preconditions, ${connections.size} connections, and ${suite.scenarios.length} scenarios.`);
