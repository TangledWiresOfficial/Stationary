import { v4 } from "uuid";
import { getStorage } from "./storage.ts";
import {
  LineId,
  Lines,
  StationId,
  Stations,
} from "@tangledwires/gb-station-data";
import { checkAchievements } from "./achievements.tsx";

export type JourneyPart = {
  station: StationId;

  /**
   * The line used to enter {@link station}
   */
  line: LineId;
};

export type JourneyData = {
  timestamp: number;
  parts: JourneyPart[];
  description?: string;
  uuid?: string;
};

export function isJourneyData(data: any): data is JourneyData {
  return (
    data !== null &&
    typeof data === "object" &&
    typeof data.timestamp === "number" &&
    Array.isArray(data.parts) &&
    data.parts.every((p: any) => {
      return (
        p !== null &&
        typeof p === "object" &&
        typeof p.station === "string" &&
        typeof p.line === "string"
      );
    }) &&
    (data.uuid === undefined || typeof data.uuid === "string") &&
    (data.description === undefined || typeof data.description === "string")
  );
}

export function toJourney(data: JourneyData) {
  const journey = new Journey(data.timestamp, data.parts, data.description);
  journey.uuid = data.uuid;

  return journey;
}

export class Journey {
  public readonly timestamp: number;
  public parts: JourneyPart[];
  public description?: string;

  // UUID will only be set once save() is called
  public uuid?: string;

  constructor(timestamp: number, parts: JourneyPart[], description?: string) {
    this.timestamp = timestamp;
    this.parts = parts;
    this.description = description;
  }

  public async save() {
    const storage = getStorage();
    const journeys = await storage.getJourneys();

    // If this journey already exists in storage, update it, otherwise add a new one
    let existingJourneyIdx = journeys.findIndex((j) => j.uuid === this.uuid);
    if (existingJourneyIdx > -1) {
      console.log(`Updating journey ${this.uuid}`);
      journeys[existingJourneyIdx] = this;
    } else {
      this.uuid = v4();
      console.log(`Saving new journey ${this.uuid}`);
      journeys.push(this);
    }

    await storage.setJourneys(journeys);
    await checkAchievements();
  }

  // Reverse the journey
  public toReversed() {
    const reversedParts = this.parts
      .map((p, idx) => ({
        station: p.station,
        // This is the line used to travel from this station to the next one in the normal direction
        // If we're at the end, use the current part's line so that it becomes the beginning
        line: this.parts[idx + 1]?.line ?? p.line,
      }))
      .toReversed();
    return new Journey(this.timestamp, reversedParts, this.description);
  }

  // Encode the journey in a shorter way so that it can be easily shared to other users and then reimported
  //
  // The journey will be encoded like this:
  //
  // `timestamp as hex|line,station|line,station|line,station`
  public toShareable() {
    return `${this.timestamp.toString(16)}|${this.parts.map((p) => `${p.line},${p.station}`).join("|")}`;
  }

  // The opposite of toShareable()
  //
  // Returns a `Journey` if the shareable code was valid, or `null` if not
  public static fromShareable(shareable: string) {
    if (!shareable.includes("|")) return null;

    const sections = shareable.split("|");

    // The first "section" of a shareable code is the timestamp in hex
    const timestamp = parseInt(sections[0], 16);
    if (isNaN(timestamp)) return null;

    sections.shift();

    const parts = sections
      .map((s) => {
        if (!s.includes(",")) {
          return;
        }

        const split = s.split(",");

        if (
          !Object.keys(Lines).includes(split[0]) ||
          !Object.keys(Stations).includes(split[1])
        ) {
          return;
        }

        return {
          line: split[0] as LineId,
          station: split[1] as StationId,
        } satisfies JourneyPart;
      })
      .filter((s) => s !== undefined);

    if (parts.length < 1) {
      return null;
    }

    return new Journey(timestamp, parts);
  }
}
