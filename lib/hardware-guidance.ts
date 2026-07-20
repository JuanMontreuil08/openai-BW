export type EvidenceStatus =
  | "verified"
  | "verified_with_conditions"
  | "user_confirmed"
  | "inferred"
  | "unverified"
  | "conflicting";

export type ConnectionEndpoint = {
  componentId: string;
  portId: string;
};

export type ElectricalConnection = {
  id: string;
  from: ConnectionEndpoint;
  to: ConnectionEndpoint;
  signal: "gpio" | "power" | "ground" | "passive";
  evidenceClaimIds: string[];
  requiredPreconditionIds: string[];
};

export type RecipePrecondition = {
  id: string;
  description: string;
  resolution: string;
  evidenceClaimIds: string[];
};

export type DiagramComponent = {
  instanceId: string;
  catalogAssetId: string;
  label: string;
  orientation: "up" | "down" | "left" | "right";
};

export type DiagramStep = {
  index: number;
  instruction: string;
  highlightConnectionIds: string[];
};

export type DiagramStyle = {
  visualLanguage: "technical-pencil-sketch";
  background: "warm-white";
  componentAccuracy: "catalog-assets-only" | "functional-schematic";
  wireColors: "semantic";
};

export type DiagramSpec = {
  recipeId: string;
  title: string;
  style: DiagramStyle;
  components: DiagramComponent[];
  connections: Array<Omit<ElectricalConnection, "evidenceClaimIds" | "requiredPreconditionIds">>;
  steps: DiagramStep[];
  warnings: string[];
  unresolvedFacts: string[];
  diagrammerInstruction: string;
};

export type ConnectionRecipe = {
  kind: "connection-recipe";
  schemaVersion: number;
  id: string;
  version: number;
  goal: string;
  audience: "beginner" | "intermediate" | "advanced";
  publicationStatus: "draft" | "reviewed" | "published" | "deprecated";
  runtimeEligible: boolean;
  evidenceBundleIds: string[];
  requiredComponentIds: string[];
  preconditions: RecipePrecondition[];
  connections: ElectricalConnection[];
  orderedSteps: DiagramStep[];
  warnings: string[];
  diagramTemplate: {
    title: string;
    style: DiagramStyle;
    components: DiagramComponent[];
    componentOverrides: Array<{
      requiredPreconditionId: string;
      instanceId: string;
      catalogAssetId: string;
    }>;
    diagrammerInstruction: string;
  };
};

export type LookupHardwareGuidanceInput = {
  goal: string;
  identifiedComponentIds: string[];
  resolvedPreconditionIds: string[];
  userConfirmedFacts: string[];
};

export type LookupHardwareGuidanceOutput =
  | {
      status: "ready";
      diagramSpec: DiagramSpec;
    }
  | {
      status: "needs_clarification";
      spokenQuestionEs: string;
      visibleQuestionEn: string;
      missingFacts: string[];
      forbiddenConnectionIds: string[];
    }
  | {
      status: "unsupported";
      explanation: string;
      missingKnowledge: string[];
    };

export type CompileHardwareGuidanceOptions = {
  evaluationMode?: boolean;
};

export type HardwareGuidanceToolInput = {
  goal: "blink_external_led";
  moduleMarking: "ESP-WROOM-32" | "unknown";
  boardHeaderLabel: "23_or_io23" | "not_visible" | "not_checked";
  hasBreadboard: boolean;
  hasMaleToMaleJumpers: boolean;
  ledColor: "green" | "other" | "unknown";
  resistorValue: "220_ohm" | "other" | "unknown";
};

const BOARD_HEADER_PRECONDITION = "precondition-board-header-io23";
const LED_RECIPE_ID = "esp-wroom-32-external-green-led-gpio23-v1";

const LED_RENDER_CONNECTIONS = [
  {
    id: "conn-gpio23-resistor",
    from: { componentId: "board", portId: "IO23" },
    to: { componentId: "resistor", portId: "terminal-a" },
    signal: "gpio",
  },
  {
    id: "conn-resistor-led-anode",
    from: { componentId: "resistor", portId: "terminal-b" },
    to: { componentId: "led", portId: "anode" },
    signal: "passive",
  },
  {
    id: "conn-led-cathode-ground",
    from: { componentId: "led", portId: "cathode" },
    to: { componentId: "board", portId: "GND" },
    signal: "ground",
  },
] satisfies DiagramSpec["connections"];

export function validateDiagramSpecForRenderer(spec: DiagramSpec) {
  if (spec.recipeId !== LED_RECIPE_ID) return { ok: false as const, reason: "unsupported_recipe" };
  if (spec.style.componentAccuracy !== "functional-schematic") {
    return { ok: false as const, reason: "unsupported_accuracy_mode" };
  }
  if (spec.unresolvedFacts.length > 0) return { ok: false as const, reason: "unresolved_facts" };
  if (spec.connections.length !== LED_RENDER_CONNECTIONS.length) {
    return { ok: false as const, reason: "topology_mismatch" };
  }

  for (const expected of LED_RENDER_CONNECTIONS) {
    const actual = spec.connections.find((connection) => connection.id === expected.id);
    if (
      !actual ||
      actual.from.componentId !== expected.from.componentId ||
      actual.from.portId !== expected.from.portId ||
      actual.to.componentId !== expected.to.componentId ||
      actual.to.portId !== expected.to.portId ||
      actual.signal !== expected.signal
    ) {
      return { ok: false as const, reason: "topology_mismatch" };
    }
  }

  return { ok: true as const };
}

export function isHardwareGuidanceToolInput(value: unknown): value is HardwareGuidanceToolInput {
  if (!value || typeof value !== "object") return false;
  const input = value as Record<string, unknown>;

  return (
    input.goal === "blink_external_led" &&
    ["ESP-WROOM-32", "unknown"].includes(String(input.moduleMarking)) &&
    ["23_or_io23", "not_visible", "not_checked"].includes(String(input.boardHeaderLabel)) &&
    typeof input.hasBreadboard === "boolean" &&
    typeof input.hasMaleToMaleJumpers === "boolean" &&
    ["green", "other", "unknown"].includes(String(input.ledColor)) &&
    ["220_ohm", "other", "unknown"].includes(String(input.resistorValue))
  );
}

export function mapToolInputToLookup(input: HardwareGuidanceToolInput): LookupHardwareGuidanceInput {
  const identifiedComponentIds: string[] = [];
  const resolvedPreconditionIds: string[] = [];
  const userConfirmedFacts: string[] = [];

  if (input.moduleMarking === "ESP-WROOM-32") {
    identifiedComponentIds.push("module:esp-wroom-32", "component:development-board-unresolved");
    resolvedPreconditionIds.push("precondition-module-identity");
  }
  if (input.hasBreadboard) identifiedComponentIds.push("component:breadboard-830");
  if (input.hasMaleToMaleJumpers) identifiedComponentIds.push("component:jumper-wire-male-male");
  if (input.ledColor === "green") {
    identifiedComponentIds.push("component:led-5mm-green");
    resolvedPreconditionIds.push("precondition-led-green");
  }
  if (input.resistorValue === "220_ohm") {
    identifiedComponentIds.push("component:resistor-220-ohm");
    resolvedPreconditionIds.push("precondition-resistor-220");
  }
  if (input.boardHeaderLabel === "23_or_io23") {
    resolvedPreconditionIds.push(BOARD_HEADER_PRECONDITION);
    userConfirmedFacts.push("The physical development-board header is visibly labeled 23 or IO23.");
  }

  return {
    goal: "Blink an external LED.",
    identifiedComponentIds,
    resolvedPreconditionIds,
    userConfirmedFacts,
  };
}

export function resolveHardwareGuidanceTool(
  recipe: ConnectionRecipe,
  input: HardwareGuidanceToolInput,
  options: CompileHardwareGuidanceOptions = {},
) {
  return compileHardwareGuidance(recipe, mapToolInputToLookup(input), options);
}

function compileComponents(recipe: ConnectionRecipe, resolvedPreconditions: Set<string>) {
  return recipe.diagramTemplate.components.map((component) => {
    const override = recipe.diagramTemplate.componentOverrides.find(
      (candidate) =>
        candidate.instanceId === component.instanceId &&
        resolvedPreconditions.has(candidate.requiredPreconditionId),
    );

    return override ? { ...component, catalogAssetId: override.catalogAssetId } : { ...component };
  });
}

function stripConnectionEvidence(connection: ElectricalConnection) {
  const { evidenceClaimIds: _evidenceClaimIds, requiredPreconditionIds: _requiredPreconditionIds, ...diagramConnection } =
    connection;
  return diagramConnection;
}

export function compileHardwareGuidance(
  recipe: ConnectionRecipe,
  input: LookupHardwareGuidanceInput,
  options: CompileHardwareGuidanceOptions = {},
): LookupHardwareGuidanceOutput {
  if (!recipe.runtimeEligible && !options.evaluationMode) {
    return {
      status: "unsupported",
      explanation: "This hardware recipe has not been published for production use.",
      missingKnowledge: ["approved publication status", "runtime-eligible catalog assets"],
    };
  }

  const identifiedComponents = new Set(input.identifiedComponentIds);
  const missingComponents = recipe.requiredComponentIds.filter((componentId) => !identifiedComponents.has(componentId));

  if (missingComponents.length > 0) {
    return {
      status: "unsupported",
      explanation: "The available component inventory does not satisfy this recipe.",
      missingKnowledge: missingComponents,
    };
  }

  const resolvedPreconditions = new Set(input.resolvedPreconditionIds);
  const unresolvedPreconditions = recipe.preconditions.filter(
    (precondition) => !resolvedPreconditions.has(precondition.id),
  );

  if (unresolvedPreconditions.some((precondition) => precondition.id === BOARD_HEADER_PRECONDITION)) {
    return {
      status: "needs_clarification",
      spokenQuestionEs: "¿Ves un pin marcado 23 o IO23 junto a uno de los conectores de tu placa?",
      visibleQuestionEn: "Do you see a pin labeled 23 or IO23 on the board header?",
      missingFacts: [
        "development-board manufacturer and revision",
        "physical header mapping for ESP-WROOM-32 IO23",
      ],
      forbiddenConnectionIds: recipe.connections
        .filter((connection) => connection.requiredPreconditionIds.includes(BOARD_HEADER_PRECONDITION))
        .map((connection) => connection.id),
    };
  }

  if (unresolvedPreconditions.length > 0) {
    return {
      status: "needs_clarification",
      spokenQuestionEs: "Necesito confirmar una característica de los componentes antes de dibujar la conexión.",
      visibleQuestionEn: "Confirm the remaining component details before drawing this connection.",
      missingFacts: unresolvedPreconditions.map((precondition) => precondition.description),
      forbiddenConnectionIds: recipe.connections
        .filter((connection) =>
          connection.requiredPreconditionIds.some((preconditionId) => !resolvedPreconditions.has(preconditionId)),
        )
        .map((connection) => connection.id),
    };
  }

  const diagramSpec: DiagramSpec = {
    recipeId: recipe.id,
    title: recipe.diagramTemplate.title,
    style: { ...recipe.diagramTemplate.style },
    components: compileComponents(recipe, resolvedPreconditions),
    connections: recipe.connections.map(stripConnectionEvidence),
    steps: recipe.orderedSteps.map((step) => ({ ...step, highlightConnectionIds: [...step.highlightConnectionIds] })),
    warnings: [...recipe.warnings],
    unresolvedFacts: [],
    diagrammerInstruction: recipe.diagramTemplate.diagrammerInstruction,
  };

  return { status: "ready", diagramSpec };
}
