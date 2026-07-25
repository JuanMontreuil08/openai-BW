# BenchPilot handoff

Last updated: 2026-07-24
Branch: `main`  
Latest known commit: `dd13456 docs: add durable project handoff`

## Current state

BenchPilot is a working Next.js and TypeScript audiovisual spike using OpenAI Realtime over WebRTC.

A working hardware-diagram vertical slice is documented in
`docs/benchpilot-hardware-diagram-knowledge-spec.md`. Official Espressif MCP
evidence is compiled into a published LED recipe, a deterministic DiagramSpec,
and an interactive pencil-style renderer. Realtime can call the narrow
`lookup_hardware_guidance` application tool; it does not call the MCP at runtime.
The implementation uses version-controlled JSON and has no database or
physical-device integration.

The current flow is:

```text
Task brief onboarding -> camera and voice session -> voice-authorized frame capture -> spoken visual guidance
                                                   -> source-backed hardware lookup -> interactive wiring sketch
```

A standalone, beginner-oriented PlatformIO firmware example now exists at
`examples/esp32-led-blink`. This was added after explicit product-owner approval
to test a physical external LED. It is isolated from the Next.js application,
uses the generic PlatformIO `esp32dev` board environment, and defaults to GPIO23
to match the repository's reviewed external-LED topology. The accompanying
README explains how to switch to the lesson screenshot's GPIO2 when the physical
wiring requires it and notes GPIO2's boot-strapping role.

Implemented behavior:

- A minimalist white onboarding screen with a subtle construction grid.
- One task-brief textarea asking `What are you building today?`.
- The user may write the brief in English or Spanish.
- Camera and microphone permissions are requested only after `Start session`.
- The brief is sent as the first user-context item when the Realtime data channel opens.
- The tutor confirms the goal, adapts to the user's stated level, and proposes a first step.
- Continuous camera preview stays local.
- The Realtime model can call `capture_frame` after a clear visual request.
- One temporary JPEG data URL is sent per accepted capture call; no local file is created.
- The tutor currently responds strictly in neutral Latin American Spanish using `marin`.
- Spanish visual requests such as `mira esto`, `revisa esto`, and `quiero que veas esto` are explicitly covered by the prompt.
- When a user asks to see the supported external-LED wiring, Realtime calls
  `lookup_hardware_guidance` with explicit session facts.
- `ESP-WROOM-32` alone produces a focused question about the physical `23/IO23`
  header and forbids the GPIO wire.
- Confirmation of that printed header label produces a deterministic three-wire
  DiagramSpec and opens a six-step animated wiring sketch over the camera.
- The renderer rejects topology or pin-label changes and labels itself as a
  functional sketch that is not to scale.
- `/diagram-preview` provides the confirmed LED render only in development.
- No database, authentication, analytics, or persistent session storage exists.
- A standalone PlatformIO example can blink a physical external LED on GPIO23;
  it does not integrate the ESP32 with the BenchPilot web application.
- GitHub remote `origin` is configured and `main` tracks `origin/main`.

## Product decisions

- Conversation with the project owner happens in Spanish; code and product artifacts remain in English.
- The product UI stays in English while the current tutor experiment speaks Spanish.
- The onboarding should feel like the beginning of the task, not administrative setup.
- The grid is a restrained construction or voxel metaphor, not a literal Minecraft imitation.
- The model proposes capture, but the application controls the camera.
- No autonomous capture is allowed.
- The audiovisual experience must be validated before adding ESP32 firmware or device integration.
- Git, `AGENTS.md`, and this handoff file are the portable source of project context. External memory providers are not required.

## Verification completed

- `npm run typecheck`: passing.
- `npm run build`: passing with Next.js `16.2.10`.
- The Realtime voice and camera flow was manually tested successfully before the onboarding screen was added.
- `.env.local` is ignored and was not committed.
- `npm run validate:knowledge`: passing with 7 claims, 4 preconditions,
  3 connections, and 2 scenarios.
- `npm run test:hardware-guidance`: passing for unknown header, confirmed
  header, missing inventory, tool-input validation, and renderer rejection of
  altered topology.
- Runtime HTTP checks passed: unknown header returned `needs_clarification` and
  confirmed `23/IO23` returned the complete DiagramSpec.
- Browser review passed at 1280 × 720 and 375 × 812: no horizontal overflow,
  all six steps advance, the active connection changes correctly, the final
  state contains exactly three highlighted wires, and no console errors appear.
- `npm run typecheck`: passing after connecting the diagram tool and renderer.
- `npm run build`: passing after connecting the diagram tool and renderer.
- `examples/esp32-led-blink`: `platformio run` passes for `esp32dev` with
  PlatformIO Core 6.1.19 and Espressif 32 platform 7.0.1.
- The GPIO23 external-LED example was uploaded to the physical ESP32 and
  verified through the Serial Monitor. Replacing a jumper wire and LED, then
  rechecking the breadboard connections, resolved the physical circuit issue
  and the LED blinked successfully.

## Known issues and limitations

1. The new onboarding screen still needs manual visual review in Chrome at desktop and narrow widths.
2. The approved interactive pencil renderer passed isolated desktop and mobile
   review, but the complete voice-triggered overlay still needs a manual live
   Realtime session with camera and microphone permissions.
3. `npm run lint` fails because the current `FlatCompat` configuration is incompatible with ESLint 9. This is a configuration issue, not a component type error.
4. `npm audit` reports two moderate findings through Next.js's PostCSS dependency. Do not run `npm audit fix --force`; it proposes an invalid downgrade to Next.js 9.
5. The visual-intent prompt is improved but still needs repeated Spanish voice evaluation with real phrases and background noise.
6. The application does not implement advanced cancellation, reconnection, rolling memory, telemetry, or sharpest-frame selection yet.
7. Only the external green LED / 220 ohm resistor / GPIO23 recipe is supported.
   Exact board-revision artwork and additional hardware goals still need recipes
   and reviewed renderer templates.
8. The repository has a GitHub remote and `main` tracks `origin/main`; new local
   documentation changes still need an explicit commit and push when approved.
9. The PlatformIO example assumes a classic ESP32 development board compatible
   with PlatformIO board ID `esp32dev`. Confirm the exact board model before
   changing this board ID or treating the functional wiring guide as a pinout.

## Next steps

1. Run `npm run dev` and visually review the onboarding screen.
2. Test the complete onboarding-to-camera transition in Chrome.
3. Confirm that the tutor summarizes the task brief in Spanish without calling `capture_frame` automatically.
4. Test at least these visual requests: `mira esto`, `revisa esto`, `quiero que veas esto`, `¿está bien conectado?`, and an ambiguous negative case.
5. Refine the construction grid, spacing, and mobile fallback based on the visual review.
6. Fix the ESLint 9 flat configuration and run lint.
7. Manually test the Realtime phrase `muéstrame cómo conectar el LED` first
   without, then with, explicit confirmation of a header labeled `23/IO23`.
8. Test the sketch overlay inside the live camera surface and refine its size
   only if the camera-plus-diagram composition feels crowded.
9. Identify the exact development-board model/revision before adding a physical
   pinout asset; keep the current render a functional schematic until then.
10. Add the next reviewed circuit recipe only after defining its evidence,
    preconditions, topology, renderer contract, and unknown-fact fixture.
11. Keep JSON as the source of truth until recipes must be updated without a
    deployment; only then introduce Supabase behind the same lookup boundary.

## Start here next session

Ask Codex to read `AGENTS.md` and `docs/HANDOFF.md`, then inspect the current Git status before making changes.

Suggested prompt:

```text
Continue BenchPilot from AGENTS.md and docs/HANDOFF.md. Run the app and test the Realtime LED diagram flow, including the IO23 clarification gate and the animated sketch.
```
