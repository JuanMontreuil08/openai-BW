# BenchPilot Hardware Diagram Knowledge Specification

Status: working LED vertical slice; Realtime tool, compiler, and interactive renderer implemented
Last updated: 2026-07-19

Implemented prototype:

- `knowledge/evidence/esp-wroom-32-led.json`
- `knowledge/recipes/esp-wroom-32-external-green-led-gpio23-v1.json`
- `knowledge/fixtures/esp-wroom-32-led-scenarios.json`
- `lib/hardware-guidance.ts`
- `app/api/hardware-guidance/route.ts`
- `components/hardware-diagram.tsx`
- `scripts/validate-hardware-knowledge.mjs`
- `scripts/test-hardware-guidance.mjs`

Run `npm run validate:knowledge` and `npm run test:hardware-guidance` to verify
evidence references, preconditions, tool mapping, immutable topology, renderer
admission, and expected scenario behavior. The LED recipe is published for this
prototype as a functional schematic. It is explicitly not a physical pinout map.

## Objective

Give the diagram renderer precise, source-backed instructions when a user asks how to connect physical components. The Espressif Documentation MCP is an editorial knowledge source, not the runtime diagram renderer and not an authority to invent a complete circuit from one retrieval result.

The target flow is:

```text
Official documentation retrieval
  -> evidence extraction
  -> component and board identity checks
  -> reviewed connection recipe
  -> deterministic DiagramSpec
  -> pencil-style renderer
```

The first validation case is a beginner using an ESP-WROOM-32 development board, a breadboard, an external LED, a current-limiting resistor, and jumper wires.

## Core decisions

1. MCP output never goes directly into a drawing prompt.
2. The knowledge compiler records atomic claims and their source URLs.
3. Module identity, chip identity, and development-board identity are separate.
4. A diagram may only show a physical header connection when that header is known to exist on the exact board or the user has explicitly confirmed its printed label.
5. The renderer receives an explicit connection graph. It cannot add, remove, or reroute electrical connections.
6. Uncertainty is a first-class output. If evidence is incomplete, the tutor asks a focused question instead of rendering a definitive diagram.
7. Onboarding photos and their derived session inventory remain session-only unless persistence is approved separately.

## Knowledge layers

### Source evidence

Raw documentation fragments returned by an official MCP source. These fragments are useful for extracting claims but are not themselves production recipes.

### Component catalog

Canonical identities for modules, boards, passive components, connectors, and tools. Aliases from visual recognition map to these identities.

### Connection recipes

Reviewed, versioned graphs for a specific goal, hardware combination, and set of conditions.

### Diagram instructions

Presentation-only instructions derived from a published recipe. They control layout, emphasis, labels, and progressive disclosure without changing electrical topology.

## Evidence states

```ts
type EvidenceStatus =
  | "verified"
  | "verified_with_conditions"
  | "user_confirmed"
  | "inferred"
  | "unverified"
  | "conflicting";
```

Only `verified`, `verified_with_conditions` with satisfied conditions, and `user_confirmed` claims may authorize a physical connection in a diagram.

`inferred`, `unverified`, and `conflicting` claims must produce a clarification, a conditional illustration, or a refusal to render a definitive connection.

## Typed evidence contract

```ts
type SourceReference = {
  url: string;
  title: string;
  product: string;
  documentVersion: string | null;
  retrievedAt: string;
};

type HardwareClaim = {
  id: string;
  subjectId: string;
  predicate: string;
  value: string | number | boolean;
  status: EvidenceStatus;
  conditions: string[];
  sourceRefs: SourceReference[];
};

type HardwareEvidenceBundle = {
  query: string;
  queryLanguage: "en";
  claims: HardwareClaim[];
  unsupportedQuestions: string[];
};
```

Queries to the Espressif Documentation MCP must be written in English and identify the exact product family. Negative family constraints should be included when names are easy to confuse.

Example:

```text
Original ESP32 and ESP-WROOM-32 only (exclude ESP32-C3, C5, C6, H2,
H4, S2, S3, S31): find official evidence that GPIO23 supports digital
output. Distinguish ESP-WROOM-32 module facts from development-board
header pinout facts. Return source URLs.
```

## Board identity model

The following identities must not be collapsed:

```text
ESP32                 chip family
ESP-WROOM-32          soldered RF module
ESP32 DevKit V1       third-party board family name
DOIT DevKit V1        possible board manufacturer/model
Exact photographed board revision
```

The ESP-WROOM-32 datasheet can prove that module pin 37 is `IO23` and is classified as `I/O`. It cannot prove that a third-party development board routes that module pad to a header labeled `23`.

Valid ways to resolve the board header are:

1. Match the board to a reviewed catalog entry with a source-backed pinout.
2. Visually identify the exact board and revision with sufficient confidence.
3. Ask the user to confirm that the header is visibly labeled `23` or `IO23`.

## Diagram recipe contract

```ts
type ConnectionEndpoint = {
  componentId: string;
  portId: string;
};

type ElectricalConnection = {
  id: string;
  from: ConnectionEndpoint;
  to: ConnectionEndpoint;
  signal: "gpio" | "power" | "ground" | "passive";
  evidenceClaimIds: string[];
};

type ConnectionRecipe = {
  id: string;
  version: number;
  goal: string;
  audience: "beginner" | "intermediate" | "advanced";
  requiredComponentIds: string[];
  preconditions: string[];
  connections: ElectricalConnection[];
  orderedSteps: string[];
  warnings: string[];
  sourceRefs: SourceReference[];
  publicationStatus: "draft" | "reviewed" | "published" | "deprecated";
};
```

## DiagramSpec contract

The diagrammer must receive a complete topology and presentation policy:

```ts
type DiagramSpec = {
  recipeId: string;
  title: string;
  style: {
    visualLanguage: "technical-pencil-sketch";
    background: "warm-white";
    componentAccuracy: "catalog-assets-only";
    wireColors: "semantic";
  };
  components: Array<{
    instanceId: string;
    catalogAssetId: string;
    label: string;
    orientation: "up" | "down" | "left" | "right";
  }>;
  connections: ElectricalConnection[];
  steps: Array<{
    index: number;
    instruction: string;
    highlightConnectionIds: string[];
  }>;
  warnings: string[];
  unresolvedFacts: string[];
};
```

The renderer is prohibited from:

- creating a port that is not present in the selected catalog asset;
- changing a pin number or label;
- routing around a required resistor or driver;
- adding a power source;
- converting an unresolved fact into a visible connection;
- using generated raster artwork as electrical evidence.

## Diagrammer instruction template

```text
You are rendering a beginner hardware wiring guide from a validated DiagramSpec.

Use only the supplied catalog assets, component labels, ports, connections,
steps, and warnings. Do not infer electrical topology. Do not add components,
pins, adapters, or power sources. If unresolvedFacts is not empty, render only
the confirmed portion and show the unresolved item as a question callout.

Use a clean technical pencil-sketch style on a warm-white background. Preserve
exact connector and pin locations from the catalog assets. Keep labels in
English. Use progressive emphasis so each step highlights only the active
connection while previous connections remain visible but muted.
```

## Validated LED case

### Components from the user's kit

- ESP-WROOM-32-based development board
- 830-point breadboard
- male-to-male jumper wires
- external 5 mm LED
- 220 ohm resistor

### MCP evidence obtained

The refined English MCP query returned these relevant official sources:

- `https://documentation.espressif.com/esp32-wroom-32_datasheet_en.html`
- `https://documentation.espressif.com/esp32_datasheet_en.html`
- `https://docs.espressif.com/projects/arduino-esp32/en/latest/tutorials/blink.html`
- `https://developer.espressif.com/workshops/tinygo/assignment-2/`

Supported claims:

1. The ESP-WROOM-32 datasheet identifies module pin 37 as `IO23`, function `GPIO23`, type `I/O`.
2. The original ESP32 datasheet identifies GPIO23 as `I/O/T` in the IO_MUX table.
3. The Arduino-ESP32 Blink tutorial documents configuring a GPIO with `pinMode(..., OUTPUT)` and toggling it with `digitalWrite(..., HIGH/LOW)`.
4. Espressif's external LED guidance documents the topology `GPIO -> resistor -> LED anode -> LED cathode -> GND`.
5. The same guidance identifies the longer LED leg as the anode, the shorter leg and flat casing side as the cathode, and the resistor as current limiting.
6. The retrieved guidance includes 220 ohms within the stated range for a green LED and as a common value for a blue LED.

Still unresolved:

1. The exact manufacturer and revision of the user's development board.
2. Whether that board exposes module IO23 on a header labeled `23` or `IO23`.
3. The exact LED color and electrical specification if the recipe is expected to guarantee brightness rather than only safe beginner topology.

### Recipe gate

The LED recipe may become definitive only when all of the following are true:

```text
module == ESP-WROOM-32
AND board header label 23/IO23 is catalog-verified or user-confirmed
AND resistor == 220 ohms
AND LED orientation is known
AND LED conditions for the selected recipe are satisfied
```

Until the header is confirmed, the tutor should say in Spanish:

```text
Ya confirmé que GPIO23 puede funcionar como salida en tu módulo ESP-WROOM-32.
Ahora necesito confirmar que tu placa lleva ese GPIO al pin marcado 23. ¿Ves
la etiqueta 23 o IO23 junto a uno de los conectores?
```

The diagrammer may show a small module-level reference, but it must not draw a wire to a development-board header until this question is resolved.

### Unknown-header fixture

Given only `ESP-WROOM-32` printed on the module, runtime lookup must return:

```json
{
  "status": "needs_clarification",
  "question": "Do you see a pin labeled 23 or IO23 on the board header?",
  "missingFacts": [
    "development-board manufacturer and revision",
    "physical header mapping for ESP-WROOM-32 IO23"
  ]
}
```

No wire to a board header may appear in this state.

### User-confirmed-header fixture

After the user confirms a visible header label `23` or `IO23`, the reviewed LED recipe can produce this topology:

```json
{
  "status": "ready",
  "recipeId": "esp-wroom-32-external-green-led-gpio23-v1",
  "preconditions": [
    "The board header labeled 23 or IO23 was confirmed by the user.",
    "The ESP32 is disconnected from USB while wiring changes are made.",
    "A green 5 mm LED and a 220 ohm resistor are available."
  ],
  "connections": [
    {
      "id": "conn-gpio23-resistor",
      "from": { "componentId": "board", "portId": "IO23" },
      "to": { "componentId": "resistor", "portId": "terminal-a" },
      "signal": "gpio",
      "evidenceClaimIds": ["claim-wroom-io23-io", "claim-user-header-io23"]
    },
    {
      "id": "conn-resistor-led-anode",
      "from": { "componentId": "resistor", "portId": "terminal-b" },
      "to": { "componentId": "led", "portId": "anode" },
      "signal": "passive",
      "evidenceClaimIds": ["claim-led-series-topology"]
    },
    {
      "id": "conn-led-cathode-ground",
      "from": { "componentId": "led", "portId": "cathode" },
      "to": { "componentId": "board", "portId": "GND" },
      "signal": "ground",
      "evidenceClaimIds": ["claim-led-series-topology"]
    }
  ],
  "steps": [
    "Disconnect the ESP32 from USB power.",
    "Place the LED legs in electrically separate breadboard rows.",
    "Connect the LED cathode to GND.",
    "Connect the LED anode to one terminal of the 220 ohm resistor.",
    "Connect the other resistor terminal to the header labeled 23 or IO23.",
    "Review the complete circuit before reconnecting USB power."
  ]
}
```

This fixture is a knowledge-to-diagram contract, not permission to persist the user's confirmation beyond the active session.

## Runtime lookup tool

The Realtime tutor should query a narrow application-owned function rather than raw database tables:

```ts
type LookupHardwareGuidanceInput = {
  goal: "blink_external_led";
  moduleMarking: "ESP-WROOM-32" | "unknown";
  boardHeaderLabel: "23_or_io23" | "not_visible" | "not_checked";
  hasBreadboard: boolean;
  hasMaleToMaleJumpers: boolean;
  ledColor: "green" | "other" | "unknown";
  resistorValue: "220_ohm" | "other" | "unknown";
};

type LookupHardwareGuidanceOutput =
  | {
      status: "ready";
      diagramSpec: DiagramSpec;
    }
  | {
      status: "needs_clarification";
      question: string;
      missingFacts: string[];
    }
  | {
      status: "unsupported";
      explanation: string;
      missingKnowledge: string[];
    };
```

The production tutor should not call the Espressif MCP for every beginner question. Published recipes serve common requests. The MCP remains an editorial source and a controlled fallback for missing or stale knowledge.

## Storage progression

Start with version-controlled JSON records and tests in the repository. Move the same typed records to Supabase only after the schema stabilizes and runtime updates without deployment become necessary.

When Supabase is introduced:

- PostgreSQL records remain the source of truth;
- vector search may match natural-language goals to candidate recipe IDs;
- only `published` recipes can be returned to Realtime;
- the browser never receives service-role credentials;
- user photos and raw session inventory are not persisted by this knowledge system;
- every published claim retains its source URL and document version.

## Acceptance criteria

The LED knowledge-to-diagram vertical slice is complete when:

1. Raw MCP chunks cannot reach the renderer directly.
2. Every electrical connection references at least one accepted evidence claim.
3. Module, chip, and board identities have distinct IDs.
4. An unknown board header produces `needs_clarification`.
5. A known and verified board produces a complete DiagramSpec.
6. The diagrammer cannot change topology or pin labels.
7. The LED case passes both the confirmed-header and unknown-header scenarios.
8. Source URLs remain inspectable from the published recipe.
9. The spoken tutor can explain the diagram in Spanish while product labels remain in English.
10. No camera frame is captured unless the user explicitly asks the tutor to look.

## Current prototype verification

The implemented LED vertical slice currently proves:

- seven source-backed claims have unique IDs and HTTPS sources;
- four recipe preconditions reference known claims;
- all three electrical connections reference known evidence and preconditions;
- the unknown-header scenario forbids the GPIO23 wire and requests clarification;
- the user-confirmed-header scenario contains exactly the reviewed three-connection topology;
- every highlighted step references a connection present in the DiagramSpec;
- the application tool maps only explicit session facts to internal IDs;
- the HTTP lookup returns `needs_clarification` until `23/IO23` is confirmed;
- the published recipe returns a deterministic `DiagramSpec` after confirmation;
- the renderer rejects altered pins, extra connections, or unresolved facts;
- Realtime is instructed to call `lookup_hardware_guidance` when the user asks
  to see this wiring and to treat the returned DiagramSpec as authoritative;
- the React renderer shows a pencil-style functional schematic with six
  progressive, interactive steps.

This proves the end-to-end prototype boundary for the LED case. It does not yet
provide exact catalog artwork for a specific development-board revision,
support additional circuits, persist recipes in Supabase, or validate Realtime
voice behavior across a broad evaluation set.
