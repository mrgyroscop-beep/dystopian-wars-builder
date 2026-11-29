import { describe, expect, it } from "vitest";

import { createDemonstrationFleetCatalogGateway } from "../../infrastructure/catalog/demonstration-fleet-catalog";
import {
  filterShipLibrary,
  listShipLibraryFactions,
  openShipLibrary,
  type ShipLibraryDependencies,
} from "./ship-library";

const dependencies: ShipLibraryDependencies = {
  setupGateway: {
    load: () =>
      Promise.resolve({
        contractVersion: 1,
        contentVersion: "demonstration-1",
        mode: "current",
        notice: null,
        factions: [{ id: "demo-empire", label: "Empire", battlefleets: [] }],
      }),
  },
  catalogGateway: createDemonstrationFleetCatalogGateway(),
};

describe("ship library", () => {
  it("opens the faction catalog with the internal profile and extracted ORBAT page", async () => {
    const catalog = await openShipLibrary("demo-empire", dependencies);
    const session = catalog?.session;

    expect(session?.faction.label).toBe("Empire");
    expect(session?.ships).toHaveLength(112);
    expect(session?.ships.find((ship) => ship.name === "Akita Demonstrator")).toMatchObject({
      name: "Akita Demonstrator",
      orbatPageUrl: "/orbat-cards/empire/23.webp",
      category: "Flagship",
    });
    expect(
      catalog?.profile(session?.ships.find((ship) => ship.name === "Akita Demonstrator")?.id ?? "")
        ?.profileRules.weapons.length,
    ).toBeGreaterThan(0);
  });

  it("includes units without ORBAT cards and counts them in the gallery", async () => {
    const base = await dependencies.catalogGateway.load("demonstration-1", "demo-empire");
    const unit = Object.values(base.entities).find((entity) => entity.kind === "Unit")!;
    const catalog = {
      ...base,
      entities: {
        ...base.entities,
        [unit.id]: {
          ...unit,
          label: { ...unit.label, plainText: "Ship without an ORBAT page" },
        },
      },
    };
    const source = { ...dependencies, catalogGateway: { load: () => Promise.resolve(catalog) } };
    const library = await openShipLibrary("demo-empire", source);
    expect(library?.session.ships).toHaveLength(112);
    expect(
      library?.session.ships.find((ship) => ship.name === "Ship without an ORBAT page")
        ?.orbatPageUrl,
    ).toBe("");
    expect((await listShipLibraryFactions(source))[0]?.shipCount).toBe(112);
  });

  it("counts the same published entries on the faction card and inside its library", async () => {
    const factions = await listShipLibraryFactions(dependencies);
    const library = await openShipLibrary("demo-empire", dependencies);
    expect(factions[0]?.shipCount).toBe(112);
    expect(factions[0]?.shipCount).toBe(library?.session.ships.length);
  });

  it("uses generated summary counts without downloading every faction catalog", async () => {
    const setup = await dependencies.setupGateway.load();
    const factions = await listShipLibraryFactions({
      setupGateway: {
        load: () =>
          Promise.resolve({
            ...setup,
            factions: setup.factions.map((faction) => ({ ...faction, shipLibraryCount: 1 })),
          }),
      },
      catalogGateway: {
        load: () => {
          throw new Error("Unexpected full catalog download");
        },
      },
    });
    expect(factions[0]?.shipCount).toBe(1);
  });

  it("filters by type and sorts prices in either direction", () => {
    const ships = [
      {
        id: "expensive",
        name: "Expensive Line",
        category: "Line" as const,
        role: "Line vessel",
        platform: "Surface",
        points: "200",
        victoryPoints: "4",
      },
      {
        id: "cheap",
        name: "Cheap Flagship",
        category: "Flagship" as const,
        role: "Flagship vessel",
        platform: "Surface",
        points: "100",
        victoryPoints: "2",
      },
    ] as unknown as Parameters<typeof filterShipLibrary>[0];

    expect(filterShipLibrary(ships, "", "all", "ascending").map((ship) => ship.id)).toEqual([
      "cheap",
      "expensive",
    ]);
    expect(filterShipLibrary(ships, "", "all", "descending").map((ship) => ship.id)).toEqual([
      "expensive",
      "cheap",
    ]);
    expect(filterShipLibrary(ships, "cheap", "Flagship", "ascending")).toHaveLength(1);
  });
});
