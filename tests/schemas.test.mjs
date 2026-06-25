import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCHEMA_DIR = path.join(ROOT, "plugins", "codex", "schemas");

function loadSchema(name) {
  return JSON.parse(fs.readFileSync(path.join(SCHEMA_DIR, name), "utf8"));
}

function assertSharedReviewCore(schema) {
  assert.equal(schema.type, "object");
  assert.equal(schema.additionalProperties, false);
  assert.deepEqual(schema.required, ["verdict", "summary", "findings", "next_steps"]);
  assert.deepEqual(schema.properties.verdict.enum, ["approve", "needs-attention"]);
  assert.equal(schema.properties.findings.type, "array");
  assert.equal(schema.properties.findings.items.additionalProperties, false);
}

test("plan-review schema enforces the shared core and plan finding contract", () => {
  const schema = loadSchema("plan-review-output.schema.json");
  assertSharedReviewCore(schema);

  const item = schema.properties.findings.items;
  assert.deepEqual(item.required, [
    "category",
    "severity",
    "title",
    "plan_ref",
    "body",
    "confidence",
    "recommendation"
  ]);
  assert.deepEqual(item.properties.category.enum, [
    "missing-step",
    "wrong-approach",
    "unhandled-case",
    "risky-assumption",
    "sequencing",
    "scope",
    "testability"
  ]);
  assert.deepEqual(item.properties.severity.enum, ["critical", "high", "medium", "low"]);
  assert.equal(item.properties.confidence.type, "number");
  assert.equal(item.properties.confidence.minimum, 0);
  assert.equal(item.properties.confidence.maximum, 1);
  // Plan findings have no file/line fields.
  assert.equal(item.properties.file, undefined);
  assert.equal(item.properties.line_start, undefined);
});

test("code-vs-plan schema enforces the shared core and deviation finding contract", () => {
  const schema = loadSchema("code-vs-plan-output.schema.json");
  assertSharedReviewCore(schema);

  const item = schema.properties.findings.items;
  assert.deepEqual(item.required, [
    "deviation_type",
    "severity",
    "plan_expectation",
    "code_actual",
    "location",
    "plan_ref",
    "justified",
    "body",
    "recommendation"
  ]);
  assert.deepEqual(item.properties.deviation_type.enum, ["missing", "extra", "divergent", "partial"]);
  assert.deepEqual(item.properties.severity.enum, ["critical", "high", "medium", "low"]);
  assert.equal(item.properties.justified.type, "boolean");
});
