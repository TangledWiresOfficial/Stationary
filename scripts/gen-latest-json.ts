import * as fs from "node:fs";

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

// Remove "node gen-latest-json.ts" from the args
process.argv.shift();
process.argv.shift();

if (process.argv.length < 2) {
  console.log(`Usage: node gen-latest-json.ts <version_tag> <artifact_dir>`);
  process.exit(1);
}


const versionTag = process.argv[0];
const artifactDir = process.argv[1];

const outputs = {
  "darwin-aarch64": {
    fileName: `Stationary_${versionTag}_aarch64.app.tar.gz`
  },
  "darwin-x86_64": {
    fileName: `Stationary_${versionTag}_x64.app.tar.gz`
  },
  "linux-x86_64": {
    fileName: `Stationary_${versionTag}_amd64.AppImage`
  },
  "linux-aarch64": {
    fileName: `Stationary_${versionTag}_aarch64.AppImage`
  },
  "windows-x86_64": {
    fileName: `Stationary_${versionTag}_x64-setup.exe`
  }
};

const notes = "";
const pub_date = new Date().toISOString();
const platforms: Record<string, Platform> = Object.fromEntries(
  Object.entries(outputs).map(([target, data]) => {
    return [target, {
      signature: fs.readFileSync(`${artifactDir}/${data.fileName}.sig`, "utf8"),
      url: `https://github.com/TangledWiresOfficial/Stationary/releases/download/${versionTag}/${data.fileName}`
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
