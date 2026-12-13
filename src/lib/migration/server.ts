import { headers } from "next/headers";
import { parseMode, readMigrationConfig, serverNow, type MigrationConfig } from "./config";
import { MODE_HEADER, PENDING_HEADER } from "./constants";
import { isNewHomeLive, resolveMigrationMode, type MigrationState } from "./mode";

export type MigrationView = {
  config: MigrationConfig;
  now: Date;
  mode: MigrationState["mode"];
  cutoverPending: boolean;
  newHomeLive: boolean;
};

/**
 * The migration state for the current request. Reading headers() makes the
 * calling page dynamic, which is what we want: a cached page could keep
 * showing yesterday's mode after a scheduled switch.
 */
export async function getMigrationView(): Promise<MigrationView> {
  const h = await headers();
  const config = readMigrationConfig();
  const now = serverNow();
  const fromProxy = parseMode(h.get(MODE_HEADER));
  const state = fromProxy
    ? { mode: fromProxy, cutoverPending: h.get(PENDING_HEADER) === "1" }
    : resolveMigrationMode(config, now);
  return {
    config,
    now,
    mode: state.mode,
    cutoverPending: state.cutoverPending,
    newHomeLive:
      isNewHomeLive(config, now) || state.mode === "MIGRATED" || state.mode === "PERMANENT_REDIRECT",
  };
}
