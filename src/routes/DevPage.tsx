import { PageHeader } from "../components/PageHeader.tsx";
import {
  Button,
  Content,
  ExpandableSection,
  PageSection,
} from "@patternfly/react-core";
import { Journey } from "../utils/journey.ts";
import { getStorage } from "../utils/storage.ts";
import { isTauri } from "@tauri-apps/api/core";
import {
  lineIds,
  Lines,
  stationIds,
  Stations,
  tocIds,
} from "@tangledwires/gb-station-data";
import { useLastUsedStationDataVersion } from "../hooks/useLastUsedStationDataVersion.ts";
import {
  dismissedWebKitWarning,
  isWebKit,
  wasLaunchedFromHomeScreen,
} from "../utils/webkit.ts";
import { Table, Tbody, Td, Tr } from "@patternfly/react-table";
import { VERSION } from "../version.ts";
import { getDevModeEnabled } from "../utils/devMode.ts";
import {
  DEFAULT_SYNC_SERVER,
  getRedirectURI,
  getUserManager,
} from "../utils/sync.ts";
import { achievementIds, Achievements } from "../utils/achievements.tsx";
import { getStation } from "../utils/station.ts";
import { isTauriMobile } from "../utils/mobile.ts";
import { getUpdaterEndpoint, getUpdaterPubkey } from "../utils/updater.ts";
import { useData } from "../hooks/useData.ts";
import { useCustomSyncServer } from "../hooks/useCustomSyncServer.ts";

export function DevPage() {
  const storage = getStorage();

  const stationDataVersion = useLastUsedStationDataVersion();
  const customSyncServer = useCustomSyncServer();

  let updaterEndpoint;
  let updaterPubkey;
  if (isTauri() && !isTauriMobile()) {
    updaterEndpoint = useData(getUpdaterEndpoint);
    updaterPubkey = useData(getUpdaterPubkey);
  }

  const visitAllStations = async (times: number) => {
    for (let i = 0; i < times; i++) {
      await new Journey(
        Date.now(),
        stationIds.flatMap((stationId) =>
          getStation(stationId).lines.map((lineId) => {
            return {
              station: stationId,
              line: lineId,
            };
          }),
        ),
      ).save();
    }
  };

  const grantAllAchievements = async () => {
    const existingAchievements = await storage.getObtainedAchievements();
    const newAchievements = Object.keys(Achievements)
      .filter((a) => !existingAchievements.some((ea) => ea.achievementId === a))
      .map((a) => ({ achievementId: a, obtainedAt: new Date() }));

    await storage.setObtainedAchievements([
      ...existingAchievements,
      ...newAchievements,
    ]);
  };

  return (
    <>
      <PageHeader
        title="Dev tools"
        description="This page can cause damage to your Stationary data that cannot be undone. Be careful. You can hide this page by tapping the TangledWires logo again in 'About Stationary'."
      />
      <PageSection>
        <Button onClick={async () => visitAllStations(1)} variant="primary">
          Visit all stations
        </Button>
        <Button onClick={async () => visitAllStations(100)} variant="primary">
          Visit all stations 100 times
        </Button>
        <Button
          onClick={async () => console.log(await storage.getJourneys())}
          variant="primary"
        >
          Log journeys to console
        </Button>
        <Button
          onClick={async () =>
            console.log(await (await getUserManager()).getUser())
          }
          variant="primary"
        >
          Log user to console
        </Button>
        <Button
          onClick={async () => console.log(await storage.getAllData())}
          variant="primary"
        >
          Log all data to console
        </Button>
        <Button
          onClick={async () =>
            console.log(await storage.getObtainedAchievements())
          }
          variant="primary"
        >
          Log obtained achievements to console
        </Button>
        <Button onClick={async () => storage.setJourneys([])} variant="danger">
          Clear journeys
        </Button>
        <Button onClick={grantAllAchievements} variant="primary">
          Grant all achievements
        </Button>
        <Button
          onClick={async () => storage.setObtainedAchievements([])}
          variant="danger"
        >
          Clear achievements
        </Button>
      </PageSection>
      <PageSection>
        <Table variant="compact">
          <Tbody>
            <Tr>
              <Td>Version</Td>
              <Td>{VERSION}</Td>
            </Tr>
            <Tr>
              <Td>Number of lines</Td>
              <Td>{lineIds.length}</Td>
            </Tr>
            <Tr>
              <Td>Number of stations</Td>
              <Td>{stationIds.length}</Td>
            </Tr>
            <Tr>
              <Td>Number of TOCs</Td>
              <Td>{tocIds.length}</Td>
            </Tr>
            <Tr>
              <Td>Number of Achievements</Td>
              <Td>{achievementIds.length}</Td>
            </Tr>
            <Tr>
              <Td>Is Tauri</Td>
              <Td>{isTauri().toString()}</Td>
            </Tr>
            <Tr>
              <Td>Storage implementation</Td>
              <Td>{storage.getImplName()}</Td>
            </Tr>
            <Tr>
              <Td>Last used station data version</Td>
              <Td>{stationDataVersion.data}</Td>
            </Tr>
            <Tr>
              <Td>Is WebKit</Td>
              <Td>{isWebKit().toString()}</Td>
            </Tr>
            <Tr>
              <Td>Was launched from Home Screen</Td>
              <Td>{wasLaunchedFromHomeScreen().toString()}</Td>
            </Tr>
            <Tr>
              <Td>Has dismissed WebKit warning</Td>
              <Td>{dismissedWebKitWarning().toString()}</Td>
            </Tr>
            <Tr>
              <Td>Dev mode activated</Td>
              <Td>{getDevModeEnabled().toString()}</Td>
            </Tr>
            <Tr>
              <Td>Sync URL</Td>
              <Td>{customSyncServer.data ?? DEFAULT_SYNC_SERVER}</Td>
            </Tr>
            <Tr>
              <Td>Sync redirect URI</Td>
              <Td>{getRedirectURI()}</Td>
            </Tr>
            {isTauri() && !isTauriMobile() && (
              <>
                <Tr>
                  <Td>Updater endpoint</Td>
                  <Td>{updaterEndpoint!.data}</Td>
                </Tr>
                <Tr>
                  <Td>Updater public key</Td>
                  <Td>{updaterPubkey!.data}</Td>
                </Tr>
              </>
            )}
          </Tbody>
        </Table>
      </PageSection>
      <PageSection>
        <ExpandableSection toggleText="Station list">
          {Object.entries(Stations).map(([key, station]) => (
            <div key={key}>
              <Content style={{ marginBottom: "4px" }}>
                <h2>{station.displayName}</h2>
              </Content>
              <div style={{ paddingLeft: "8px" }}>
                {station.lines.map((line) => (
                  <div
                    key={line}
                    style={{
                      borderLeft: `4px solid ${Lines[line].colour}`,
                      padding: "4px",
                      marginBottom: "8px",
                    }}
                  >
                    <Content>
                      <h3>{Lines[line].displayName}</h3>
                    </Content>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </ExpandableSection>
      </PageSection>
    </>
  );
}
