export function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

export function transactionResult(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB transaction aborted."));
    transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB transaction failed."));
  });
}

/**
 * Runs a callback inside one transaction. Throwing or rejecting aborts the
 * transaction, so callers never observe a partially committed repository write.
 */
export async function runInTransaction<T>(
  database: IDBDatabase,
  stores: string | string[],
  mode: IDBTransactionMode,
  operation: (transaction: IDBTransaction) => Promise<T> | T,
): Promise<T> {
  const transaction = database.transaction(stores, mode);
  const completed = transactionResult(transaction);
  try {
    const result = await operation(transaction);
    await completed;
    return result;
  } catch (error) {
    try { transaction.abort(); } catch { /* It may already be inactive or aborted. */ }
    await completed.catch(() => undefined);
    throw error;
  }
}

export function assertUserId(userId: string): void {
  if (typeof userId !== "string" || userId.trim().length === 0) {
    throw new Error("A valid user ID is required for authenticated persistence.");
  }
}
