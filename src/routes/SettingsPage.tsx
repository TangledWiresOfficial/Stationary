import { PageHeader } from "../components/PageHeader.tsx";
import {
  Button,
  Content,
  ExpandableSection,
  FileUpload,
  Form,
  FormGroup,
  FormHelperText,
  HelperText,
  HelperTextItem,
  HelperTextItemProps,
  InputGroup,
  InputGroupItem,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalVariant,
  PageSection,
  Switch,
  TextInput,
} from "@patternfly/react-core";
import { useJourneys } from "../hooks/useJourneys.ts";
import { isTauri } from "@tauri-apps/api/core";
import { save as saveDialog } from "@tauri-apps/plugin-dialog";
import { create } from "@tauri-apps/plugin-fs";
import { downloadText } from "../utils/download.ts";
import { useLastUsedStationDataVersion } from "../hooks/useLastUsedStationDataVersion.ts";
import { getStorage, parseRawJourneys } from "../utils/storage.ts";
import { v4 } from "uuid";
import { useState } from "react";
import * as AndroidFs from "tauri-plugin-android-fs-api";
import { migrate } from "../utils/migrations";
import { useVisibleCategories } from "../hooks/useVisibleCategories.ts";
import { Categories, categoryIds } from "@tangledwires/gb-station-data";
import { DEFAULT_SYNC_SERVER, StationarySync } from "../utils/sync.ts";
import { RhUiErrorFillIcon, RhUiSaveIcon } from "@patternfly/react-icons";
import { useCustomSyncServer } from "../hooks/useCustomSyncServer.ts";

export function SettingsPage() {
  const storage = getStorage();
  const journeys = useJourneys();
  const stationDataVersion = useLastUsedStationDataVersion();
  const visibleCategories = useVisibleCategories();
  const customSyncServer = useCustomSyncServer();

  const [journeysImporterOpen, setJourneysImporterOpen] = useState(false);
  const [fileToImport, setFileToImport] = useState<File | null>();
  const [dataToImport, setDataToImport] = useState<any>();
  const [newCustomSyncServer, setNewCustomSyncServer] = useState<
    string | undefined
  >();
  const [newCustomSyncServerState, setNewCustomSyncServerState] =
    useState<HelperTextItemProps["variant"]>("default");

  const journeysToJson = () => {
    return JSON.stringify(
      {
        stationDataVersion: stationDataVersion.data!,
        journeys: journeys.data!.map((j) => {
          return {
            timestamp: j.timestamp,
            parts: j.parts,
          };
        }),
      },
      null,
      2,
    );
  };

  const exportJourneys = async () => {
    if (isTauri()) {
      if (AndroidFs.isAndroid()) {
        const uri = await AndroidFs.showSaveFilePicker("journeys.json", null);
        if (!uri) return;
        await AndroidFs.writeTextFile(uri, journeysToJson());
      } else {
        const path = await saveDialog({
          filters: [
            {
              name: "JSON",
              extensions: ["json"],
            },
          ],
        });

        if (!path) return;

        const file = await create(path);
        await file.write(new TextEncoder().encode(journeysToJson()));
        await file.close();
      }
    } else {
      downloadText("journeys.json", journeysToJson());
    }
  };

  const importJourneys = async () => {
    const parsed = parseRawJourneys(
      dataToImport.journeys.map((j: any) => {
        return {
          timestamp: j.timestamp,
          parts: j.parts,
          uuid: v4(),
        };
      }),
    );

    const migrated = await migrate(parsed, dataToImport.stationDataVersion);

    await storage.setJourneys(migrated.concat(journeys.data!));

    closeImporter();
  };

  const closeImporter = () => {
    setFileToImport(null);
    setDataToImport(null);
    setJourneysImporterOpen(false);
  };

  const saveNewCustomSyncServer = async () => {
    console.log(
      "Attempting to set custom sync server to " + newCustomSyncServer,
    );
    setNewCustomSyncServerState("default");

    if (!newCustomSyncServer) {
      await storage.setCustomSyncServer(undefined);
    } else {
      let serverConfig;
      try {
        serverConfig =
          await StationarySync.getServerConfig(newCustomSyncServer);
      } catch (e) {
        console.error("Failed to get new sync server config: " + e);
        setNewCustomSyncServerState("error");
        return;
      }
      console.log("Received server config: " + JSON.stringify(serverConfig));

      await storage.setCustomSyncServer(
        newCustomSyncServer === "" ? undefined : newCustomSyncServer,
      );
    }

    setNewCustomSyncServerState("success");
    customSyncServer.refresh();
  };

  const journeysImporter = (
    <Modal isOpen={journeysImporterOpen} variant={ModalVariant.small}>
      <ModalHeader title="Import journeys from file" />
      <ModalBody>
        <FileUpload
          id="journeys-importer"
          filenamePlaceholder="Select a file"
          filename={fileToImport?.name}
          onFileInputChange={async (_, file) => {
            setFileToImport(file);
            setDataToImport(JSON.parse(await file.text()));
          }}
          onClearClick={() => {
            setFileToImport(null);
            setDataToImport(null);
          }}
          hideDefaultPreview
          dropzoneProps={{
            accept: {
              "application/json": [".json"],
            },
            maxFiles: 1,
          }}
        >
          {dataToImport?.journeys.length ?? 0} journeys to import.
        </FileUpload>
      </ModalBody>
      <ModalFooter>
        <Button
          key="confirm"
          isDisabled={!dataToImport}
          onClick={importJourneys}
        >
          Import
        </Button>
        <Button key="cancel" variant="link" onClick={closeImporter}>
          Cancel
        </Button>
      </ModalFooter>
    </Modal>
  );

  return (
    <>
      <PageHeader title="Settings" />
      <PageSection>
        <Content>
          <h2>Categories</h2>
          <p>Choose which types of lines you want to see.</p>
        </Content>
        <br />
        {visibleCategories.data && (
          <>
            {categoryIds.map((c) => (
              <>
                <Switch
                  key={c}
                  label={Categories[c].displayName}
                  isChecked={visibleCategories.data!.includes(c)}
                  onChange={async () => {
                    const currentCategories =
                      await storage.getVisibleCategories();
                    if (currentCategories.includes(c)) {
                      console.log(`Removing ${c} from visibleCategories`);
                      await storage.setVisibleCategories(
                        currentCategories.filter((cc) => cc != c),
                      );
                    } else {
                      console.log(`Adding ${c} to visibleCategories`);
                      await storage.setVisibleCategories([
                        ...currentCategories,
                        c,
                      ]);
                    }
                    await visibleCategories.refresh();
                  }}
                />
                <br />
              </>
            ))}
          </>
        )}
      </PageSection>
      <PageSection>
        {!journeys.loading && !stationDataVersion.loading && (
          <>
            <Button onClick={exportJourneys}>Export journeys to file</Button>
            <br />
            <br />
            <Button onClick={() => setJourneysImporterOpen(true)}>
              Import journeys from file
            </Button>
          </>
        )}
      </PageSection>
      <PageSection>
        <ExpandableSection toggleText="Advanced settings">
          <Form>
            <FormGroup label="Custom Stationary Sync server">
              <InputGroup>
                <InputGroupItem isFill>
                  <TextInput
                    type="url"
                    placeholder={DEFAULT_SYNC_SERVER}
                    value={newCustomSyncServer ?? customSyncServer.data ?? ""}
                    onChange={(_event, value) => setNewCustomSyncServer(value)}
                  />
                  <FormHelperText>
                    <HelperText>
                      <HelperTextItem
                        variant={newCustomSyncServerState}
                        icon={
                          newCustomSyncServerState === "error" && (
                            <RhUiErrorFillIcon />
                          )
                        }
                      >
                        {newCustomSyncServerState === "error"
                          ? "Failed to connect to custom server. Make sure you typed the URL correctly"
                          : newCustomSyncServerState === "success" &&
                            "Saved successfully"}
                      </HelperTextItem>
                    </HelperText>
                  </FormHelperText>
                </InputGroupItem>
                <InputGroupItem>
                  <Button
                    isInline
                    variant="control"
                    icon={<RhUiSaveIcon />}
                    aria-label="Save"
                    onClick={saveNewCustomSyncServer}
                  />
                </InputGroupItem>
              </InputGroup>
            </FormGroup>
          </Form>
        </ExpandableSection>
      </PageSection>
      {journeysImporter}
    </>
  );
}
