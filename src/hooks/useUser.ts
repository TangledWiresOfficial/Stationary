import { getUserManager } from "../utils/sync.ts";
import { useData } from "./useData.ts";

export function useUser() {
  return useData(async () => (await getUserManager()).getUser());
}
