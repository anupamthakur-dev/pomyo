import type { Preferences } from "../../settings";
import type { Todo } from "../../todos/collection";
import type { SessionRecord } from "../../timer/engine/types";
import type { TimerCheckpoint } from "../../timer/engine/checkpoint";

export interface UserTodoRecord extends Todo {
  readonly userId: string;
  readonly updatedAt: number;
  /** Last server version observed for compare-and-swap writes. */
  readonly syncVersion?: number;
}

export interface UserSessionRecord extends SessionRecord {
  readonly userId: string;
}

export interface UserPreferencesRecord {
  readonly userId: string;
  readonly preferences: Preferences;
  readonly updatedAt: number;
  /** Last server version observed for compare-and-swap writes. */
  readonly syncVersion?: number;
}

/** Device-local checkpoint, scoped to the signed-in account on this browser. */
export interface UserTimerCheckpointRecord {
  readonly userId: string;
  readonly checkpointId: string;
  readonly checkpoint: TimerCheckpoint;
  readonly updatedAt: number;
}

export type OutboxEntity = "todo" | "session" | "preferences";
export type OutboxOperation = "upsert" | "delete";
export type OutboxStatus = "pending" | "processing" | "blocked";

/** A durable mutation waiting to be delivered to the cloud sync layer. */
export interface OutboxMutation {
  readonly id: string;
  readonly userId: string;
  /** Stable per logical mutation. Re-enqueueing it returns the existing entry. */
  readonly idempotencyKey: string;
  readonly entity: OutboxEntity;
  readonly operation: OutboxOperation;
  readonly recordId: string;
  readonly payload?: unknown;
  readonly createdAt: number;
  readonly attempts: number;
  readonly nextAttemptAt: number;
  readonly status: OutboxStatus;
  readonly leaseUntil: number | null;
  readonly lastError?: string;
}

export interface EnqueueMutationInput {
  readonly id: string;
  readonly userId: string;
  readonly idempotencyKey: string;
  readonly entity: OutboxEntity;
  readonly operation: OutboxOperation;
  readonly recordId: string;
  readonly payload?: unknown;
  readonly createdAt?: number;
  readonly nextAttemptAt?: number;
}

export interface RetryMutationInput {
  readonly nextAttemptAt: number;
  readonly lastError?: string;
}
