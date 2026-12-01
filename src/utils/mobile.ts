import { isTauri } from "@tauri-apps/api/core";
import { platform } from "@tauri-apps/plugin-os";

export function isTauriMobile() {
  if (!isTauri()) return false;

  const currentPlatform = platform();
  return currentPlatform === "android" || currentPlatform === "ios";
}
