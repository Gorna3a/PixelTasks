# PixelTasks

PixelTasks is a local-first personal productivity workspace designed to help people organize tasks, projects, schedules, and their everyday lives.

It combines a retro 1980s computer aesthetic with a clean, practical interface: beige surfaces, phosphor-green accents, pixel-inspired typography, and straightforward workflows that stay focused on everyday planning.

> **Status:** Active local-first MVP. Core task/project/calendar flows are implemented. Desktop/mobile packaging is configured through Tauri 2; platform builds depend on local toolchains.

## Product vision

PixelTasks aims to be a calm, personal workspace for daily life planning �?" not just a task list. The goal is to keep tasks, projects, and schedule context in one place, with fast local interactions and a distinctive pixel-terminal identity.

## Main features

### Implemented
- **Task management:** create, edit, complete/restore, delete, filter, sort, and search tasks.
- **Projects:** create and manage projects, assign tasks to projects, and view project progress.
- **Kanban workflow:** task status flow (`todo`, `in_progress`, `done`) with project/task integration.
- **Calendar:** month/week/day views, due-date scheduling, and overdue/today/upcoming views.
- **Dashboard:** local summary panels for tasks, projects, and schedule context.
- **Themes:** light/dark theme toggle with persisted preference.
- **Local-first storage:** shared storage abstraction (`AppStorage`) with native Tauri Store on desktop/mobile and WebView localStorage fallback in browser/dev.
- **Storage migration:** one-way WebView-to-native migration path (preserves original WebView data; does not overwrite existing native data).
- **Responsive UI:** shared frontend for desktop and mobile layouts.

### Planned
- Better onboarding and empty states.
- Reminders/notifications.
- Data export/import and backup flows.
- Improved accessibility and keyboard workflows.
- Release signing/distribution pipeline and update strategy.
- Additional quality-of-life planning features.

## Screenshots

<!-- Add screenshots/GIFs here -->
- [ ] Dashboard (desktop)
- [ ] Tasks view
- [ ] Projects / Kanban view
- [ ] Calendar view
- [ ] Mobile layout

## Technology stack

- **App shell:** Tauri 2 (Rust)
- **Frontend:** React 19 + TypeScript
- **Build tool:** Vite 8
- **Styling:** Tailwind CSS 4
- **Icons:** Lucide React
- **Native persistence:** Tauri Store plugin (`@tauri-apps/plugin-store` / `tauri-plugin-store`)
- **Package manager:** npm

## Supported platforms

- **Windows** (Tauri desktop target; toolchain required)
- **Linux** (Tauri desktop target; toolchain required)
- **Android** (Tauri mobile target; Android SDK/NDK/JDK required)
- **Browser/dev mode** (frontend only; uses WebView/localStorage fallback behavior)

## Download PixelTasks

> **First release coming soon.** PixelTasks has not published a public GitHub Release yet, so the direct download links below will become active after the first official release is published.

Get the latest stable build from the Releases page (when available): **[Latest release](https://github.com/Gorna3a/PixelTasks/releases/latest)**

### Direct downloads (latest stable release)

These links use GitHub's permanent latest-release URL format (`/releases/latest/download/<asset-name>`). After the first public release, they will automatically serve the latest stable version (no README update needed).

| Platform | Package | Download | Notes |
| --- | --- | --- | --- |
| **Windows** | EXE installer (NSIS, x64) | [Download EXE](https://github.com/Gorna3a/PixelTasks/releases/latest/download/PixelTasks-Windows-x64-setup.exe) | Recommended NSIS installer for most Windows users. Also the Windows installer used by the desktop updater. |
| **Windows** | MSI installer (x64) | [Download MSI](https://github.com/Gorna3a/PixelTasks/releases/latest/download/PixelTasks-Windows-x64.msi) | Alternative Windows installer (manual install). |
| **Linux** | AppImage (amd64) | [Download AppImage](https://github.com/Gorna3a/PixelTasks/releases/latest/download/PixelTasks-Linux-amd64.AppImage) | Portable; make executable, then run. |
| **Linux** | DEB package (amd64) | [Download DEB](https://github.com/Gorna3a/PixelTasks/releases/latest/download/PixelTasks-Linux-amd64.deb) | For Debian/Ubuntu-based distros. |
| **Linux** | RPM package (x86_64) | [Download RPM](https://github.com/Gorna3a/PixelTasks/releases/latest/download/PixelTasks-Linux-x86_64.rpm) | For Fedora/RHEL/openSUSE-based distros. |
| **Android** | APK (ARM64) | [Download APK](https://github.com/Gorna3a/PixelTasks/releases/latest/download/PixelTasks-Android-arm64.apk) | For supported Android devices (ARM64). You may need to allow installs from your browser/file manager. |

**Installation notes**
- **Windows:** Download and run the EXE (recommended NSIS installer for most users) or the MSI (alternative installer). The EXE is also the installer artifact used by PixelTasks desktop updates. SmartScreen may warn on unfamiliar apps until trust is established.
- **Linux (AppImage):** After download, mark it executable (`chmod +x PixelTasks-Linux-amd64.AppImage`) and run it.
- **Linux (DEB/RPM):** Install with your distro package manager.
- **Android:** Install the APK and allow "Install unknown apps" for the source app if Android prompts you.

### Development builds (GitHub Actions)

If you want to test in-progress builds before a public release, use workflow artifacts from GitHub Actions (not stable release downloads):

**[Release workflow runs (development artifacts)](https://github.com/Gorna3a/PixelTasks/actions/workflows/release.yml)**

- Open a successful `Release` workflow run and download the `android-apk`, `desktop-windows`, or `desktop-linux` artifact.
- Development artifacts are for testing only and **may expire** after the retention period.
- This repository does **not** store release binaries in Git.

## Project structure

```text
pixel_tasks/
|-- public/                 # Static assets (fonts/icons)
|-- src/                    # Shared React frontend
|   |-- components/         # UI, layout, tasks, projects, calendar
|   |-- config/             # Navigation/dashboard config
|   |-- hooks/              # App state hooks (tasks/projects/theme/etc.)
|   |-- pages/              # Route pages
|   |-- services/           # Domain logic + storage adapters/migrations
|   |-- styles/             # Tokens/base styles
|   `-- types/              # Shared TypeScript types
|-- src-tauri/              # Tauri Rust shell + native config
|   |-- capabilities/       # Tauri permissions/capabilities
|   |-- icons/              # App icons
|   |-- src/                # Rust entrypoints
|   `-- tauri.conf.json     # Tauri configuration
|-- package.json
`-- README.md
```

## Installation and development

### Prerequisites

- Node.js 20+ (LTS recommended)
- npm
- Rust (via rustup) for Tauri desktop/mobile builds
- Platform-specific Tauri prerequisites: https://tauri.app/start/prerequisites/

### Install dependencies

```bash
npm install
```

### Run frontend (browser/dev)

```bash
npm run dev
```

Vite dev server: `http://localhost:1420`

### Quality checks

```bash
npm run typecheck
npm run test
npm run build
```

## Desktop development (Tauri)

### Windows requirements
- Rust (MSVC toolchain recommended)
- Visual Studio Build Tools (Desktop development with C++ + Windows SDK)
- WebView2 Runtime

### Linux requirements
- Rust + C/C++ toolchain
- Tauri/WebKitGTK system dependencies for your distro (see Tauri prerequisites)

### Commands

```bash
npm run tauri dev
npm run tauri build
```

## Android development (Tauri)

### Requirements
- JDK 17+
- Android Studio / Android SDK
- Android SDK Platform Tools + Build-Tools + Platform (API level compatible with project)
- Android NDK
- `JAVA_HOME`, `ANDROID_HOME` (or `ANDROID_SDK_ROOT`), `NDK_HOME` configured
- Rust Android targets installed (for example: `aarch64-linux-android`, `armv7-linux-androideabi`, `i686-linux-android`, `x86_64-linux-android`)

### Commands

```bash
npm run tauri android init
npm run tauri android dev
npm run tauri android build -- --apk --target aarch64
```

> Note: Release distribution requires proper APK/AAB signing and real-device testing. Debug-signed APKs are for local testing only.

## Storage and data notes

- PixelTasks is local-first; app data is stored locally.
- In Tauri runtimes, the app prefers native store (`pixeltasks.store.json`).
- In browser/dev mode, the app falls back to WebView/localStorage (`pixeltasks:*` keys).
- If native storage is unavailable, the app may fall back to WebView/in-memory storage depending on runtime.
- WebView-to-native migration copies existing data when native store is empty and marks migration complete; original WebView data is not deleted automatically.

## Current development status

- Core productivity flows (tasks/projects/calendar/theme) are implemented.
- Tauri 2 desktop/mobile configuration is present.
- Android project has been initialized in this repository/workspace and a local debug Android build has been produced during development.
- Automated checks currently include TypeScript typecheck, Node-based service tests, and frontend production build.
- Real-device QA and production signing/release packaging are still required before distribution.

## Roadmap

- [ ] Finalize release signing and Android distribution workflow
- [ ] Add export/import backup options
- [ ] Add reminders/notifications
- [ ] Improve accessibility and keyboard support
- [ ] Expand test coverage (UI/integration/e2e)
- [ ] Add updater/release channel strategy (desktop/mobile appropriate)

## Contributing

This project is currently in active personal development. If you open issues or PRs, please keep changes focused, describe the problem clearly, and avoid unrelated refactors.

## License

No license file has been added yet. All rights reserved by default until a license is chosen.
