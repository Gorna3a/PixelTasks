import fs from "node:fs";

function readJson(path) {
  return JSON.parse(fs.readFileSync(path, "utf8"));
}

function readText(path) {
  return fs.readFileSync(path, "utf8");
}

function fail(msg) {
  console.error(`VERSION CHECK FAILED: ${msg}`);
  process.exitCode = 1;
}

const pkg = readJson("package.json");
const tauri = readJson("src-tauri/tauri.conf.json");
const cargo = readText("src-tauri/Cargo.toml");
const androidPropsPath = "src-tauri/gen/android/app/tauri.properties";
if (!fs.existsSync(androidPropsPath)) {
  console.error(`VERSION CHECK FAILED: Missing ${androidPropsPath}. This file must be committed (contains Android versionName/versionCode).`);
  process.exit(1);
}
const androidProps = readText(androidPropsPath);

const cargoVersion = cargo.match(/^version\s*=\s*"([^"]+)"/m)?.[1];
const androidName = androidProps.match(/^tauri\.android\.versionName=(.*)$/m)?.[1]?.trim();
const androidCodeRaw = androidProps.match(/^tauri\.android\.versionCode=(.*)$/m)?.[1]?.trim();
const androidCode = Number(androidCodeRaw);

const version = pkg.version;
console.log(`package.json: ${pkg.version}`);
console.log(`tauri.conf.json: ${tauri.version}`);
console.log(`Cargo.toml: ${cargoVersion}`);
console.log(`tauri.properties versionName: ${androidName}`);
console.log(`tauri.properties versionCode: ${androidCodeRaw}`);

if (!/^\d+\.\d+\.\d+$/.test(version)) fail("package.json version must be semver x.y.z");
if (tauri.version !== version) fail("tauri.conf.json version mismatch");
if (cargoVersion !== version) fail("Cargo.toml version mismatch");
if (androidName !== version) fail("tauri.properties versionName mismatch");
if (!Number.isInteger(androidCode) || androidCode < 1) fail("tauri.properties versionCode must be a positive integer");

const [major, minor, patch] = version.split(".").map((n) => Number(n));
const expectedMinCode = major * 1000000 + minor * 1000 + patch;
if (androidCode < expectedMinCode) {
  fail(`versionCode ${androidCode} is lower than semver-derived minimum ${expectedMinCode}`);
}

if (process.exitCode) {
  process.exit(process.exitCode);
}
console.log("VERSION CHECK OK");
