import { UserManager } from "oidc-client-ts";
import { isTauri } from "@tauri-apps/api/core";
import { getStorage, parseRawJourneys } from "./storage.ts";
import { TauriNavigator } from "./tauriNavigator.ts";
import axios, { AxiosError } from "axios";
import { JourneyData } from "./journey.ts";

/**
 * The public part of a Stationary Sync server's config.
 * This is returned by Stationary Sync at GET /api/v1/config
 */
export type StationarySyncServerConfig = {
  /**
   * Config for authentication.
   */
  auth: {
    /**
     * The audience for tokens.
     */
    audience: string;
    /**
     * The issuer of tokens.
     */
    issuer: string;
  };
};

export const DEFAULT_SYNC_SERVER =
  import.meta.env.VITE_STATIONARY_SYNC_SERVER ??
  "https://stationary-sync.tangledwires.co.uk";

const MAX_SYNC_ATTEMPTS = 3;

const redirectNavigator = isTauri() ? new TauriNavigator() : undefined;
const oidcStore = getStorage().createOidcStateStore();

export async function getUserManager() {
  const server =
    (await getStorage().getCustomSyncServer()) ?? DEFAULT_SYNC_SERVER;
  const config = await StationarySync.getServerConfig(server);

  if (
    server !== DEFAULT_SYNC_SERVER &&
    new URL(config.auth.issuer).hostname === "auth.tangledwires.co.uk"
  ) {
    throw new Error(
      "Your custom sync server is trying to use the official TangledWires account service, which is not allowed for security reasons. Please contact your administrator and ask them to change 'auth.issuer' in the server config.",
    );
  }

  return new UserManager(
    {
      authority: config.auth.issuer,
      client_id: config.auth.audience,
      redirect_uri: getRedirectURI(),
      post_logout_redirect_uri: getLogoutRedirectURI(),
      response_type: "code",
      scope: "openid profile offline_access",
      stateStore: oidcStore,
      userStore: oidcStore,
    },
    redirectNavigator,
  );
}

export async function login() {
  console.log("Logging in...");
  try {
    await (await getUserManager()).signinRedirect();
  } catch (e) {
    alert(`Error during login: ${e}`);
  }
}

export async function logout() {
  console.log("Logging out...");
  await (await getUserManager()).signoutRedirect();
}

export async function handleCallback(url: string) {
  const user = await (await getUserManager()).signinCallback(url);
  console.log(`Logged in as ${user?.profile.name} (${user?.profile.email})`);
}

export function getRedirectURI() {
  if (isTauri()) {
    return "stationary://auth/callback";
  } else {
    return window.location.origin + "/auth/callback";
  }
}

export function getLogoutRedirectURI() {
  if (isTauri()) {
    return "stationary://";
  } else {
    return window.location.origin;
  }
}

export class StationarySync {
  /**
   * Perform a sync.
   */
  public static async sync() {
    const start = new Date();
    console.log(`Started sync at ${start}`);

    const storage = getStorage();

    const syncBaseUrl =
      (await storage.getCustomSyncServer()) ?? DEFAULT_SYNC_SERVER;
    const sentDeletedUuids = await storage.getDeletedJourneyUuids();
    const sentJourneys = await storage.getJourneys();
    const requestData = {
      // Rails will refuse to accept an empty array, so if it's empty, send an empty string
      deleted_uuids: sentDeletedUuids.length > 0 ? sentDeletedUuids : [""],
      // Same as above
      journeys:
        sentJourneys.length > 0
          ? sentJourneys.map((journey) => ({
              uuid: journey.uuid,
              timestamp: journey.timestamp,
              description: journey.description,
              parts_attributes: journey.parts,
            }))
          : [{}],
    };

    let response;
    for (let i = 0; i < MAX_SYNC_ATTEMPTS; i++) {
      const axios = await this.getAxios();

      try {
        response = await axios.post(
          syncBaseUrl + "/api/v1/journeys/sync",
          requestData,
        );

        break;
      } catch (error) {
        // If we get a 401, it means that the user's token has expired, so renew it and try again
        if ((error as AxiosError).response?.status === 401) {
          await (await getUserManager()).signinSilent();
        }

        console.error(error);
      }
    }

    if (!response) {
      alert(
        `Failed to sync after ${MAX_SYNC_ATTEMPTS} attempts. Try logging out and back in.`,
      );
      throw new Error(`Failed to sync after ${MAX_SYNC_ATTEMPTS} attempts`);
    }

    const postSyncDeletedUuids = await storage.getDeletedJourneyUuids();
    const postSyncJourneys = await storage.getJourneys();

    // Remove UUIDs that were sent to the server. Checking the original array stops UUIDs that were added during the sync from being lost
    await storage.setDeletedJourneyUuids(
      postSyncDeletedUuids.filter((u) => !sentDeletedUuids.includes(u)),
    );

    const responseJourneys = parseRawJourneys(
      response.data.map((j: JourneyData) => {
        if (j.description === null) j.description = undefined; // Rails will return null for the description if there isn't one

        return j;
      }),
    );
    await storage.setJourneys([
      // Remove journeys that were deleted during the sync but were sent back by the server because they haven't been deleted there yet
      ...responseJourneys.filter(
        (j) => !postSyncDeletedUuids.includes(j.uuid!),
      ),
      // Add journeys that were created during the sync
      ...postSyncJourneys.filter(
        (j) => !sentJourneys.some((sj) => sj.uuid === j.uuid),
      ),
    ]);

    console.log(
      `Finished sync at ${new Date()}, took ${+new Date() - +start}ms`,
    );
    alert("Synced successfully");
  }

  /**
   * Get the configuration of a Stationary Sync server.
   * @param server The base url of the server
   */
  public static async getServerConfig(server: string) {
    return (
      await axios.get<StationarySyncServerConfig>(server + "/api/v1/config")
    ).data;
  }

  private static async getAxios() {
    const user = await (await getUserManager()).getUser();

    return axios.create({
      headers: {
        Authorization: "Bearer " + user?.access_token,
      },
    });
  }
}
