import { glossaryResponseSchema } from "../../src/application/glossary/glossary-contract";
import { rulesCorpus } from "../../worker/rules-corpus.generated";

const { rules } = glossaryResponseSchema.parse({ rules: rulesCorpus });
if (new Set(rules.map((rule) => rule.id)).size !== rules.length) {
  throw new Error("Published glossary contains duplicate rule IDs.");
}
if (rules.some((rule) => rule.id !== rule.translation.id)) {
  throw new Error("Published glossary translation IDs do not match their rules.");
}
console.log(`Validated ${rules.length} rules against the client glossary contract.`);
