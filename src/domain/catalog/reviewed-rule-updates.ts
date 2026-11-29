import updates from "../../assets/reviewed-rule-updates.json";
import { toSafePresentation } from "./presentation";
import type { DomainCatalog } from "./types";

/** Apply reviewed official text without changing identities or roster selections. */
export function enrichReviewedRules(catalog: DomainCatalog): DomainCatalog {
  const entities = { ...catalog.entities };
  for (const entity of Object.values(entities)) {
    if (entity.kind !== "Rule") continue;
    const update = updates.find((entry) => entry.title === entity.label.plainText);
    if (!update) continue;
    entities[entity.id] = {
      ...entity,
      description: toSafePresentation(update.text),
      attributes: {
        ...entity.attributes,
        "source.url": update.url,
        "source.pdfPage": String(update.page),
        "derived.kind": "reviewed-official-rule-update-2026-11-29",
      },
    };
  }
  return { ...catalog, entities };
}
