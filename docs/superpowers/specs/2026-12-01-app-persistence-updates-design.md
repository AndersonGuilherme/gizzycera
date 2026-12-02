# Gizzycera app: setup that stays, keys that stay, versions and update notice — design

Date: 2026-12-01 · Status: Accepted · Scope: `studio/` (and core's version)

## The report

> Toda vez que eu abro o app, eu preciso reinstalar tudo novamente, ele não está mantendo a instalação.
> Quando eu abro o app eu não fico sabendo se houve atualização [...] Crie versões e avise que precisa atualizar.
> Minhas chaves não estão sendo mantidas.

## Root cause (evidence first)

The person runs the Windows build (v0.1.0, Squirrel, installed 2026-11-28 01:37 from
`gizzycera-windows-x64-setup.exe`). Read-only look at the disk:

| Place | What is there |
|---|---|
| `%LOCALAPPDATA%\gizzycera\app-0.1.0` | the program; nothing written in it after install (no file newer than the install) |
| `%APPDATA%\gizzycera` (userData) | Chromium caches and **`studio.json`**, written 2026-12-01 23:10, with `"firstRunDone": false`, `projectsFolder` set, text provider changed to `gemini` |
| `%APPDATA%\gizzycera\keys.json` | **absent**: no key was ever saved |
| `%USERPROFILE%\.config\gizzycera` | absent: no `gizzycera.config.json`, no key file |
| `%USERPROFILE%\.cache\gizzycera` | absent: no voice model download ever started |
| `%USERPROFILE%\Gizzycera\projetos` | created 2026-12-01 23:07 (the projects step of that session) |

So the stores do persist (the userData path is stable: `gizzycera` in `%APPDATA%`, outside the Squirrel `app-<version>`
folder; `studio.json` kept the folder and the provider). What does not persist is **the setup's progress**:

1. **All-or-nothing wizard.** `Root` shows `FirstRunWizard` while `firstRunDone` is false, and only "Concluir" on the
   last step (6/6) sets it. The wizard's step is React state (`useState(0)`). Closing the app anywhere before
   "Concluir" (the session above ended at 23:10:34, ~30 s after the Accounts step's provider change) makes the next
   launch start the whole wizard again at step 1 — language, folder, GPU, voice models, accounts — which is exactly
   "preciso reinstalar tudo toda vez".
2. **A typed key is thrown away.** `KeyRow`'s field is local state and is saved only by its own "Salvar" button (or
   Enter). The wizard's "Pular por agora"/"Continuar" and closing the window discard it with no warning; the Accounts
   step even offers "Pular por agora" while a key is typed. That matches `keys.json` never being written.
3. (Linux) `SafeStorageCipher.available()` trusts `isEncryptionAvailable()`; with no secret store Electron's
   `basic_text` backend "encrypts" with a hard-coded password. Such a key must count as *not* protected.

Ruled out with evidence: Squirrel replacing app folders (nothing of ours is written there; Whisper, the ONNX Runtime
copy and the config are in userData / `~/.config/gizzycera`; models in `~/.cache/gizzycera`), userData renaming (the
Windows build has always been `gizzycera`; the `giz-estudio` → `gizzycera` copy already exists in
`formerUserData.ts`), cwd-relative markers (none: `studio.json` is in userData), read-only resources (core's writable
files are redirected by `coreEnvironmentOf`).

## Fixes

### 1. The setup resumes where the person stopped
- `studio.json` gains `setupStep` (an integer, default 0; a v0.1.0 file without it reads as 0, a broken value as 0).
- New channel `settings.setupStep {step}` saves it; `Settings.setupStep` carries it to the window.
- The wizard opens at the saved step (clamped to the panel count, and never beyond the first required step not yet
  done) and saves the step on every move. Done steps already show as done (folder chosen, model on disk, key saved).
- Tests reproduce the bug first: a service restarted on the same `studio.json` after the person left at step 4 must
  answer `setupStep: 4`.

### 2. Keys persist, encrypted
- Store: the existing `keys.json` in userData (`JsonKeyVault`), each value sealed by Electron `safeStorage` (DPAPI on
  Windows, Keychain on macOS, libsecret/kwallet on Linux), written to a unique 600 draft and renamed (atomic).
- **Why a JSON file and not SQLite:** six short secrets and one small settings object; whole-file atomic rename is
  already crash-safe, has no native module, no schema migration and no lock files; `node:sqlite` would add an
  experimental API to the main process for no gain. The same reasoning keeps `studio.json`.
- The key field's text is held by the Accounts state, not the row: moving in the wizard (Continuar/Pular/Voltar/
  Concluir) or leaving Settings saves every typed key first; a pasted key into an empty field is saved at once.
  The Accounts step counts as done while a key is typed (it will be saved), so it says "Continuar".
- `SafeStorageCipher` treats Linux `basic_text` as unavailable.
- **No keychain:** unchanged ruling S2 — the key goes to the CLI's `~/.config/gizzycera/<service>.key` (mode 600) and the
  Accounts panel shows the warning that it is a plain file readable by this user only. Never silent.
- **Migration once:** at start, with a keychain, a key that exists only as a CLI file is sealed into the vault (the
  file stays: the `gizzy` CLI reads it). A marker `keys-adopted` in userData makes it run once, so a key removed in
  the Studio is not brought back. Old `keys.json` from `giz-estudio` is already copied by `formerUserData.ts`.
- **CLI agreement:** the CLI reads env vars then `~/.config/gizzycera/<service>.key`; the Studio reads the vault, then
  those files, and hands the key to core in memory (`singleKey`, `keyOf`). Keys are never logged, put in URLs or in
  error messages, never sent to the window.

### 3. Versions and update notice
- SemVer; this release is **0.2.0** (`studio/package.json`, `core/package.json`, `gizzy version`).
- `CHANGELOG.md` at the repository root, pt-BR, user-facing.
- The version shows in Settings (below the list) and in the wizard's header.
- At start the main process asks `https://api.github.com/repos/AndersonGuilherme/gizzycera/releases/latest`
  (no auth, `User-Agent: Gizzycera-App`, 5 s timeout, nothing about the person). Once per run (the promise is kept).
  Newer than `app.getVersion()` → the window shows "Nova versão X disponível — o que mudou: … [Baixar atualização]
  [Lembrar depois]". Offline, rate-limited, malformed, a draft or a prerelease → silent.
- "Baixar atualização" opens the platform's stable asset (`gizzycera-windows-x64-setup.exe`,
  `gizzycera-macos-arm64.dmg`, `gizzycera-linux-amd64.deb`) or the release page; only URLs under
  `https://github.com/AndersonGuilherme/gizzycera/` are opened.
- **Squirrel auto-update: not now.** `update.electronjs.org` needs signed macOS builds and replaces the app silently;
  the person asked to be *told*. The release already carries `RELEASES` + `.nupkg`, so `update-electron-app` can be
  added later without changing the release layout.

### Release procedure
`docs/release.md`: bump, CHANGELOG section, commit, tag `vX.Y.Z`, push the tag → `release.yml` builds every
installer into a **draft** release whose notes are the CHANGELOG section (`studio/scripts/releaseNotes.ts`); the person
reviews and publishes. Nothing is pushed or published by the agent.
