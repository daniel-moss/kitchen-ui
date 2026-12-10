import { useSyncExternalStore } from "react";

import SourceAvatar, { SOURCE_LOGOS } from "../../content/sources";
import { JOB_SOURCES } from "../../data/db";
import { JobSource } from "../../data/db/types";

// The company's job sources — ONE list for the New job form, Job Details and
// everything that shows a job's source (Figma "Select Lists", Sources page
// 13058-25181).
//
// Three kinds: "Direct" (always there), the built-in integrations, and the
// sources the company adds itself with "Add source". There is no "Other"
// (Daniel, 2026-12-10): adding a source replaces it.

export const DIRECT_SOURCE_ID = "direct";

// Sources created in the demo. Module scope, so a source made in one form is
// known to the other one (a reload starts fresh).
let created: JobSource[] = [];
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const addJobSource = (source: JobSource) => {
  created = [...created, source];
  listeners.forEach((listener) => listener());
};

export const allJobSources = (): JobSource[] => [...JOB_SOURCES, ...created];

export const jobSourceById = (id: string): JobSource | undefined => allJobSources().find((source) => source.id === id);

/** Two sources cannot have the same name. */
export const isSourceNameTaken = (name: string): boolean => {
  const typed = name.trim().toLowerCase();
  return typed !== "" && allJobSources().some((source) => source.name.toLowerCase() === typed);
};

/**
 * What a source list search matches. The abbreviation is searchable but never
 * shown next to the name (Daniel, 2026-12-10): it stands in for a name that is
 * not there (PDF, accounting), so beside the name it only repeats it.
 */
export const jobSourceSearchText = (source: JobSource): string => [source.name, source.prefix].filter(Boolean).join(" ");

/** The name by id, "" for an unknown source. */
export const jobSourceNameById = (id: string): string => jobSourceById(id)?.name ?? "";

const byName = (a: JobSource, b: JobSource) => a.name.localeCompare(b.name);

/** The list's groups: Direct · integrations A→Z · the company's own A→Z. Empty ones are left out. */
export const useJobSourceGroups = (): JobSource[][] => {
  const own = useSyncExternalStore(subscribe, () => created);
  return [
    JOB_SOURCES.filter((source) => source.id === DIRECT_SOURCE_ID),
    JOB_SOURCES.filter((source) => source.id !== DIRECT_SOURCE_ID).sort(byName),
    [...own].sort(byName),
  ].filter((group) => group.length > 0);
};

/**
 * The integration's logo. "Direct" and the company's own sources have none.
 * `showTooltip` is off in a SelectList: the row already says the name.
 */
export const jobSourceAvatar = (sourceId: string, showTooltip = true) =>
  SOURCE_LOGOS[sourceId] != null ? <SourceAvatar source={sourceId} size="xs" showTooltip={showTooltip} /> : undefined;
