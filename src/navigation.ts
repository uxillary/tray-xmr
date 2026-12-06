export type Section = "home" | "statistics" | "activity" | "setup" | "settings";

/** Preserve old links without maintaining competing mining workspaces. */
export function workspaceDestination(path: string, hash = ""): Section {
  const destination = (hash.replace(/^#\/?/, "") || path.replace(/^\//, "")).replace(/\/$/, "").toLowerCase();
  if (destination === "statistics" || destination === "activity" || destination === "settings") return destination;
  if (["setup", "mining-setup"].includes(destination)) return "setup";
  return "home";
}
