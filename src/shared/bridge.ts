import type { Request, Studio } from "./studio";

// Only expose named operations to the renderer, regardless of transport.
export function createStudio(invoke: <T>(request: Request) => Promise<T>): Studio {
  return {
    rollouts: () => invoke({ method: "rollouts", data: undefined }),
    open: (data) => invoke({ method: "open", data }),
    entry: (data) => invoke({ method: "entry", data }),
    backups: (data) => invoke({ method: "backups", data }),
    createBackup: (data) => invoke({ method: "createBackup", data }),
    save: (data) => invoke({ method: "save", data }),
    deleteBackup: (data) => invoke({ method: "deleteBackup", data }),
    restore: (data) => invoke({ method: "restore", data }),
  };
}
