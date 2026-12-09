import assert from "node:assert/strict";
import { test } from "node:test";
import { buildProjectIdentityMaps, persistedProjectIdentity, projectPlacementKey, rawProjectIdentity } from "./project-identity.ts";
import { translateGroupsDocument } from "./groups.ts";

test("the same logical project joins across hosts while a different repository stays separate", () => {
  const { identityByProjectKey, aliasesByIdentity } = buildProjectIdentityMaps([
    { hostId: "desktop-office", projectId: "prj_desktop_skills", projectKey: "remote:code.byted.org/xiayan.cn/skills" },
    { hostId: "macbook-pro", projectId: "prj_mac_skills", projectKey: "remote:code.byted.org/xiayan.cn/skills" },
    { hostId: "macbook-pro", projectId: "prj_mine_skills", projectKey: "remote:github.com/yanickxia/skills" },
  ]);
  const shared = "remote:code.byted.org/xiayan.cn/skills";
  const other = "remote:github.com/yanickxia/skills";
  const desktop = projectPlacementKey("desktop-office", "prj_desktop_skills");
  const mac = projectPlacementKey("macbook-pro", "prj_mac_skills");
  const mine = projectPlacementKey("macbook-pro", "prj_mine_skills");
  assert.equal(identityByProjectKey.get(desktop), shared);
  assert.equal(identityByProjectKey.get(mac), shared);
  assert.equal(identityByProjectKey.get(mine), other);
  assert.notEqual(shared, other);
  assert.deepEqual(aliasesByIdentity.get(shared), [desktop, mac]);
});

test("duplicate registrations within one host keep placement identities without blocking another host's valid shared key", () => {
  const { identityByProjectKey } = buildProjectIdentityMaps([
    { hostId: "desktop-office", projectId: "prj_first", projectKey: "shared" },
    { hostId: "desktop-office", projectId: "prj_duplicate", projectKey: "shared" },
    { hostId: "desktop-office", projectId: "prj_first", projectKey: "shared" },
    { hostId: "macbook-pro", projectId: "prj_mac", projectKey: "shared" },
  ]);
  const first = identityByProjectKey.get(projectPlacementKey("desktop-office", "prj_first"));
  const duplicate = identityByProjectKey.get(projectPlacementKey("desktop-office", "prj_duplicate"));
  assert.notEqual(first, duplicate);
  assert.notEqual(first, "shared");
  assert.notEqual(duplicate, "shared");
  assert.equal(identityByProjectKey.get(projectPlacementKey("macbook-pro", "prj_mac")), "shared");
});

test("placement allocation cannot collide with a valid shared key", () => {
  const collision = projectPlacementKey("desktop-office", "prj_local");
  const { identityByProjectKey } = buildProjectIdentityMaps([
    { hostId: "desktop-office", projectId: "prj_local" },
    { hostId: "macbook-pro", projectId: "prj_remote", projectKey: collision },
  ]);
  assert.notEqual(identityByProjectKey.get(collision), collision);
  assert.equal(identityByProjectKey.get(projectPlacementKey("macbook-pro", "prj_remote")), collision);
});

test("missing shared keys keep stable host-qualified placement identities", () => {
  const placement = { hostId: "desktop-office", projectId: "prj_local" };
  const key = projectPlacementKey(placement.hostId, placement.projectId);
  const { identityByProjectKey, aliasesByIdentity } = buildProjectIdentityMaps([placement, placement]);
  assert.equal(identityByProjectKey.get(key), key);
  assert.deepEqual(aliasesByIdentity.get(key), [key]);
});

test("a placement-shaped canonical key is not re-resolved into the colliding project", () => {
  const rawA = projectPlacementKey("desktop-office", "prj_a");
  const rawB = projectPlacementKey("desktop-office", "prj_b");
  const maps = buildProjectIdentityMaps([
    { hostId: "desktop-office", projectId: "prj_a", projectKey: rawB },
    { hostId: "desktop-office", projectId: "prj_b" },
  ]);
  const identityB = maps.identityByProjectKey.get(rawB);
  assert.notEqual(identityB, rawB);
  assert.equal(rawProjectIdentity(maps, rawB), identityB);
  assert.equal(persistedProjectIdentity(maps, rawB), rawB);
  assert.equal(persistedProjectIdentity(maps, rawA), rawB);
  const translated = translateGroupsDocument(
    { groups: [], membership: { [rawB]: "group-a" }, projectOrder: [rawB] },
    (key) => persistedProjectIdentity(maps, key),
  );
  assert.deepEqual(translated.membership, { [rawB]: "group-a" });
  assert.notEqual(persistedProjectIdentity(maps, maps.aliasesByIdentity.get(identityB)[0]), identityB);
});
