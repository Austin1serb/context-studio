import type { Worker } from "node:worker_threads";
import type { Job, Reply, Request } from "../shared/studio";

export function historyClient(worker: Worker) {
  const pending = new Map<
    number,
    { resolve: (result: unknown) => void; reject: (error: Error) => void }
  >();
  let nextId = 0;
  let failure: Error | undefined;
  function fail(error: Error) {
    failure ??= error;
    for (const job of pending.values()) job.reject(error);
    pending.clear();
  }
  worker.on("error", fail);
  worker.on("exit", () => fail(new Error("History worker stopped. Restart Context Studio.")));
  worker.on("message", (reply: Reply) => {
    const job = pending.get(reply.id);
    pending.delete(reply.id);
    if ("error" in reply) job?.reject(new Error(reply.error));
    else job?.resolve(reply.value);
  });
  return (request: Request) =>
    new Promise<unknown>((resolve, reject) => {
      if (failure) throw failure;
      const id = ++nextId;
      worker.postMessage({ id, request } satisfies Job);
      pending.set(id, { resolve, reject });
    });
}
