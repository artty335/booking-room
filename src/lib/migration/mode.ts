import type { MigrationConfig, MigrationMode } from "./config";

export type MigrationState = {
  mode: MigrationMode;
  /** Why this mode was chosen — shown on the status page and in tests. */
  reason:
    | "before-announcement"
    | "announcement-window"
    | "cutover-waiting-for-ready"
    | "migrated-window"
    | "permanent-redirect"
    | "override"
    | "override-blocked-not-ready"
    | "preview";
  /** True once the cutover time has passed but MIGRATION_READY is still false. */
  cutoverPending: boolean;
};

const needsReady = (mode: MigrationMode) =>
  mode === "MIGRATED" || mode === "PERMANENT_REDIRECT";

/**
 * Decide the migration mode from the server clock. Pure function: `now` is
 * always passed in so tests can pin any instant.
 *
 * Rules, in order:
 *  1. A preview mode (dev/staging or an admin) wins, but still can't open the
 *     cutover modes unless MIGRATION_READY is true.
 *  2. MIGRATION_MODE_OVERRIDE wins over the schedule, with the same READY gate.
 *  3. Otherwise the schedule: NORMAL → ANNOUNCEMENT → MIGRATED → PERMANENT_REDIRECT.
 *     Reaching the cutover time without READY keeps ANNOUNCEMENT running.
 */
export function resolveMigrationMode(
  config: MigrationConfig,
  now: Date,
  preview: MigrationMode | null = null,
): MigrationState {
  const t = now.getTime();
  const cutoverReached = t >= config.cutoverAt.getTime();
  const cutoverPending = cutoverReached && !config.ready;

  const forced = preview ?? config.override;
  if (forced) {
    if (needsReady(forced) && !config.ready) {
      return { mode: "ANNOUNCEMENT", reason: "override-blocked-not-ready", cutoverPending };
    }
    return { mode: forced, reason: preview ? "preview" : "override", cutoverPending };
  }

  if (t < config.announcementAt.getTime()) {
    return { mode: "NORMAL", reason: "before-announcement", cutoverPending: false };
  }
  if (!cutoverReached) {
    return { mode: "ANNOUNCEMENT", reason: "announcement-window", cutoverPending: false };
  }
  if (!config.ready) {
    return { mode: "ANNOUNCEMENT", reason: "cutover-waiting-for-ready", cutoverPending: true };
  }
  if (t < config.redirectAt.getTime()) {
    return { mode: "MIGRATED", reason: "migrated-window", cutoverPending: false };
  }
  return { mode: "PERMANENT_REDIRECT", reason: "permanent-redirect", cutoverPending: false };
}

/** Is the new home open for business (Wrapped promo, links to it, …)? */
export function isNewHomeLive(config: MigrationConfig, now: Date): boolean {
  return config.ready && now.getTime() >= config.cutoverAt.getTime();
}
