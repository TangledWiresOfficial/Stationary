import { invoke } from "@tauri-apps/api/core";
import { ask, message } from "@tauri-apps/plugin-dialog";

export async function getUpdaterEndpoint() {
  return await invoke<string>("get_updater_endpoint");
}

export async function getUpdaterPubkey() {
  return await invoke<string>("get_updater_pubkey");
}

export async function checkForUpdates(interactive: boolean = true) {
  console.log("Starting update check");
  const update = await invoke<string | null>("check_for_updates");
  console.log(`check_for_updates returned ${update}`);
  if (update === null) {
    if (interactive) await message("Already up to date!");
    return;
  }

  const shouldUpdate = await ask(
    `An update is available! Do you want to update to version ${update} now?`,
  );
  if (!shouldUpdate) return;

  await invoke("perform_update");
}
