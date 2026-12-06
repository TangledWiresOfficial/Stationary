import { PageHeader } from "../components/PageHeader.tsx";
import { Button, PageSection } from "@patternfly/react-core";
import { VERSION } from "../version.ts";
import { getDevModeEnabled, setDevModeEnabled } from "../utils/devMode.ts";
import { checkForUpdates } from "../utils/updater.ts";
import { isTauri } from "@tauri-apps/api/core";
import { isTauriMobile } from "../utils/mobile.ts";

export function AboutPage() {
  return (
    <>
      <PageHeader title="About Stationary" />
      <PageSection>
        <p>
          Stationary is an app for tracking which train and metro stations
          you've visited in Great Britain.
        </p>
        <p>
          You are currently running version {VERSION} on {navigator.platform}.
        </p>
        {isTauri() && !isTauriMobile() && (
          <>
            <br />
            <Button onClick={() => checkForUpdates()}>Check for updates</Button>
          </>
        )}
      </PageSection>
      <PageSection>
        <p>
          Stationary is open source software. You can find the code at{" "}
          <a
            target="_blank"
            href="https://github.com/TangledWiresOfficial/Stationary"
          >
            https://github.com/TangledWiresOfficial/Stationary
          </a>
        </p>
        <p>
          Found a bug? Report it at{" "}
          <a
            target="_blank"
            href="https://github.com/TangledWiresOfficial/Stationary/issues"
          >
            https://github.com/TangledWiresOfficial/Stationary/issues
          </a>
        </p>
        <p>
          Missing stations/lines should be reported at{" "}
          <a
            target="_blank"
            href="https://github.com/TangledWiresOfficial/gb-station-data/issues"
          >
            https://github.com/TangledWiresOfficial/gb-station-data/issues
          </a>
        </p>
        <br />
        <p>&copy; 2026 TangledWires Ltd</p>
        <br />
        <img
          onClick={() => setDevModeEnabled(!getDevModeEnabled())}
          width="250px"
          src="tangledwires.png"
          alt="The word 'TangledWires' next to a computer terminal."
        />
      </PageSection>
    </>
  );
}
