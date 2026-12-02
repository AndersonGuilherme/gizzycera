# Plan — app persistence, keys, versions and update notice

Spec: `docs/superpowers/specs/2026-12-01-app-persistence-updates-design.md`. TDD on every task; `npm run verify` in
`studio/` (and `core/` for task 6). Commit by path only. Never push, tag or publish.

1. **Setup resumes** — `JsonAppConfig` schema `setupStep` (int ≥0, `.catch(0)`, default 0); `AppConfig.setupStep`;
   `SettingsService.setupStep(step)`; `Settings.setupStep`; channel `settings.setupStep` (contract, schema, handler,
   GizzyApi, preload, `useSettings`); `renderer/setup/wizardStep.ts` (`resumeStep`); `FirstRunWizard` starts there and
   saves each move. Tests first: restart on the same store answers the step; v0.1.0 file reads 0; clamp.
2. **Typed keys are saved** — `useAccounts` holds drafts (`setDraft`, `savePending`); `renderer/setup/keyDrafts.ts`
   (pure: pending list, `accountsDone` with drafts, paste-into-empty rule); `KeyRow` uses them; wizard moves and
   Settings close call `savePending`. Tests on the pure parts.
3. **Cipher honesty** — `SafeStorageCipher` takes the safeStorage object + platform; `basic_text` on Linux = unavailable.
4. **Key migration once** — `KeyService.adoptFileKeys()` with a `KeyMarker` port (`FileMarker` adapter, userData
   `keys-adopted`); called at start after ready. Tests: adopts once, keeps the file, never re-adopts a removed key,
   skips without keychain.
5. **Versions** — `studio/package.json` + lock, `core/package.json` + lock → 0.2.0; `gizzy version`; `CHANGELOG.md`.
6. **Update notice** — `main/services/versions.ts` (semver compare), `UpdateService` (once per run), `GitHubReleaseFeed`
   adapter (fetch injected, 5 s timeout, generic UA, asset by platform, URL allow-list), channels `app.version`,
   `app.update`, `app.openUpdate`; `UpdateBanner` + `useUpdate` (Lembrar depois = session); version in Settings and
   wizard. Tests: compare, feed parsing/failures silent, once per run, URL allow-list.
7. **Release** — `studio/scripts/releaseNotes.ts` (+ test) and `release.yml` `body_path`; `docs/release.md`.
8. **Verify** — studio + core verify, `electron-forge package` if feasible, ledger, report.
