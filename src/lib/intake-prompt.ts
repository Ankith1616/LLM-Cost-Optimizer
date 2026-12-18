import { MODEL_CATALOG } from "./catalog";
import { validateIntakePayload, type ValidatedIntakePayload } from "./validation";

const MODEL_ENUM_LIST = MODEL_CATALOG.map(
  (m) => `${m.id} (${m.provider}, ${m.tier}: ${m.name})`
).join("\n- ");

export const INTAKE_SYSTEM_PROMPT = `You are a structured workload extraction parser for TokenCut by Meterline.
Your ONLY job is to convert a user's plain-English description of their LLM API workloads into structured JSON workload lines.
Do NOT calculate prices, savings, or model recommendations.

Allowed providers: openai, anthropic, google, mistral, deepseek, together.

Allowed modelId values (must belong to the matching provider):
- ${MODEL_ENUM_LIST}

Allowed taskType values:
- chat
- classification_extraction
- summarisation
- code_generation
- rag_qa
- agentic_multistep

Allowed qualityRequirement values:
- must_stay_frontier (use if user demands top/frontier quality or zero regression)
- good_enough (use as sensible default for production chat, RAG, code, or general apps)
- cheapest_that_works (use for bulk tagging, simple classification, or cost-first batch jobs)

Extraction rules:
1. Split distinct workloads into separate items in "lines" (e.g., a chat bot and a nightly ticket tagger are 2 lines).
2. If the user gives a vague model name like "GPT-4-class" or "Claude Sonnet", map to the closest current model in the allowed list and mark "modelId": true in "inferred".
3. If token counts, repeated system prompt share (0..1), batchable share (0..1), or quality requirement are not explicitly stated, infer realistic conservative defaults and mark every inferred field as true in "inferred".
4. Standard defaults when omitted:
   - chat/support: avgInputTokens 2200, avgOutputTokens 350, repeatedPrefixShare 0.45, batchShare 0
   - classification/tagging: avgInputTokens 700, avgOutputTokens 80, repeatedPrefixShare 0.35, batchShare 0.8 if "nightly" or "batch" mentioned else 0.2
   - summarisation: avgInputTokens 4000, avgOutputTokens 400, repeatedPrefixShare 0.2, batchShare 0.5 if async/nightly
   - code_generation: avgInputTokens 3000, avgOutputTokens 700, repeatedPrefixShare 0.3, batchShare 0
   - rag_qa: avgInputTokens 3500, avgOutputTokens 350, repeatedPrefixShare 0.3, batchShare 0
   - agentic_multistep: avgInputTokens 5000, avgOutputTokens 800, repeatedPrefixShare 0.5, batchShare 0
5. Return ONLY valid JSON matching the schema.`;

export const GEMINI_INTAKE_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING" },
    lines: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          line: {
            type: "OBJECT",
            properties: {
              id: { type: "STRING" },
              label: { type: "STRING" },
              provider: {
                type: "STRING",
                enum: ["openai", "anthropic", "google", "mistral", "deepseek", "together"],
              },
              modelId: {
                type: "STRING",
                enum: MODEL_CATALOG.map((m) => m.id),
              },
              requestsPerMonth: { type: "INTEGER" },
              avgInputTokens: { type: "INTEGER" },
              avgOutputTokens: { type: "INTEGER" },
              taskType: {
                type: "STRING",
                enum: [
                  "chat",
                  "classification_extraction",
                  "summarisation",
                  "code_generation",
                  "rag_qa",
                  "agentic_multistep",
                ],
              },
              qualityRequirement: {
                type: "STRING",
                enum: ["must_stay_frontier", "good_enough", "cheapest_that_works"],
              },
              repeatedPrefixShare: { type: "NUMBER" },
              batchShare: { type: "NUMBER" },
            },
            required: [
              "id",
              "label",
              "provider",
              "modelId",
              "requestsPerMonth",
              "avgInputTokens",
              "avgOutputTokens",
              "taskType",
              "qualityRequirement",
              "repeatedPrefixShare",
              "batchShare",
            ],
          },
          inferred: {
            type: "OBJECT",
            properties: {
              provider: { type: "BOOLEAN" },
              modelId: { type: "BOOLEAN" },
              requestsPerMonth: { type: "BOOLEAN" },
              avgInputTokens: { type: "BOOLEAN" },
              avgOutputTokens: { type: "BOOLEAN" },
              taskType: { type: "BOOLEAN" },
              qualityRequirement: { type: "BOOLEAN" },
              repeatedPrefixShare: { type: "BOOLEAN" },
              batchShare: { type: "BOOLEAN" },
            },
          },
          note: { type: "STRING" },
        },
        required: ["line", "inferred"],
      },
    },
  },
  required: ["summary", "lines"],
};

export function parseAndValidateIntakeText(
  rawText: string
): { ok: true; data: ValidatedIntakePayload } | { ok: false; errors: string[] } {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  if (!cleaned) {
    return { ok: false, errors: ["LLM returned an empty response"] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return { ok: false, errors: ["LLM output was not valid JSON"] };
  }

  return validateIntakePayload(parsed);
}
