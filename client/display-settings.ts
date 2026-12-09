import { useSettings } from "@getpaseo/plugin/client";
import { useCallback } from "react";
import {
  type DisplaySettings,
  type FieldPlacement,
  type HostColor,
  type RowField,
  type SortOrder,
  deviceDisplaySettings,
  displaySettings,
} from "../shared/display-settings";
import { type FilterKind, type Filters, filtersSchema, toggleEntry } from "../shared/filters";
import { translateKeys } from "../shared/groups";
import { useCopyDeviceToHost } from "./copy-to-host";

const NO_FILTERS: Filters = filtersSchema.parse(undefined);

/**
 * Host-scoped display settings (shared across devices) plus setters for a field's placement and the view
 * options, and the device-scoped filters with their setters.
 */
export function useDisplaySettings(resolveProjectKey: (key: string) => string = (key) => key) {
  const state = useSettings(displaySettings);
  const device = useSettings(deviceDisplaySettings);
  useCopyDeviceToHost(displaySettings, state, device);
  const normalizeFilters = useCallback(
    (filters: Filters): Filters => ({ ...filters, projects: translateKeys(filters.projects, resolveProjectKey) }),
    [resolveProjectKey],
  );
  const filters = device.status === "ready" ? normalizeFilters(device.values.filters) : NO_FILTERS;
  const update = useCallback(
    (patch: (values: DisplaySettings) => DisplaySettings): Promise<boolean> => {
      if (state.status !== "ready") return Promise.resolve(false);
      return state.save(patch(state.values), state.revision);
    },
    [state],
  );
  const setFieldPlacement = useCallback(
    (field: RowField, placement: FieldPlacement): Promise<boolean> =>
      update((values) => ({ ...values, fields: { ...values.fields, [field]: placement } })),
    [update],
  );
  const setOption = useCallback(
    <Key extends Exclude<keyof DisplaySettings, "fields">>(key: Key, value: DisplaySettings[Key]): Promise<boolean> =>
      update((values) => ({ ...values, [key]: value })),
    [update],
  );
  const setHostColor = useCallback(
    (serverId: string, color: HostColor): Promise<boolean> =>
      update((values) => ({ ...values, hostColors: { ...values.hostColors, [serverId]: color } })),
    [update],
  );
  const updateFilters = useCallback(
    (patch: (current: Filters) => Filters): Promise<boolean> => {
      if (device.status !== "ready") return Promise.resolve(false);
      const current = normalizeFilters(device.values.filters);
      const next = normalizeFilters(patch(current));
      return device.save({ ...device.values, filters: next }, device.revision);
    },
    [device, normalizeFilters],
  );
  /** Toggles one key in a filter's stored list (stale keys stay, as in Paseo). */
  const toggleFilter = useCallback(
    (kind: FilterKind, key: string): Promise<boolean> =>
      updateFilters((current) => ({ ...current, [kind]: toggleEntry(current[kind], key) })),
    [updateFilters],
  );
  /** Clears one filter, or every filter when no kind is given. */
  const clearFilters = useCallback(
    (kind?: FilterKind): Promise<boolean> =>
      updateFilters((current) => (kind ? { ...current, [kind]: [] } : { hosts: [], projects: [], labels: [] })),
    [updateFilters],
  );
  /**
   * The Order row: "manual" turns drag order on and keeps the sort value for undragged workspaces, while a
   * sort choice turns it off. One save, so both fields cannot land on different revisions.
   */
  const setOrder = useCallback(
    (value: SortOrder | "manual"): Promise<boolean> =>
      value === "manual"
        ? update((values) => ({ ...values, manualOrder: true }))
        : update((values) => ({ ...values, manualOrder: false, sort: value })),
    [update],
  );
  return { state, filters, setFieldPlacement, setOption, setHostColor, setOrder, toggleFilter, clearFilters };
}
