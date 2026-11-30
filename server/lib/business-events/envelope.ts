export const EVENT_SCHEMA_VERSION = 1 as const
export const MAX_EVENT_BYTES = 8_192
export const MAX_DATA_FIELDS = 16

export type EventDataValue = string | number | boolean | null
export type EventData = Record<string, EventDataValue>

export interface BusinessEventV1 {
  schemaVersion: typeof EVENT_SCHEMA_VERSION
  id: string
  source: string
  type: string
  occurredAt: string
  actorId: string
  subjectId: string
  data: EventData
}

export interface CreateBusinessEventInput {
  id: string
  source: string
  type: string
  occurredAt: Date | string
  actorId: string
  subjectId: string
  data: EventData
}

export class EventValidationError extends Error {
  constructor(readonly code: string) {
    super(`Business event rejected: ${code}`)
    this.name = "EventValidationError"
  }
}

const tokenPattern = /^[a-zA-Z0-9][a-zA-Z0-9_.:-]*$/
const sensitiveKeyPattern =
  /email|address|name|comment|content|description|url|link|password|secret|token|authorization|phone|ipAddress/i
const envelopeKeys = [
  "schemaVersion",
  "id",
  "source",
  "type",
  "occurredAt",
  "actorId",
  "subjectId",
  "data",
]

function plainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function token(value: unknown, maxLength: number, code: string): string {
  if (
    typeof value !== "string" ||
    value.length > maxLength ||
    !tokenPattern.test(value)
  ) {
    throw new EventValidationError(code)
  }
  return value
}

function validateData(value: unknown): EventData {
  if (!plainObject(value)) throw new EventValidationError("invalid_data")
  const keys = Object.keys(value).sort()
  if (keys.length > MAX_DATA_FIELDS)
    throw new EventValidationError("too_many_data_fields")
  const data: EventData = {}
  for (const key of keys) {
    if (
      !/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(key) ||
      sensitiveKeyPattern.test(key)
    ) {
      throw new EventValidationError("unsafe_data_key")
    }
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor || !("value" in descriptor))
      throw new EventValidationError("invalid_data")
    const scalar: unknown = descriptor.value
    if (typeof scalar === "string") {
      data[key] = token(scalar, 128, "unsafe_data_value")
    } else if (typeof scalar === "number") {
      if (
        !Number.isFinite(scalar) ||
        Math.abs(scalar) > Number.MAX_SAFE_INTEGER
      ) {
        throw new EventValidationError("invalid_data_number")
      }
      data[key] = scalar
    } else if (scalar === null || typeof scalar === "boolean") {
      data[key] = scalar
    } else {
      throw new EventValidationError("invalid_data_value")
    }
  }
  if (Reflect.ownKeys(value).length !== keys.length)
    throw new EventValidationError("invalid_data")
  return data
}

/** Structural safety only; each product must also enforce its own field allowlist. */
export function validateBusinessEvent(value: unknown): BusinessEventV1 {
  if (!plainObject(value)) throw new EventValidationError("invalid_envelope")
  const keys = Reflect.ownKeys(value)
  if (
    keys.length !== envelopeKeys.length ||
    keys.some(key => typeof key !== "string" || !envelopeKeys.includes(key))
  ) {
    throw new EventValidationError("unexpected_envelope_fields")
  }
  for (const key of envelopeKeys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor || !("value" in descriptor))
      throw new EventValidationError("invalid_envelope")
  }
  if (value.schemaVersion !== EVENT_SCHEMA_VERSION)
    throw new EventValidationError("unsupported_schema_version")
  const source = token(value.source, 64, "invalid_source")
  const type = token(value.type, 64, "invalid_type")
  if (!/^[a-z][a-z0-9_-]*$/.test(source))
    throw new EventValidationError("invalid_source")
  if (!/^[a-z][a-z0-9_]*(?:[.][a-z][a-z0-9_]*)+$/.test(type))
    throw new EventValidationError("invalid_type")
  if (typeof value.occurredAt !== "string" || value.occurredAt.length !== 24) {
    throw new EventValidationError("invalid_occurred_at")
  }
  const date = new Date(value.occurredAt)
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString() !== value.occurredAt
  ) {
    throw new EventValidationError("invalid_occurred_at")
  }
  const event: BusinessEventV1 = {
    schemaVersion: EVENT_SCHEMA_VERSION,
    id: token(value.id, 128, "invalid_id"),
    source,
    type,
    occurredAt: value.occurredAt,
    actorId: token(value.actorId, 128, "invalid_actor_id"),
    subjectId: token(value.subjectId, 128, "invalid_subject_id"),
    data: validateData(value.data),
  }
  if (
    new TextEncoder().encode(JSON.stringify(event)).byteLength > MAX_EVENT_BYTES
  ) {
    throw new EventValidationError("body_too_large")
  }
  return event
}

export function createBusinessEvent(
  input: CreateBusinessEventInput
): BusinessEventV1 {
  const occurredAt =
    input.occurredAt instanceof Date
      ? Number.isFinite(input.occurredAt.getTime())
        ? input.occurredAt.toISOString()
        : ""
      : input.occurredAt
  return validateBusinessEvent({
    ...input,
    schemaVersion: EVENT_SCHEMA_VERSION,
    occurredAt,
  })
}

/** Stable field/key order: persist this body once and retry these exact bytes. */
export function serializeBusinessEvent(event: BusinessEventV1): string {
  return JSON.stringify(validateBusinessEvent(event))
}

export function parseBusinessEvent(body: string | Uint8Array): BusinessEventV1 {
  const bytes = typeof body === "string" ? new TextEncoder().encode(body) : body
  if (bytes.byteLength > MAX_EVENT_BYTES)
    throw new EventValidationError("body_too_large")
  let value: unknown
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes))
  } catch {
    throw new EventValidationError("invalid_json")
  }
  return validateBusinessEvent(value)
}
