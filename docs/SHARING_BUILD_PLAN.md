# Build Plan: Sharing a Sticker (M8)

| | |
|---|---|
| **Builds** | [FDD v1.7](FDD.md) §6.14 and [TDD v0.11](TDD.md) §6.10, §7.14, §9.10, milestone M8 |
| **Run by** | One orchestrator session of Claude Code, started in the repository root, which hands tasks to the repo's agents in `.claude/agents/` |
| **Machine** | Needs a desktop browser, an iPhone simulator, an Android emulator, and a container runtime |
| **Scope** | Every Must (FR-14.1 to FR-14.10, FR-14.12) and the Should (FR-14.13). **Not built:** FR-14.11, FR-14.14. |

To start: open Claude Code in the repo and say **"Run docs/SHARING_BUILD_PLAN.md"**.

## 1. Roles

| Role | Agent | Does |
|---|---|---|
| **Orchestrator** | The main session | Runs the phases in order, writes the contract (phase 1), hands out tasks, runs every gate itself, keeps `SWARM_STATE.md` (gitignored) up to date, and writes the final report. Never accepts an agent's "tests pass" without running the gate. |
| **Implementer** | `implementer` | One task each. Changes only the files its task owns (§4). Runs its own targeted tests. |
| **Device tester** | `general-purpose` | One per platform in phase 5. Drives the real browser, simulator, or emulator, and returns evidence files. Changes no code. |
| **Verifier** | `verifier` | Read-only audit against the FDD and TDD in phase 6. |
| **Security reviewer** | `security-reviewer` | Read-only audit in phase 6: leaks, and the privacy rules of BR-28 and BR-29. |

Rules for every agent:

- Read the FDD and TDD sections named in the task before writing anything. The TDD is the specification. If the code and the TDD disagree, stop and report it to the orchestrator: don't pick one silently.
- Synthetic data only: children "Jane Doe" and "John Doe", hosts `example.com`. No real names, addresses, or hosts in code, tests, or evidence.
- Agents in the same phase run in parallel in one working tree. Their file sets don't overlap, and during a phase each agent runs only its own tests, not the whole build, so one agent's half-written file can't fail another's run.
- Git: all work happens on the branch `feat/sticker-sharing`. Agents never commit. The orchestrator commits once per green phase, and does not push or open a pull request unless the user has asked for it in this run.

## 2. Phase 0: Preflight (orchestrator)

Stop and tell the user if any check fails. Don't work around a missing tool.

| Check | Command | Needed for |
|---|---|---|
| Clean tree on `main`, then branch | `git status`, `git switch -c feat/sticker-sharing` | Everything |
| Docs are the right versions | `docs/FDD.md` says 1.7, `docs/TDD.md` says 0.11 | Everything |
| Container runtime | `docker info`. With Colima, export `DOCKER_HOST=unix://$HOME/.colima/default/docker.sock` and `TESTCONTAINERS_DOCKER_SOCKET_OVERRIDE=/var/run/docker.sock` for every Gradle command. | Backend integration tests, the compose stack |
| Baseline is green | `cd backend && ./gradlew cleanTest check`, then confirm `skipped="0"` in `build/test-results/test/TEST-*.xml`. `cd frontend && npm ci && npm run typecheck && npm run lint && npm run test`. | Knowing later failures are ours |
| iPhone simulator | `xcrun simctl list devices available` shows an iPhone on iOS 17 or later. Boot one: `xcrun simctl boot "<name>"`. | Phase 5 |
| Android emulator | `adb devices` shows an emulator with Chrome, API 33 or later | Phase 5 |
| A way to tap on each device | Probe what this machine has, in this order: computer-use tools, Appium, `idb` (iOS), `adb shell input` (Android). Write the answer in `SWARM_STATE.md`. | Phase 5 |

Wrap every long Gradle and Playwright run in `caffeinate -i -s` so the Mac doesn't sleep mid-run.

## 3. Phase 1: Contract (orchestrator, alone)

Small shared pieces that every later task compiles against. Done by the orchestrator so that no two agents invent them differently.

1. `frontend/src/api/openapi.json`: add `childSharingEnabled: boolean` to `BootstrapDto` and `SettingsDto` (required), and to `SettingsUpdateRequest` (optional). Run `npm run gen:api`.
2. `frontend/src/share/types.ts`: the `StickerPictureInput` type exactly as TDD §9.10 lists it (`designName`, `artworkKey`, `earnedForName`, `earnedForIconKey`, `chartDate`), and nothing else.
3. `frontend/src/share/index.ts`: exported signatures with bodies that throw "not implemented": `layoutStickerPicture`, `drawStickerPicture`, `canShareFiles`, `shareSticker`, `useStickerPicture`, `ShareButton`, `longDate`, and `pictureInputFromBookSticker`.
4. Write the table in §4 into `SWARM_STATE.md` as the ownership record.

**Gate:** `npm run typecheck` passes. Commit.

## 4. Phases 2 and 3: Build

### Phase 2 (three implementers in parallel)

| Task | Owns (may change only these) | Builds | TDD | Own tests to run |
|---|---|---|---|---|
| **B1** Backend switch | `backend/src/main/resources/db/migration/V8__sticker_sharing.sql`, `backend/src/main/kotlin/com/stickerbank/family/**`, `backend/src/main/kotlin/com/stickerbank/common/SecurityHeadersFilter.kt`, matching files under `backend/src/test/**` | The `V8` column. `childSharingEnabled` in bootstrap and settings. `PUT` keeps the stored value when the field is absent. `web-share=(self)` in `Permissions-Policy`. Integration tests: `V8` over a V7 database with data, the round trip, the absent field, parent session required, the header. | §6.10, §7.14, §8.2, §11.2, §13 | `./gradlew cleanTest test --tests '*family*' --tests '*SecurityHeaders*'`, with `skipped="0"` |
| **F1** Share module | `frontend/src/share/**` except `types.ts` | The pure layout, the canvas painter, font and image loading, the file name slug, `canShareFiles`, `shareSticker` (share, save, and the three outcomes), `useStickerPicture` (render when opened), `ShareButton` (both modes, both platform icons, spinner, tap guard), `longDate` moved in with a no-weekday option. Unit tests as listed in TDD §13. | §9.10, §13, I-40 to I-49 | `npx vitest run src/share` |
| **F2** Settings and mock API | `frontend/src/parent/settings/**`, `frontend/src/mocks/**`, `frontend/src/api/hooks/parentSession.ts` (where `useUpdateSettings` lives) | The "Children can share stickers" toggle, saving it, invalidating `['bootstrap']`. `childSharingEnabled` in the fake API's bootstrap and settings, default on, with `PUT` semantics matching B1. Tests for the toggle. | §9.10 "Settings" and "Mock mode" | `npx vitest run src/parent/settings src/mocks` |

**Gate (orchestrator):** `cd backend && ./gradlew cleanTest check` with `skipped="0"`, and `cd frontend && npm run typecheck && npm run lint && npm run test`. Fix loop: send each failure back to the task that owns the file. Commit when green.

### Phase 3 (three implementers in parallel)

| Task | Owns | Builds | TDD | Own tests to run |
|---|---|---|---|---|
| **F3** Sticker Book | `frontend/src/child/book/**` | The Share button in the opened sticker's sheet body, under the "Earned on" line, at least 24 px above the footer. Shown when `bootstrap.childSharingEnabled === true` or a parent session is open; a missing field counts as off. Uses `longDate` from `share/`. Tests: hidden, shown, shown for a parent, every status gets the button. | §9.10 "The button", "When it is shown" | `npx vitest run src/child/book` |
| **F4** Parent rows (Should) | `frontend/src/parent/history/**`, `frontend/src/parent/chores/**` | A small share icon button on rows that show a claimed sticker. None on an unclaimed one. Tests for both. | §9.10 "When it is shown" | `npx vitest run src/parent/history src/parent/chores` |
| **E1** End-to-end | `frontend/e2e/sharing.spec.ts`, and additions to `frontend/e2e/helpers.ts` | The Playwright spec from TDD §13: a stubbed `navigator.share` that keeps the file (1080 × 1080 PNG, expected name, no `title`, `text`, or `url`); the download path without the stub; a parent turns sharing off and the button goes; one screenshot comparison of the decoded picture per profile. | §13 | `npx playwright test sharing` (mock mode) |

**Gate (orchestrator):** the phase 2 gate again, plus `npm run build` and the whole `npm run e2e` in mock mode. Commit when green.

## 5. Phase 4: Integration (orchestrator)

1. Start the real stack: `docker compose up --build -d` (reads `.env`; copy `env.example` if there is none). Wait for health.
2. Fetch the API contract from the running server (`/api/openapi.json`) and diff it against `frontend/src/api/openapi.json`. Any difference is a defect for B1 or the contract.
3. Run the whole end-to-end suite against compose: `E2E_TARGET=compose npm run e2e`.
4. Seed demo data for phase 5 through the app's own API or the demo seeder: one child with at least five book stickers that cover a routine sticker, a chore sticker, a Used sticker, a Pending sticker, a 40-character design name, and a 60-character routine name.

**Gate:** everything green against the real stack. Leave the stack running for phase 5.

## 6. Phase 5: Device testing (three device testers in parallel)

Each tester gets the stack's address, the seeded child, the test list below, and an evidence folder: `test-evidence/sharing/<platform>/` (add `test-evidence/` to `.gitignore`). Each returns a table of test, pass or fail, and evidence file, plus every saved picture.

How each platform reaches the stack. `navigator.share` only exists on a secure origin, and `localhost` counts as one:

| Platform | Address | How to drive it | How to capture evidence |
|---|---|---|---|
| **Desktop browser** | `http://localhost:8080` | The browser tools on the machine | Screenshots, and the downloaded file |
| **iPhone simulator** (Safari) | `http://localhost:8080` (the simulator shares the Mac's network). Open with `xcrun simctl openurl booted <url>`. | The tap driver found in phase 0 | `xcrun simctl io booted screenshot <file>`. After "Save Image" in the share sheet, the picture is under the simulator's `data/Media/DCIM/`. |
| **Android emulator** (Chrome) | Run `adb reverse tcp:8080 tcp:8080`, then `http://localhost:8080`. Don't use `10.0.2.2`: it isn't a secure origin, and the Share button would fall back to Save. | `adb shell input tap`, or Chrome's remote debugging (`adb forward tcp:9222 localabstract:chrome_devtools_remote`) | `adb exec-out screencap -p > <file>`. Share to an app on the emulator that keeps the file (Photos, Files, or Drive) and `adb pull` it. |

Tests, on every platform unless marked:

| # | Test | Passes when | FDD |
|---|---|---|---|
| D-1 | Open a sticker in the Sticker Book | The Share button is there with the platform's own icon and the word "Share", clear of Close | FR-14.1 |
| D-2 | Tap Share once (phone platforms) | The system share sheet opens with a picture preview. No extra screen, no error. | FR-14.2 |
| D-3 | Complete the share to an app on the device, and retrieve the picture | A 1080 × 1080 PNG showing the artwork, the name, "Earned for …" with its icon, the date, and the Sticker Bank mark. The right font (Andika, not a system fallback). No link or text came with it. | FR-14.5, FR-14.6, BR-28 |
| D-4 | Read the retrieved picture for what must not be there | No child name or avatar, no status mark, no prize, no host name | BR-28 |
| D-5 | Dismiss the share sheet | Back on the same opened sticker, no message | FR-14.8 |
| D-6 | Share the Used sticker and the Pending sticker | Full color, no "used" or "waiting" mark. Afterward the status and the counts in the book are unchanged. | FR-14.3 to FR-14.5, BR-27 |
| D-7 | Share the chore sticker | "Earned for" shows the chore's name and icon | FR-14.5 |
| D-8 | Share the stickers with the 40-character and 60-character names | Nothing is cut off or overlapping | FR-14.6 |
| D-9 | Desktop browser without file sharing (use Firefox if installed, or the save path) | The button says "Save" with a down arrow, the PNG is downloaded, the toast says "Picture saved!" | FR-14.9 |
| D-10 | In Parent Mode on one device, turn off "Children can share stickers" | Within about 30 seconds the button is gone on the **other** devices' Child Mode, and still there in Parent Mode | FR-14.12, FR-14.13 |
| D-11 | Parent → History and Parent → Chores | A share icon on rows with a claimed sticker, and it makes the same picture | FR-14.13 |
| D-12 | Tap Share twice quickly | One share sheet, no error toast | TDD §9.10 |
| D-13 | **OQ-8:** look at the retrieved picture at full size on the phone screen | Report, with the screenshot: is the 2× artwork sharp enough? This is a judgment for the user, so report what is seen and don't decide. | FR-14.6, OQ-8 |

Known limits to report, not to hide: a simulator and an emulator have no WhatsApp and only a limited Messages app, so D-3 proves the hand-over and the file, not delivery in a real chat. The TDD's manual test on real phones (§13) stays open after this plan. Installing the PWA to the home screen is also outside what the emulators can show reliably.

**Gate:** D-1 to D-12 pass on every platform they apply to. A failure goes back to the owning task from §4 as a defect, then the affected tests run again.

## 7. Phase 6: Review (verifier and security reviewer in parallel)

| Agent | Checks |
|---|---|
| `verifier` | Every FR-14.x in scope and BR-27 to BR-30 against the code, using TDD §15 as the map. The gates of phase 4, run again from clean. That FR-14.11 and FR-14.14 were **not** built. That no share endpoint, table, or log line exists. |
| `security-reviewer` | No secrets or real names in the diff or in `test-evidence/`. `navigator.share` is called with `files` only, everywhere. `StickerPictureInput` has no child, status, or prize field. The file name comes from the design name only. The `Permissions-Policy` header. No new third-party script or network call. |

Fix loop: defects go back to the owning task, then both reviews run again on the changed files. At most three rounds, then stop and report what is left.

## 8. Done

The orchestrator reports to the user:

- The gate results, with test counts and `skipped="0"` for the backend.
- The device table from phase 5, with the evidence folder.
- **OQ-8**, with the pictures, for the user to answer.
- What is still open: real-phone testing with real chat apps, and anything a tester could not do on an emulator.
- Any place the build had to differ from the TDD, so the TDD can be corrected.

Then stop. Merging, pushing, and the TDD update for OQ-8 are the user's call.
