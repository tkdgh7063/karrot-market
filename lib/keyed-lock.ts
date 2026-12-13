/**
 * Runs tasks with the same key one after another, in this Node.js process.
 *
 * Node runs JavaScript on one thread, but an async function gives up the
 * thread at every `await`, so two requests can both pass a "count, then
 * create" check before either one creates. Chaining the tasks of one key
 * on a Promise makes the second request start only after the first ends.
 *
 * Limit: this only works inside one process. With several server
 * instances the lock has to live outside (e.g. Redis or a DB lock).
 */
const tails = new Map<string, Promise<unknown>>();

export async function withKeyLock<T>(
  key: string,
  task: () => Promise<T>,
): Promise<T> {
  const previous = tails.get(key) ?? Promise.resolve();
  const run = previous.then(task, task);
  const tail = run.catch(() => undefined);
  tails.set(key, tail);
  try {
    return await run;
  } finally {
    // drop the entry once nothing else has queued behind this task
    if (tails.get(key) === tail) tails.delete(key);
  }
}
