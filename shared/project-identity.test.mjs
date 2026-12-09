import assert from "node:assert/strict";
import { test } from "node:test";
import { buildProjectIdentityMaps, projectPlacementKey } from "./project-identity.ts";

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
