import { invoke, isTauri } from "@tauri-apps/api/core";
import { getVersion } from "@tauri-apps/api/app";
import { appCacheDir, join } from "@tauri-apps/api/path";
import { download } from "@tauri-apps/plugin-upload";
import { openUrl } from "@tauri-apps/plugin-opener";
import { check as checkDesktopUpdate } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";

export type UpdatePlatform = "android" | "windows" | "linux" | "web" | "unknown";
export type UpdateStatus =
  | "idle"
  | "checking"
  | "up-to-date"
  | "available"
  | "downloading"
  | "installing"
  | "installed"
  | "error";

export interface ReleaseInfo {
  version: string;
  tagName: string;
  name: string;
  notes: string;
  publishedAt: string | null;
  htmlUrl: string;
  assetName: string | null;
  assetUrl: string | null;
  assetSize: number | null;
}

export interface UpdateProgress {
  downloaded: number;
  total: number;
}

const REPO_OWNER = "Gorna3a";
const REPO_NAME = "PixelTasks";
const RELEASES_LATEST_API = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`;
const RELEASES_PAGE = `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases`;
const EXPECTED_ANDROID_PACKAGE = "com.pixelcode.pixeltasks";
export const ANDROID_RELEASE_CERT_SHA256 =
  "9fbaf44f0022a48b2c3707ccc7b4ab0c04ac4da4bc9b51df342cfec1001672a9";

export function cleanVersion(v: string): string {
  return v.trim().replace(/^v/i, "");
}

export function compareSemver(a: string, b: string): number {
  const pa = cleanVersion(a).split(".").map((n) => Number.parseInt(n, 10) || 0);
  const pb = cleanVersion(b).split(".").map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

export function isNewerVersion(latest: string, current: string): boolean {
  return compareSemver(latest, current) > 0;
}

export async function getCurrentVersion(): Promise<string> {
  if (isTauri()) {
    try {
      return await getVersion();
    } catch {
      // fall through
    }
  }
  return "0.1.2";
}

export async function getRuntimePlatform(): Promise<UpdatePlatform> {
  if (!isTauri()) return "web";
  try {
    const p = await invoke<string>("get_app_platform");
    if (p === "android" || p === "windows" || p === "linux") return p;
  } catch {
    // fallback
  }
  if (/android/i.test(navigator.userAgent)) return "android";
  return "unknown";
}

function isTrustedReleaseAssetUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    const path = u.pathname;
    if (host === "github.com") {
      return path.startsWith(`/${REPO_OWNER}/${REPO_NAME}/releases/download/`);
    }
    if (host === "objects.githubusercontent.com") {
      // GitHub release asset redirects land here; keep path constrained to avoid arbitrary downloads.
      return path.includes(`/${REPO_OWNER}/${REPO_NAME}/`) || path.startsWith("/github-production-release-asset-");
    }
    return false;
  } catch {
    return false;
  }
}

function pickAndroidAsset(assets: any[]): any | null {
  const apkAssets = assets.filter((a) => {
    const name = String(a?.name ?? "");
    return /\.apk$/i.test(name);
  });
  if (apkAssets.length === 0) return null;

  const byPriority = [
    (n: string) => /android/i.test(n) && /arm64|aarch64/i.test(n) && /\.apk$/i.test(n),
    (n: string) => /arm64|aarch64/i.test(n) && /\.apk$/i.test(n),
    (n: string) => /android/i.test(n) && /\.apk$/i.test(n),
    (n: string) => /\.apk$/i.test(n),
  ];

  for (const match of byPriority) {
    const found = apkAssets.find((a) => match(String(a?.name ?? "")));
    if (found) return found;
  }
  return apkAssets[0] ?? null;
}

export async function fetchLatestRelease(): Promise<ReleaseInfo> {
  const res = await fetch(RELEASES_LATEST_API, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!res.ok) {
    throw new Error(`Could not check for updates (GitHub API ${res.status}).`);
  }
  const data = await res.json();
  if (data?.draft || data?.prerelease) {
    throw new Error("Latest release is not a stable release.");
  }
  const tagName = String(data?.tag_name ?? "");
  const version = cleanVersion(tagName);
  if (!version) throw new Error("Latest release has no version tag.");

  const assets = Array.isArray(data?.assets) ? data.assets : [];
  const androidAsset = pickAndroidAsset(assets);

  return {
    version,
    tagName,
    name: String(data?.name ?? tagName),
    notes: String(data?.body ?? "").trim(),
    publishedAt: data?.published_at ? String(data.published_at) : null,
    htmlUrl: String(data?.html_url ?? RELEASES_PAGE),
    assetName: androidAsset?.name ? String(androidAsset.name) : null,
    assetUrl: androidAsset?.browser_download_url ? String(androidAsset.browser_download_url) : null,
    assetSize: typeof androidAsset?.size === "number" ? androidAsset.size : null,
  };
}

export async function checkAndroidUpdate(currentVersion: string): Promise<{ release: ReleaseInfo; available: boolean }> {
  const release = await fetchLatestRelease();
  const available = isNewerVersion(release.version, currentVersion);
  return { release, available };
}

async function cleanupUpdateFile(path: string): Promise<void> {
  try {
    await invoke("cleanup_update_file", { path });
  } catch {
    // Best-effort cleanup only.
  }
}

async function getFileSize(path: string): Promise<number> {
  const size = await invoke<number>("get_file_size", { path });
  return typeof size === "number" && Number.isFinite(size) ? size : 0;
}

export async function downloadAndroidApk(
  release: ReleaseInfo,
  onProgress: (p: UpdateProgress) => void,
): Promise<string> {
  if (!release.assetUrl || !release.assetName) {
    throw new Error("No Android APK asset was found in the latest release.");
  }
  if (!isTrustedReleaseAssetUrl(release.assetUrl)) {
    throw new Error("Update asset URL is not a trusted GitHub release URL.");
  }
  if (!/\.apk$/i.test(release.assetName)) {
    throw new Error("Selected release asset is not an APK.");
  }

  const cacheDir = await appCacheDir();
  const safeName = release.assetName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const destination = await join(cacheDir, `pixeltasks-update-${release.version}-${safeName}`);

  let lastTotal = release.assetSize ?? 0;
  let lastDownloaded = 0;
  try {
    await download(release.assetUrl, destination, (event) => {
      const payload = event as unknown as { progressTotal?: number; progress?: number; total?: number };
      const downloaded = Number(payload.progressTotal ?? payload.progress ?? 0);
      const total = Number(payload.total ?? 0);
      if (Number.isFinite(downloaded) && downloaded >= 0) lastDownloaded = downloaded;
      if (Number.isFinite(total) && total > 0) lastTotal = total;
      onProgress({
        downloaded: Math.max(0, lastDownloaded),
        total: Math.max(0, lastTotal),
      });
    });
  } catch (error) {
    await cleanupUpdateFile(destination);
    throw error;
  }

  let actualSize = 0;
  try {
    actualSize = await getFileSize(destination);
  } catch {
    // Fall back to the downloaded byte count from progress events.
    actualSize = lastDownloaded;
  }

  if (actualSize <= 0) {
    await cleanupUpdateFile(destination);
    throw new Error("Downloaded APK is empty. Please try again.");
  }

  if (release.assetSize && actualSize !== release.assetSize) {
    await cleanupUpdateFile(destination);
    throw new Error(
      `Downloaded APK size mismatch (expected ${release.assetSize} bytes, got ${actualSize} bytes). Please try again.`,
    );
  }

  // Ensure the UI shows a completed bar even if progress callbacks were sparse.
  onProgress({ downloaded: actualSize, total: release.assetSize ?? lastTotal ?? actualSize });

  return destination;
}

export type AndroidInstallResult = "ok" | "permission_required" | "permission_required_no_settings";

export async function installAndroidApk(apkPath: string): Promise<AndroidInstallResult> {
  const result = await invoke<string>("install_android_apk", {
    apkPath,
    expectedPackageName: EXPECTED_ANDROID_PACKAGE,
    expectedSha256: ANDROID_RELEASE_CERT_SHA256,
  });
  if (result === "permission_required" || result === "permission_required_no_settings") return result;
  if (result !== "ok") {
    throw new Error(result || "Failed to launch installer.");
  }
  return "ok";
}

export async function openReleasePage(url?: string): Promise<void> {
  await openUrl(url || RELEASES_PAGE);
}

export type DesktopUpdate = Awaited<ReturnType<typeof checkDesktopUpdate>>;

export async function checkDesktopUpdateInfo(): Promise<DesktopUpdate> {
  return checkDesktopUpdate();
}

export async function downloadAndInstallDesktopUpdate(
  update: NonNullable<DesktopUpdate>,
  onProgress: (p: UpdateProgress) => void,
): Promise<void> {
  let downloaded = 0;
  let total = 0;
  await update.downloadAndInstall((event) => {
    switch (event.event) {
      case "Started":
        total = event.data.contentLength ?? 0;
        onProgress({ downloaded, total });
        break;
      case "Progress":
        downloaded += event.data.chunkLength;
        onProgress({ downloaded, total });
        break;
      case "Finished":
        onProgress({ downloaded: total || downloaded, total: total || downloaded });
        break;
    }
  });
}

export async function relaunchApp(): Promise<void> {
  await relaunch();
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i += 1;
  }
  return `${value.toFixed(value >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

export function getExpectedAndroidPackage(): string {
  return EXPECTED_ANDROID_PACKAGE;
}
