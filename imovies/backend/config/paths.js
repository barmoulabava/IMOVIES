import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const currentDir = path.dirname(fileURLToPath(import.meta.url));
function firstExisting(candidates) {
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}
function getBackendRoot() {
  const cwd = process.cwd();
  const candidates = [
    path.resolve(currentDir, ".."),
    // backend/src -> backend/ (or backend/dist -> backend/ if copied)
    path.resolve(currentDir, "../.."),
    // backend/src/config -> backend/
    path.resolve(cwd, "backend"),
    cwd
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "package.json")) && (fs.existsSync(path.join(dir, "server.js")) || fs.existsSync(path.join(dir, "dist/server.mjs")))) {
      return dir;
    }
  }
  return cwd;
}
function getMonorepoRoot() {
  const backendRoot = getBackendRoot();
  const parent = path.resolve(backendRoot, "..");
  if (fs.existsSync(path.join(parent, "frontend")) || fs.existsSync(path.join(parent, "package.json"))) {
    return parent;
  }
  return backendRoot;
}
function getFrontendDir() {
  const mono = getMonorepoRoot();
  return firstExisting([
    path.join(mono, "frontend"),
    path.resolve(process.cwd(), "frontend")
  ]);
}
function getDataDir() {
  const mono = getMonorepoRoot();
  const backendRoot = getBackendRoot();
  const monoData = path.join(mono, ".data");
  const backendData = path.join(backendRoot, ".data");
  if (fs.existsSync(monoData)) return monoData;
  if (fs.existsSync(backendData)) return backendData;
  if (mono !== backendRoot && fs.existsSync(path.join(mono, "frontend"))) {
    return monoData;
  }
  return backendData;
}
function resolveIndiaCitiesPath() {
  const backendRoot = getBackendRoot();
  return firstExisting([
    path.join(currentDir, "./india-cities.json"),
    path.join(currentDir, "config/india-cities.json"),
    path.join(backendRoot, "config/india-cities.json"),
    path.join(backendRoot, "dist/data/india-cities.json"),
    path.resolve(process.cwd(), "config/india-cities.json"),
    path.resolve(process.cwd(), "backend/config/india-cities.json")
  ]);
}
function getEnvFileCandidates() {
  const backendRoot = getBackendRoot();
  const mono = getMonorepoRoot();
  const list = [
    path.join(backendRoot, ".env"),
    path.join(mono, ".env")
  ];
  return Array.from(new Set(list));
}
export {
  getBackendRoot,
  getDataDir,
  getEnvFileCandidates,
  getFrontendDir,
  getMonorepoRoot,
  resolveIndiaCitiesPath
};
