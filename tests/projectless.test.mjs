import assert from "node:assert/strict";
import test from "node:test";

test("projectless workspaces never inherit a project's key or remote host", async () => {
  const { projectBucket, matchesFilters } = await import("../shared/filters.ts");
  const a = { project: null, hostId: "A" };
  const b = { project: null, hostId: "B" };
  const key = projectBucket(a);
  assert.notEqual(key, projectBucket(b));
  assert.notEqual(key, projectBucket({ ...a, project: { key: '["A","no-project"]' } }));
  assert.equal(matchesFilters(a, { hosts: [], projects: [key], labels: [] }), true);
  assert.equal(matchesFilters(b, { hosts: [], projects: [key], labels: [] }), false);
});

test("real project keys and project filters are unchanged", async () => {
  const { projectBucket, matchesFilters, matchesSearch } = await import("../shared/filters.ts");
  const standalone = { hostId: "A", project: null, projectDisplayName: null, labels: [], name: "Scratch" };
  const normal = { ...standalone, project: { key: "real" } };
  const filters = { hosts: [], projects: ["real"], labels: [] };
  assert.equal(projectBucket(normal), "real");
  assert.equal(matchesFilters(normal, filters), true);
  assert.equal(matchesFilters(standalone, filters), false);
  assert.equal(matchesFilters(standalone, { ...filters, projects: [] }), true);
  assert.equal(matchesSearch(standalone, "scratch", "A"), true);
  assert.equal(matchesSearch(standalone, "missing", "A"), false);
});
