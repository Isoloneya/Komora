/**
 * Черга офлайн-змін (AC-13):
 * зберігає мутації при відсутності мережі та надсилає їх після відновлення зʼєднання.
 */
export interface QueuedMutation<TPayload = unknown> {
  id: string;
  type: string;
  payload: TPayload;
  createdAt: number;
}

export interface QueueStorage {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
}

export class OfflineMutationQueue {
  private readonly storageKey: string;
  private readonly storage: QueueStorage;

  constructor(storage: QueueStorage, storageKey = 'komora_offline_queue') {
    this.storage = storage;
    this.storageKey = storageKey;
  }

  async getAll(): Promise<QueuedMutation[]> {
    const raw = await this.storage.getItem(this.storageKey);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  async enqueue<TPayload>(type: string, payload: TPayload): Promise<QueuedMutation<TPayload>> {
    const queue = await this.getAll();
    const mutation: QueuedMutation<TPayload> = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      type,
      payload,
      createdAt: Date.now(),
    };
    queue.push(mutation);
    await this.storage.setItem(this.storageKey, JSON.stringify(queue));
    return mutation;
  }

  async flush(
    executor: (mutation: QueuedMutation) => Promise<void>
  ): Promise<{ processed: number; remaining: number }> {
    const queue = await this.getAll();
    const remaining: QueuedMutation[] = [];
    let processed = 0;

    for (let i = 0; i < queue.length; i += 1) {
      const item = queue[i];
      try {
        await executor(item);
        processed += 1;
      } catch {
        // Зупиняємося на першій мережевій помилці, зберігаючи порядок решти операцій
        remaining.push(...queue.slice(i));
        break;
      }
    }

    await this.storage.setItem(this.storageKey, JSON.stringify(remaining));
    return { processed, remaining: remaining.length };
  }

  async clear(): Promise<void> {
    await this.storage.setItem(this.storageKey, '[]');
  }
}
