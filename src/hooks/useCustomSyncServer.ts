import { getStorage } from "../utils/storage.ts";
import { useData } from "./useData.ts";

export function useCustomSyncServer() {
  return useData(() => getStorage().getCustomSyncServer());
}
