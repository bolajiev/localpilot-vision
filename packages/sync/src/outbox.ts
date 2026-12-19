import { AuraError } from '@aura/core'

export interface OutboxOperation {
  id: string
  description: string
  attempts: number
  lastError?: string
}

export interface OutboxExecutor {
  (operation: OutboxOperation): Promise<void>
}

export type OutboxState = 'idle' | 'syncing' | 'synced' | 'error'

/**
 * Tiny append-only retry outbox used by clients to surface sync failures and
 * offer an explicit Retry button. Operations stay queued across failed flushes
 * and are retried in order.
 */
export class SyncOutbox {
  private queue: OutboxOperation[] = []
  private state: OutboxState = 'idle'
  private lastError: string | null = null
  private readonly listeners = new Set<(state: OutboxState, pending: number, lastError: string | null) => void>()

  subscribe(listener: (state: OutboxState, pending: number, lastError: string | null) => void): () => void {
    this.listeners.add(listener)
    listener(this.state, this.queue.length, this.lastError)
    return () => this.listeners.delete(listener)
  }

  private notify(): void {
    for (const listener of this.listeners) listener(this.state, this.queue.length, this.lastError)
  }

  enqueue(operation: Omit<OutboxOperation, 'attempts'>): void {
    if (!this.queue.some((item) => item.id === operation.id)) {
      this.queue.push({ ...operation, attempts: 0 })
    }
    if (this.state === 'error') this.state = 'idle'
    this.notify()
  }

  getState(): { state: OutboxState; pending: number; lastError: string | null } {
    return { state: this.state, pending: this.queue.length, lastError: this.lastError }
  }

  async flush(executor: OutboxExecutor): Promise<{ ok: boolean; pending: number; error?: string }> {
    if (this.queue.length === 0) {
      this.state = 'synced'
      this.lastError = null
      this.notify()
      return { ok: true, pending: 0 }
    }
    this.state = 'syncing'
    this.lastError = null
    this.notify()

    while (this.queue.length > 0) {
      const operation = this.queue[0]
      if (!operation) break
      try {
        await executor(operation)
        this.queue.shift()
      } catch (error) {
        operation.attempts += 1
        const message = error instanceof AuraError ? error.userMessage : error instanceof Error ? error.message : String(error)
        operation.lastError = message
        this.lastError = message
        this.state = 'error'
        this.notify()
        return { ok: false, pending: this.queue.length, error: message }
      }
    }
    this.state = 'synced'
    this.lastError = null
    this.notify()
    return { ok: true, pending: 0 }
  }
}
