import test from "node:test";
import assert from "node:assert/strict";

import {
  renderReviewResult,
  renderPlanReviewResult,
  renderCodeVsPlanResult,
  renderStoredJobResult
} from "../plugins/codex/scripts/lib/render.mjs";

test("renderReviewResult degrades gracefully when JSON is missing required review fields", () => {
  const output = renderReviewResult(
    {
      parsed: {
        verdict: "approve",
        summary: "Looks fine."
      },
      rawOutput: JSON.stringify({
        verdict: "approve",
        summary: "Looks fine."
      }),
      parseError: null
    },
    {
      reviewLabel: "Adversarial Review",
      targetLabel: "working tree diff"
    }
  );

  assert.match(output, /Codex returned JSON with an unexpected review shape\./);
  assert.match(output, /Missing array `findings`\./);
  assert.match(output, /Raw final message:/);
});

test("renderStoredJobResult prefers rendered output for structured review jobs", () => {
  const output = renderStoredJobResult(
    {
      id: "review-123",
      status: "completed",
      title: "Codex Adversarial Review",
      jobClass: "review",
      threadId: "thr_123"
    },
    {
      threadId: "thr_123",
      rendered: "# Codex Adversarial Review\n\nTarget: working tree diff\nVerdict: needs-attention\n",
      result: {
        result: {
          verdict: "needs-attention",
          summary: "One issue.",
          findings: [],
          next_steps: []
        },
        rawOutput:
          '{"verdict":"needs-attention","summary":"One issue.","findings":[],"next_steps":[]}'
      }
    }
  );

  assert.match(output, /^# Codex Adversarial Review/);
  assert.doesNotMatch(output, /^\{/);
  assert.match(output, /Codex session ID: thr_123/);
  assert.match(output, /Resume in Codex: codex resume thr_123/);
});

test("renderPlanReviewResult formats plan findings with category and plan ref", () => {
  const output = renderPlanReviewResult(
    {
      parsed: {
        verdict: "needs-attention",
        summary: "The plan skips rollback.",
        findings: [
          {
            category: "missing-step",
            severity: "high",
            title: "No rollback path",
            plan_ref: "Step 4",
            body: "The plan never describes how to revert a failed migration.",
            confidence: 0.8,
            recommendation: "Add an explicit rollback step."
          }
        ],
        next_steps: ["Add a rollback step before shipping."]
      },
      rawOutput: "{}",
      parseError: null
    },
    { reviewLabel: "Plan Review", targetLabel: "implementation plan" }
  );

  assert.match(output, /^# Codex Plan Review/);
  assert.match(output, /Verdict: needs-attention/);
  assert.match(output, /\[high\] No rollback path \(missing-step @ Step 4, confidence 0\.8\)/);
  assert.match(output, /Recommendation: Add an explicit rollback step\./);
  assert.match(output, /Next steps:/);
});

test("renderPlanReviewResult degrades on missing findings array", () => {
  const output = renderPlanReviewResult(
    { parsed: { verdict: "approve", summary: "ok" }, rawOutput: "{}", parseError: null },
    { reviewLabel: "Plan Review", targetLabel: "implementation plan" }
  );
  assert.match(output, /unexpected review shape/);
  assert.match(output, /Missing array `findings`\./);
});

test("renderPlanReviewResult degrades on parse error", () => {
  const output = renderPlanReviewResult(
    { parsed: null, rawOutput: "not json", parseError: "Unexpected token" },
    { reviewLabel: "Plan Review", targetLabel: "implementation plan" }
  );
  assert.match(output, /did not return valid structured JSON/);
  assert.match(output, /Parse error: Unexpected token/);
});

test("renderCodeVsPlanResult formats deviations with type, justification, and plan ref", () => {
  const output = renderCodeVsPlanResult(
    {
      parsed: {
        verdict: "needs-attention",
        summary: "Implementation drops a planned auth check.",
        findings: [
          {
            deviation_type: "missing",
            severity: "critical",
            plan_expectation: "Add an auth check to the endpoint",
            code_actual: "Endpoint has no auth check",
            location: "api.ts:10",
            plan_ref: "Step 2",
            justified: false,
            body: "The planned authorization guard was never implemented.",
            recommendation: "Add the auth check."
          }
        ],
        next_steps: ["Implement the auth guard."]
      },
      rawOutput: "{}",
      parseError: null
    },
    { reviewLabel: "Code-vs-Plan Review", targetLabel: "working tree diff" }
  );

  assert.match(output, /^# Codex Code-vs-Plan Review/);
  assert.match(output, /Verdict: needs-attention/);
  assert.match(output, /\[critical\/missing\] Add an auth check to the endpoint → Endpoint has no auth check \(api\.ts:10, unjustified\)/);
  assert.match(output, /Plan ref: Step 2/);
  assert.match(output, /Recommendation: Add the auth check\./);
});

test("renderCodeVsPlanResult degrades on parse error", () => {
  const output = renderCodeVsPlanResult(
    { parsed: null, rawOutput: "not json", parseError: "Unexpected token" },
    { reviewLabel: "Code-vs-Plan Review", targetLabel: "working tree diff" }
  );
  assert.match(output, /did not return valid structured JSON/);
  assert.match(output, /Parse error: Unexpected token/);
});
