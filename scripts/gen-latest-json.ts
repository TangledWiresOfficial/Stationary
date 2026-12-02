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
  // The file extension of the binary
  srcSuffix: string,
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
    srcSuffix: ".app.tar.gz",
    destFileName: `Stationary_${version}_aarch64.app.tar.gz`,
  },
  "darwin-x86_64": {
    artifact: "updater-macos-x86_64",
    srcSuffix: ".app.tar.gz",
    destFileName: `Stationary_${version}_x64.app.tar.gz`,
  },
  "linux-x86_64": {
    artifact: "updater-linux",
    srcSuffix: ".AppImage",
  },
  "linux-aarch64": {
    artifact: "updater-linux-arm",
    srcSuffix: ".AppImage",
  },
  "windows-x86_64": {
    artifact: "updater-windows",
    srcSuffix: ".exe",
  }
};

const notes = "";
const pub_date = new Date().toISOString();
const platforms: Record<string, Platform> = Object.fromEntries(
  Object.entries(targets).map(([target, info]) => {
    const dir = path.join(artifactDir, info.artifact);
    const file = (fs.readdirSync(dir, { recursive: true }) as string[])
      .filter((f) => f.endsWith(info.srcSuffix))
      .map((f) => path.join(dir, f))[0];

    if (file === undefined) {
      throw new Error(`No file was found matching "*${info.srcSuffix}" in ${dir}`);
    }

    fs.copyFileSync(file, path.join(outDir, info.destFileName ?? path.basename(file)));

    return [target, {
      signature: fs.readFileSync(`${file}.sig`, "utf8"),
      url: `https://github.com/TangledWiresOfficial/Stationary/releases/download/${versionTag}/${info.destFileName ?? path.basename(file)}`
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
