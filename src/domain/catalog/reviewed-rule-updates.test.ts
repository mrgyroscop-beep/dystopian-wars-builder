import { describe, expect, it } from "vitest";
import { createDemonstrationFleetCatalog } from "../../infrastructure/catalog/demonstration-fleet-catalog";
import { toSafePresentation } from "./presentation";
import { enrichReviewedRules } from "./reviewed-rule-updates";

describe("reviewed official rule updates", () => {
  it("replaces Sentinel text while preserving identity and unrelated rules", () => {
    const fixture = createDemonstrationFleetCatalog();
    const rule = Object.values(fixture.entities).find((entity) => entity.kind === "Rule")!;
    const oldRule = { ...rule, label: toSafePresentation("Sentinel Generator") };
    const catalog = { ...fixture, entities: { ...fixture.entities, [rule.id]: oldRule } };
    const result = enrichReviewedRules(catalog);
    expect(result.entities[rule.id]?.description?.plainText).toContain("same Positional Trait");
    expect(result.entities[rule.id]?.description?.plainText).toContain(
      "do not make a Resistance Roll",
    );
    expect(result.entities[rule.id]?.attributes["source.pdfPage"]).toBe("25");
    expect(result.entities[rule.id]?.identity).toBe(rule.identity);
    expect(result.placements).toBe(catalog.placements);
    expect(result.slots).toBe(catalog.slots);
    expect(catalog.entities[rule.id]).toBe(oldRule);
  });
});
