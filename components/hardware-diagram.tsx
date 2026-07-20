"use client";

import { useEffect, useMemo, useState } from "react";
import { validateDiagramSpecForRenderer, type DiagramSpec } from "@/lib/hardware-guidance";

type HardwareDiagramProps = {
  spec: DiagramSpec;
  onClose?: () => void;
};

export function HardwareDiagram({ spec, onClose }: HardwareDiagramProps) {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => setStepIndex(0), [spec.recipeId]);

  const step = spec.steps[stepIndex];
  const visibleConnections = useMemo(
    () => new Set(spec.steps.slice(0, stepIndex + 1).flatMap((item) => item.highlightConnectionIds)),
    [spec.steps, stepIndex],
  );
  const activeConnections = new Set(step?.highlightConnectionIds ?? []);
  const connectionIds = new Set(spec.connections.map((connection) => connection.id));
  const validation = validateDiagramSpecForRenderer(spec);

  return (
    <section className="hardware-diagram" aria-label="Hardware wiring sketch">
      <header className="diagram-header">
        <div>
          <p className="eyebrow">WIRING SKETCH · NOT TO SCALE</p>
          <h2>{spec.title}</h2>
        </div>
        {onClose && (
          <button type="button" className="diagram-close" onClick={onClose} aria-label="Close wiring sketch">
            ×
          </button>
        )}
      </header>

      {validation.ok ? (
        <svg
          className="diagram-canvas"
          viewBox="0 0 760 390"
          role="img"
          aria-labelledby="hardware-diagram-title hardware-diagram-description"
        >
          <title id="hardware-diagram-title">{spec.title}</title>
          <desc id="hardware-diagram-description">
            Functional sketch of the reviewed series path from the confirmed IO23 board header through a 220 ohm
            resistor and green LED to ground.
          </desc>
          <defs>
            <filter id="diagram-pencil" x="-4%" y="-4%" width="108%" height="108%">
              <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="1" seed="9" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.2" />
            </filter>
          </defs>

          <g className="diagram-component">
            <path d="M48 46 C42 114 45 270 51 334 C117 340 211 340 273 334 C278 260 276 115 270 50 C210 44 112 42 48 46 Z" />
            <rect x="86" y="72" width="145" height="108" rx="4" />
            <path d="M96 84 L221 84 L221 169 L96 169 Z M101 92 L217 92" />
            <text x="159" y="121" textAnchor="middle">ESP-WROOM-32</text>
            <text className="diagram-caption" x="159" y="146" textAnchor="middle">module</text>
            <path d="M52 76 L70 76 M52 100 L70 100 M52 124 L70 124 M52 148 L70 148 M52 172 L70 172 M52 196 L70 196 M52 220 L70 220 M52 244 L70 244 M52 268 L70 268 M52 292 L70 292" />
            <path d="M252 76 L272 76 M252 100 L272 100 M252 124 L272 124 M252 148 L272 148 M252 172 L272 172 M252 196 L272 196 M252 244 L272 244 M252 268 L272 268 M252 316 L272 316" />
            <circle cx="272" cy="220" r="7" />
            <circle cx="272" cy="292" r="7" />
            <text x="246" y="215" textAnchor="end">IO23</text>
            <text x="246" y="297" textAnchor="end">GND</text>
            <text className="diagram-caption" x="159" y="365" textAnchor="middle">ESP32 board</text>
          </g>

          <g className="diagram-component diagram-breadboard">
            <path d="M324 58 C410 51 624 52 705 60 L701 326 C614 333 409 332 326 325 Z" />
            <path d="M347 88 L682 88 M347 295 L682 295" />
            {Array.from({ length: 12 }, (_, index) => (
              <g key={index}>
                <circle cx={365 + index * 27} cy="112" r="2" />
                <circle cx={365 + index * 27} cy="133" r="2" />
                <circle cx={365 + index * 27} cy="154" r="2" />
                <circle cx={365 + index * 27} cy="245" r="2" />
                <circle cx={365 + index * 27} cy="266" r="2" />
              </g>
            ))}
            <text className="diagram-caption" x="515" y="365" textAnchor="middle">Breadboard</text>
          </g>

          <g className="diagram-component">
            <path d="M402 202 L418 202 L428 191 L441 213 L454 191 L467 213 L480 191 L490 202 L507 202" />
            <circle cx="402" cy="202" r="4" />
            <circle cx="507" cy="202" r="4" />
            <text x="454" y="174" textAnchor="middle">220 Ω</text>
          </g>

          <g className="diagram-component">
            <path d="M574 185 C551 187 545 218 558 236 L590 236 C603 216 596 188 574 185 Z" />
            <path d="M558 236 L590 236 M565 236 L565 272 M584 236 L584 257" />
            <text x="574" y="164" textAnchor="middle">Green LED</text>
            <text className="diagram-caption" x="552" y="292" textAnchor="end">anode + · long leg</text>
            <text className="diagram-caption" x="600" y="292">cathode − · short / flat side</text>
          </g>

          {connectionIds.has("conn-gpio23-resistor") && (
            <path
              className={diagramWireClass("conn-gpio23-resistor", visibleConnections, activeConnections)}
              d="M279 220 C320 220 350 202 398 202"
            />
          )}
          {connectionIds.has("conn-resistor-led-anode") && (
            <path
              className={diagramWireClass("conn-resistor-led-anode", visibleConnections, activeConnections)}
              d="M511 202 C530 202 545 219 565 236"
            />
          )}
          {connectionIds.has("conn-led-cathode-ground") && (
            <path
              className={diagramWireClass("conn-led-cathode-ground", visibleConnections, activeConnections)}
              d="M584 257 L584 326 C555 335 475 336 405 334 L315 334 C292 331 283 312 279 294"
            />
          )}
        </svg>
      ) : (
        <p className="diagram-error">This diagram recipe does not have a reviewed renderer.</p>
      )}

      <div className="diagram-step" aria-live="polite">
        <span>{step ? `STEP ${step.index} OF ${spec.steps.length}` : "REVIEW"}</span>
        <p>{step?.instruction ?? "Review the complete connection before applying power."}</p>
      </div>

      <div className="diagram-controls">
        <button type="button" onClick={() => setStepIndex((current) => Math.max(0, current - 1))} disabled={stepIndex === 0}>
          Previous
        </button>
        <button
          type="button"
          onClick={() => setStepIndex((current) => Math.min(spec.steps.length - 1, current + 1))}
          disabled={stepIndex === spec.steps.length - 1}
        >
          Next step
        </button>
      </div>
    </section>
  );
}

function diagramWireClass(id: string, visible: Set<string>, active: Set<string>) {
  if (active.has(id)) return "diagram-wire diagram-wire-active";
  if (visible.has(id)) return "diagram-wire diagram-wire-visible";
  return "diagram-wire";
}
