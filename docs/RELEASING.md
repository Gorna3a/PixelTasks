# Releasing PixelTasks

This document describes the production release process for PixelTasks (Android + Windows + Linux).

## Version source of truth / files to keep in sync

Current release baseline: **0.1.0** (Android versionCode **1000**).

When bumping the version, update these files to the same semver version:

- `package.json` -> `version`
- `src-tauri/tauri.conf.json` -> `version` (Tauri app version / updater version)
- `src-tauri/Cargo.toml` -> `[package].version`
- `src-tauri/gen/android/app/tauri.properties` -> `tauri.android.versionName`

Android version code (must increase every Android release):

- `src-tauri/gen/android/app/tauri.properties` -> `tauri.android.versionCode`

Check sync before tagging:

```bash
npm run version:check
```

## Versioning rules

- Use semantic versioning: `MAJOR.MINOR.PATCH`.
- Never reuse an Android `versionCode`.
- `versionCode` must increase monotonically for every Android release (even hotfixes).
- Keep `versionName` / app version / git tag aligned (tag `vX.Y.Z`).
- Do not silently change the released version during unrelated work.

Recommended `versionCode` scheme (simple, monotonic):
- `MAJOR * 1000000 + MINOR * 1000 + PATCH` (example: `0.1.0` -> `1000`, `0.2.0` -> `2000`, `0.2.1` -> `2001`)
- This is compatible with the current baseline (`1000`).

## Local pre-release checks

```bash
npm ci
npm run version:check
npm run typecheck
npm run test
npm run build
```

Desktop (when toolchain is installed):

```bash
npm run tauri build
```

Android (when Android toolchain is installed):

```bash
npm run tauri android build -- --apk --target aarch64
```

Verify signed APK:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\build-tools\36.0.0\apksigner.bat" verify --verbose --print-certs "src-tauri\gen\android\app\build\outputs\apk\universal\release\app-universal-release.apk"
```

## Android signing (release)

**Permanent key (do not replace):**
- Keystore (local, outside repo): `C:\Users\PC\PixelTasks-Secrets\pixeltasks-release.jks`
- Alias: `pixeltasks-release`
- Local Gradle config (ignored): `src-tauri/gen/android/keystore.properties`

Do **not** commit the keystore or `keystore.properties`. Do **not** print passwords.

Current release certificate SHA-256 fingerprint (trust reference):
`9fbaf44f0022a48b2c3707ccc7b4ab0c04ac4da4bc9b51df342cfec1001672a9`

## Desktop updater signing (Tauri updater)

Desktop updater uses a **separate** Tauri updater key (not the Android keystore).

- Private key (local, outside repo): `C:\Users\PC\PixelTasks-Secrets\pixeltasks-updater.key`
- Public key: configured in `src-tauri/tauri.conf.json` (`plugins.updater.pubkey`)
- Private key must never be committed.

To generate a new updater keypair (only if one does not exist):

```powershell
npm run tauri signer generate -- --ci -w "$env:USERPROFILE\PixelTasks-Secrets\pixeltasks-updater.key"
```

Then copy the **public key** into `src-tauri/tauri.conf.json` (`plugins.updater.pubkey`). Keep the private key outside Git.

## GitHub Actions release automation

Triggers:
- `push` tag matching `v*` (**Stage 1**: build + validate + create/upload **draft** release; **no publish**)
- `workflow_dispatch` (manual action):
  - `mode=validate` (manual build/validation run, no release/publish)
  - `mode=publish` + `release_tag` (manual **Stage 2** publish of an existing draft release)

### Stage 1 ? Prepare draft (tag `v*` push)

Pushing a version tag (for example `v0.1.0`) prepares a draft release but does **not** make it public.

The workflow:
1. Validates tag/version consistency (`package.json`, `tauri.conf.json`, `Cargo.toml`, Android `tauri.properties`) and versionCode continuity checks.
2. Builds Android ARM64 release APK and verifies signature.
3. Builds Windows/Linux desktop artifacts with Tauri signing.
4. Creates a **draft** GitHub Release for the tag (if one does not already exist).
5. Generates/validates `latest.json` (updater metadata) and validates required versioned updater artifacts/signatures.
6. Resolves the tag to its underlying commit SHA (annotated tags dereferenced) and verifies it matches the workflow build SHA (`GITHUB_SHA`), then creates `PixelTasks-release-metadata.json`.
7. Uploads build artifacts (including stable download aliases and release metadata) to the draft release.

**Important:** pushing a tag alone never publishes a release. The draft remains unpublished for human review.

### Stage 2 ? Publish draft (manual `workflow_dispatch`, `mode=publish`)

Publishing is a separate explicit action.

Steps:
1. Review the draft release and assets in GitHub Releases.
2. GitHub -> Actions -> **Release** workflow -> **Run workflow**.
3. Select `mode`: `publish`.
4. Enter `release_tag` (exact tag, e.g. `v0.1.0`).
5. Run the workflow.

The publish job:
- Requires an explicit `release_tag` input (`vX.Y.Z` format).
- Locates the existing GitHub release for that exact tag.
- Refuses to publish if no matching release exists, if it is not a draft, or if it is already published.
- Revalidates version/tag agreement (`latest.json` version matches tag version).
- Revalidates required versioned updater artifacts, signatures, and `latest.json` references.
- Requires `PixelTasks-release-metadata.json` and validates its tag/version/source commit SHA.
- Resolves the current Git tag to its underlying commit SHA (annotated tags dereferenced) and refuses to publish if it differs from the recorded build commit SHA.
- Revalidates all six stable download alias assets (exact filenames).
- Publishes only that matching draft release.

It does **not** create a new release, upload build artifacts, or build anything.

### Manual validation run (`workflow_dispatch`, `mode=validate`)

Use this for manual build/signing validation on a branch (no release publishing). It does **not** test the complete tag-release path.

Steps:
1. GitHub -> Actions -> **Release** workflow.
2. Click **Run workflow**.
3. Select `mode`: `validate` (default).
4. Select branch `main` (or the branch to validate).
5. Run the workflow.

What it does:
- Validates version consistency (`npm run version:check` / version file alignment).
- Builds Android ARM64 release APK using the configured signing secrets.
- Verifies APK signature with `apksigner`.
- Builds Windows and Linux desktop bundles with Tauri signing.
- Collects desktop bundles and updater `.sig` artifacts (Tauri v2 standard updater mode: signed installer artifacts).
- Uploads downloadable workflow artifacts for inspection (no GitHub Release).

What it does **not** do (release jobs are tag-only for draft preparation; publish is manual-only):
- No draft GitHub Release creation.
- No GitHub Release asset upload.
- No `latest.json` generation/upload for a release.
- No stable download alias generation/upload (`PixelTasks-Windows-x64-*`, `PixelTasks-Linux-*`, `PixelTasks-Android-arm64.apk`).
- No publish.
- No tag creation.

Download artifacts from the workflow run page:
- `android-apk` (signed APK)
- `desktop-windows` (MSI + NSIS installers and updater signatures: `.msi`, `.msi.sig`, `*-setup.exe`, `*-setup.exe.sig`)
- `desktop-linux` (AppImage/deb/rpm + AppImage updater signature: `.AppImage`, `.AppImage.sig`, `.deb`, `.rpm`, and their `.sig` files)

## Required GitHub repository secrets

Configure in GitHub: **Settings -> Secrets and variables -> Actions**

### Android signing (existing release keystore)
- `ANDROID_KEYSTORE_BASE64` = base64-encoded contents of `pixeltasks-release.jks`
- `ANDROID_KEYSTORE_PASSWORD` = keystore password
- `ANDROID_KEY_ALIAS` = `pixeltasks-release`
- `ANDROID_KEY_PASSWORD` = key password

### Tauri desktop updater signing
- `TAURI_SIGNING_PRIVATE_KEY` = contents of `pixeltasks-updater.key` (or private key text)
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` = private key password (empty string/secret if no password; still define as needed)

> Never commit secrets. Never paste secrets into issues/PRs/logs.

### How to create `ANDROID_KEYSTORE_BASE64` (PowerShell, local)

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\Users\PC\PixelTasks-Secrets\pixeltasks-release.jks")) | Set-Clipboard
```

Paste the clipboard value into the `ANDROID_KEYSTORE_BASE64` GitHub secret, then clear clipboard.

## Release procedure (two-stage: draft preparation + manual publish)

1. Bump versions and Android `versionCode` in the files listed above.
2. Update changelog/release notes (GitHub release notes can be auto/generated and edited).
3. Run local checks (`npm run version:check`, typecheck, tests, build).
4. Commit the release prep (no secrets).
5. Create and push tag:
   ```bash
   git tag vX.Y.Z
   git push origin vX.Y.Z
   ```
6. Watch the GitHub Actions `Release` workflow (tag push run). It builds, validates, creates/uploads a **draft** release, then stops (it does **not** publish).
7. Review the draft release in GitHub Releases: verify assets (Android APK, desktop bundles, stable download aliases, updater signatures/metadata, `latest.json`) and release notes.
8. Manually publish the draft: Actions -> **Release** -> Run workflow -> `mode=publish`, `release_tag=vX.Y.Z`.
9. Confirm the workflow revalidated assets and published the matching draft release.
10. Test in-app updater on a real device/desktop install after publication.

## Release asset naming (expected)

Versioned assets (used by updater/signing/validation):
- Android: `PixelTasks-Android-arm64-vX.Y.Z.apk`
- Windows installers (distribution assets): `PixelTasks_X.Y.Z_x64_en-US.msi`, `PixelTasks_X.Y.Z_x64-setup.exe`
- Windows updater (Tauri v2 standard mode, `createUpdaterArtifacts: true`): `PixelTasks_X.Y.Z_x64-setup.exe` + `PixelTasks_X.Y.Z_x64-setup.exe.sig` (NSIS is the automatic-update target; matches passive install mode). MSI remains a normal installer asset.
- Linux distribution assets: `PixelTasks_X.Y.Z_amd64.AppImage`, `PixelTasks_X.Y.Z_amd64.deb`, `PixelTasks-X.Y.Z-1.x86_64.rpm`
- Linux updater (Tauri v2 standard mode, `createUpdaterArtifacts: true`): `PixelTasks_X.Y.Z_amd64.AppImage` + `PixelTasks_X.Y.Z_amd64.AppImage.sig`
- Updater metadata: `latest.json` (generated/validated during tag release flow if missing; manual validation may not include `latest.json`)
- Release integrity metadata: `PixelTasks-release-metadata.json` (tag/version/source commit SHA binding; required before manual publish)

Stable-named convenience copies (uploaded alongside versioned assets for README / direct-download links; not used by updater metadata):
- `PixelTasks-Windows-x64-setup.exe`
- `PixelTasks-Windows-x64.msi`
- `PixelTasks-Linux-amd64.AppImage`
- `PixelTasks-Linux-amd64.deb`
- `PixelTasks-Linux-x86_64.rpm`
- `PixelTasks-Android-arm64.apk`

## Update system behavior

### Android (custom in-app flow)
- Checks GitHub latest stable release (`/releases/latest`).
- Ignores drafts/prereleases by API behavior.
- Selects the ARM64 APK asset.
- Downloads APK to app cache with progress.
- Launches Android package installer (user confirmation required).
- If "Install unknown apps" permission is needed, user must allow it for PixelTasks.

### Desktop (Tauri updater plugin)
- Uses Tauri updater with GitHub `latest.json` endpoint.
- Verifies signatures using configured public key.
- Downloads/installs supported update artifacts and relaunches. `latest.json` must point to real signed updater artifacts (`windows-x86_64` NSIS `.exe` + `.sig`, `linux-x86_64` AppImage + `.sig`).

## Troubleshooting

- **Version mismatch in CI:** run `npm run version:check` and align all version files + tag.
- **Android signing failure:** verify GitHub secrets names/values and that base64 is the full keystore.
- **Updater says no update:** ensure release is published (not draft), tag is `vX.Y.Z`, and `latest.json` exists and points to the correct updater assets.
- **Updater signature error:** desktop artifacts must be signed with the matching private key for the configured public key.
- **Android install blocked:** enable "Install unknown apps" for PixelTasks in Android settings.
- **Different signing cert (Android):** updates will fail to install over an app signed with a different key. Keep the same release keystore.

## Safe recovery from a failed release

- If the Stage 1 tag workflow fails, the release may be missing or remain an unpublished draft; fix the issue and rerun/re-tag carefully.
- If the Stage 2 manual publish workflow fails, the draft release remains unpublished; fix the issue and rerun the publish workflow for the same tag after review.
- Do **not** reuse a version tag for different binaries. Bump patch version instead.
- Do **not** reuse/increment-down Android `versionCode`.
- Never replace the Android release keystore.
