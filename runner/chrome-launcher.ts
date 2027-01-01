import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { ArtifactInfo } from "./types";

const CHROME_CANDIDATES_WIN = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  path.join(process.env.LOCALAPPDATA ?? "", "Google\\Chrome\\Application\\chrome.exe"),
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
];

const CHROME_CANDIDATES_UNIX = [
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];

export function resolveChromeBinary(): string {
  const envPath = process.env.CHROME_PATH;
  if (envPath && fs.existsSync(envPath)) {
    return envPath;
  }
  const list = process.platform === "win32" ? CHROME_CANDIDATES_WIN : CHROME_CANDIDATES_UNIX;
  for (const candidate of list) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(
    "No se encontro Chrome/Chromium. Define la variable de entorno CHROME_PATH.",
  );
}

/** Prepara el perfil aislado y configura descarga automatica hacia outputDir. */
export function prepareChromeProfile(profileDir: string, outputDir: string): void {
  const defaultDir = path.join(profileDir, "Default");
  fs.mkdirSync(defaultDir, { recursive: true });
  fs.mkdirSync(outputDir, { recursive: true });

  const prefsPath = path.join(defaultDir, "Preferences");
  const prefs = {
    download: {
      default_directory: outputDir,
      prompt_for_download: false,
      directory_upgrade: true,
    },
    profile: {
      default_content_setting_values: {
        automatic_downloads: 1,
      },
    },
  };
  fs.writeFileSync(prefsPath, JSON.stringify(prefs, null, 2), "utf-8");
}

export function launchIsolatedChrome(options: {
  profileDir: string;
  extensionDir: string;
  extensionId: string;
  bridgePort: number;
  bridgeToken: string;
  headless: boolean;
}): ChildProcess {
  const chromeBin = resolveChromeBinary();
  const bridgeUrl = `chrome-extension://${options.extensionId}/automation.html#port=${options.bridgePort}&token=${options.bridgeToken}`;

  const args = [
    `--user-data-dir=${options.profileDir}`,
    `--load-extension=${options.extensionDir}`,
    "--no-first-run",
    "--no-default-browser-check",
  ];
  if (options.headless) {
    args.push("--headless=new");
  }
  args.push(bridgeUrl);

  return spawn(chromeBin, args, {
    stdio: "ignore",
    detached: false,
  });
}

export function terminateChromeProcess(proc: ChildProcess | null): void {
  if (!proc || proc.killed || proc.pid === undefined) return;
  try {
    if (process.platform === "win32") {
      spawn("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      proc.kill("SIGKILL");
    }
  } catch {
    // Ignorar si el proceso ya finalizo
  }
}

export function collectOutputArtifacts(outputDir: string): ArtifactInfo[] {
  if (!fs.existsSync(outputDir)) return [];
  const entries = fs.readdirSync(outputDir, { withFileTypes: true });
  const artifacts: ArtifactInfo[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || entry.name.endsWith(".crdownload")) continue;
    const fullPath = path.join(outputDir, entry.name);
    const stat = fs.statSync(fullPath);
    artifacts.push({
      filename: entry.name,
      path: fullPath,
      sizeBytes: stat.size,
    });
  }
  return artifacts;
}
