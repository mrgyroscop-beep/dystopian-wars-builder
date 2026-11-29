import { expect, it, vi } from "vitest";
import { rulesCorpus } from "../../../worker/rules-corpus.generated";
import { createHttpGlossaryGateway } from "./http-glossary-gateway";

it("loads the full published glossary including old and newly added translations", async () => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
    new Response(JSON.stringify({ rules: rulesCorpus }), {
      headers: { "Content-Type": "application/json" },
    }),
  );
  const rules = await createHttpGlossaryGateway(fetcher).list();
  expect(rules).toHaveLength(rulesCorpus.length);
  expect(new Set(rules.map((rule) => rule.id)).size).toBe(rules.length);
  for (const title of ["Very Large", "Bogota Launchers", "Sentinel Generator"]) {
    const rule = rules.find((entry) => entry.title === title);
    expect(rule?.translation.id).toBe(rule?.id);
    expect(rule?.translation.text).toMatch(/[а-яё]/iu);
  }
});
