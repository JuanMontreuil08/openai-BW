# BenchPilot handoff

Last updated: 2026-07-17  
Branch: `main`  
Latest known commit before this handoff: `e24bbce feat: create BenchPilot audiovisual spike`

## Current state

BenchPilot is a working Next.js and TypeScript audiovisual spike using OpenAI Realtime over WebRTC.

The current flow is:

```text
Task brief onboarding -> camera and voice session -> voice-authorized frame capture -> spoken visual guidance
```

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
- No database, authentication, analytics, or persistent session storage exists.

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

## Known issues and limitations

1. The new onboarding screen still needs manual visual review in Chrome at desktop and narrow widths.
2. Automated screenshots could not run because the local Playwright Chromium binary is not installed.
3. `npm run lint` fails because the current `FlatCompat` configuration is incompatible with ESLint 9. This is a configuration issue, not a component type error.
4. `npm audit` reports two moderate findings through Next.js's PostCSS dependency. Do not run `npm audit fix --force`; it proposes an invalid downgrade to Next.js 9.
5. The visual-intent prompt is improved but still needs repeated Spanish voice evaluation with real phrases and background noise.
6. The application does not implement advanced cancellation, reconnection, rolling memory, telemetry, or sharpest-frame selection yet.
7. The repository currently has no GitHub remote, so the Git commits are only stored on this computer.

## Next steps

1. Run `npm run dev` and visually review the onboarding screen.
2. Test the complete onboarding-to-camera transition in Chrome.
3. Confirm that the tutor summarizes the task brief in Spanish without calling `capture_frame` automatically.
4. Test at least these visual requests: `mira esto`, `revisa esto`, `quiero que veas esto`, `¿está bien conectado?`, and an ambiguous negative case.
5. Refine the construction grid, spacing, and mobile fallback based on the visual review.
6. Fix the ESLint 9 flat configuration and run lint.
7. Create a GitHub repository and add a remote if off-device backup is desired.

## Start here next session

Ask Codex to read `AGENTS.md` and `docs/HANDOFF.md`, then inspect the current Git status before making changes.

Suggested prompt:

```text
Continue BenchPilot from AGENTS.md and docs/HANDOFF.md. First run the app and help me review the new onboarding screen before changing code.
```
