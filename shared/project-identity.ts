export interface ProjectIdentityPlacement {
  readonly hostId: string;
  readonly projectId: string;
  readonly projectKey?: string | null;
}

export interface ProjectIdentityMaps {
  /** Host-qualified ProjectRef.key to the native logical-project view key. */
  readonly identityByProjectKey: ReadonlyMap<string, string>;
  /** Logical-project view key to every host-qualified key that maps to it, in first-seen order. */
  readonly aliasesByIdentity: ReadonlyMap<string, readonly string[]>;
}

export function projectPlacementKey(hostId: string, projectId: string): string {
  return JSON.stringify([hostId, projectId]);
}

function allocatePlacementKey(
  hostId: string,
  projectId: string,
  allocatedViewKeys: Set<string>,
): string {
  const legacyKey = projectPlacementKey(hostId, projectId);
  if (!allocatedViewKeys.has(legacyKey)) {
    allocatedViewKeys.add(legacyKey);
    return legacyKey;
  }
  for (let suffix = 0; ; suffix += 1) {
    const collisionKey = JSON.stringify(["placement", hostId, projectId, suffix]);
    if (allocatedViewKeys.has(collisionKey)) continue;
    allocatedViewKeys.add(collisionKey);
    return collisionKey;
  }
}

/**
 * Matches Paseo's native workspace-structure boundary: a persisted projectKey joins projects only
 * when it is unique within each host; duplicates keep a placement key. Every shared key is reserved
 * before placement keys are allocated so the two identity spaces cannot collide.
 */
export function buildProjectIdentityMaps(
  placements: readonly ProjectIdentityPlacement[],
): ProjectIdentityMaps {
  const byPlacement = new Map<string, { hostId: string; projectId: string; sharedKey: string | null }>();
  for (const placement of placements) {
    byPlacement.set(projectPlacementKey(placement.hostId, placement.projectId), {
      hostId: placement.hostId,
      projectId: placement.projectId,
      sharedKey: placement.projectKey || null,
    });
  }

  const countsByHost = new Map<string, Map<string, Set<string>>>();
  const allocatedViewKeys = new Set<string>();
  for (const { hostId, projectId, sharedKey } of byPlacement.values()) {
    if (!sharedKey) continue;
    allocatedViewKeys.add(sharedKey);
    const counts = countsByHost.get(hostId) ?? new Map<string, Set<string>>();
    countsByHost.set(hostId, counts);
    const projectIds = counts.get(sharedKey) ?? new Set<string>();
    counts.set(sharedKey, projectIds);
    projectIds.add(projectId);
  }

  const identityByProjectKey = new Map<string, string>();
  const mutableAliases = new Map<string, string[]>();
  for (const [placementKey, { hostId, projectId, sharedKey }] of byPlacement) {
    const canUseSharedKey = sharedKey !== null && countsByHost.get(hostId)?.get(sharedKey)?.size === 1;
    const identity = canUseSharedKey
      ? sharedKey
      : allocatePlacementKey(hostId, projectId, allocatedViewKeys);
    identityByProjectKey.set(placementKey, identity);
    const aliases = mutableAliases.get(identity) ?? [];
    aliases.push(placementKey);
    mutableAliases.set(identity, aliases);
  }
  return { identityByProjectKey, aliasesByIdentity: mutableAliases };
}

/** Resolves an SDK host-qualified ProjectRef key, never a persisted canonical key. */
export function rawProjectIdentity(maps: ProjectIdentityMaps, key: string): string {
  return maps.identityByProjectKey.get(key) ?? key;
}

/** Resolves a stored key, preserving an existing canonical identity across placement-shaped collisions. */
export function persistedProjectIdentity(maps: ProjectIdentityMaps, key: string): string {
  return maps.aliasesByIdentity.has(key) ? key : rawProjectIdentity(maps, key);
}
