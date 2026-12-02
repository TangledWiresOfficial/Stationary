import fs from "node:fs";
import path from "node:path";

/**
 * Taken from https://github.com/tauri-apps/tauri-action/blob/dev/src/upload-version-json.ts
 */
type Platform = {
  signature: string;
  url: string;
};

/**
 * Taken from https://github.com/tauri-apps/tauri-action/blob/dev/src/upload-version-json.ts
 */
type VersionContent = {
  version: string;
  notes: string;
  pub_date: string;
  platforms: {
    [key: string]: Platform;
  };
};

type TargetInfo = {
  // The name of the artifact on GitHub that this target's output is stored in
  artifact: string,
  // The file name of the binary
  srcFileName: string,
  // Optionally rename the binary to something else
  destFileName?: string,
};

// Remove "node gen-latest-json.ts" from the args
process.argv.shift();
process.argv.shift();

if (process.argv.length < 3) {
  console.log("Usage: node gen-latest-json.ts <version_tag> <artifact_dir> <out_dir>");
  process.exit(1);
}

const versionTag = process.argv[0];
const version = versionTag.replace(/^v/, "");
const artifactDir = process.argv[1];
const outDir = process.argv[2];

const targets: Record<string, TargetInfo> = {
  "darwin-aarch64": {
    artifact: "updater-macos-arm",
    srcFileName: `Stationary.app.tar.gz`,
    destFileName: `Stationary_${version}_aarch64.app.tar.gz`,
  },
  "darwin-x86_64": {
    artifact: "updater-macos-x86_64",
    srcFileName: `Stationary.app.tar.gz`,
    destFileName: `Stationary_${version}_x64.app.tar.gz`,
  },
  "linux-x86_64": {
    artifact: "updater-linux",
    srcFileName: `Stationary_${version}_amd64.AppImage`,
  },
  "linux-aarch64": {
    artifact: "updater-linux-arm",
    srcFileName: `Stationary_${version}_aarch64.AppImage`,
  },
  "windows-x86_64": {
    artifact: "updater-windows",
    srcFileName: `Stationary_${version}_x64-setup.exe`,
  }
};

const notes = "";
const pub_date = new Date().toISOString();
const platforms: Record<string, Platform> = Object.fromEntries(
  Object.entries(targets).map(([target, info]) => {
    const dir = path.join(artifactDir, info.artifact);
    const file = fs.readdirSync(dir, { recursive: true })
      .filter((f) => f === info.srcFileName)
      .map((f) => path.join(dir, f as string))[0];

    fs.copyFileSync(file, path.join(outDir, info.destFileName ?? info.srcFileName));

    return [target, {
      signature: fs.readFileSync(`${artifactDir}/${info.srcFileName}.sig`, "utf8"),
      url: `https://github.com/TangledWiresOfficial/Stationary/releases/download/${versionTag}/${info.destFileName ?? info.srcFileName}`
    }];
  })
);

const versionContent: VersionContent = {
  version: versionTag,
  notes,
  pub_date,
  platforms
};

console.log(JSON.stringify(versionContent, null, 2));
