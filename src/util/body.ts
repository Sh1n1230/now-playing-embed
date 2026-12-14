/**
 * Discards the body of a fetch response that is not needed.
 *
 * Node's fetch (undici) does not release the connection of an unread response until garbage collection.
 * Repeated retries or failures would pile up connections and cause delays or hangs.
 * https://github.com/nodejs/undici#garbage-collection
 */
export async function discardBody(res: Response): Promise<void> {
  await res.body?.cancel().catch(() => {
    // A failed cancel does not affect releasing the connection, so ignore it
  });
}
