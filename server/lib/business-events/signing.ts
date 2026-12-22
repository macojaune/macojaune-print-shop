import { createHmac, timingSafeEqual } from "node:crypto"
import type { BusinessEventV1 } from "./envelope"
import {
  MAX_EVENT_BYTES,
  parseBusinessEvent,
} from "./envelope"

export const EVENT_TIMESTAMP_HEADER = "x-business-events-timestamp"
export const EVENT_SIGNATURE_HEADER = "x-business-events-signature"
export const IDEMPOTENCY_HEADER = "idempotency-key"
export const DEFAULT_TIMESTAMP_WINDOW_SECONDS = 300

export class EventVerificationError extends Error {
  constructor(readonly code: string) {
    super("Business event verification failed: " + code)
    this.name = "EventVerificationError"
  }
}

export function validateSigningSecret(secret: string): void {
  if (
    typeof secret !== "string" ||
    Buffer.byteLength(secret, "utf8") < 32 ||
    Buffer.byteLength(secret, "utf8") > 4_096
  ) {
    throw new EventVerificationError("invalid_signing_secret")
  }
}

function bodyBytes(body: string | Uint8Array): Uint8Array {
  const bytes = typeof body === "string" ? new TextEncoder().encode(body) : body
  if (bytes.byteLength > MAX_EVENT_BYTES)
    throw new EventVerificationError("body_too_large")
  return bytes
}

function validTimestamp(timestamp: string | null): number {
  if (timestamp === null || !/^(0|[1-9][0-9]{0,11})$/.test(timestamp)) {
    throw new EventVerificationError("invalid_timestamp")
  }
  return Number(timestamp)
}

/** Signature v1 = HMAC-SHA256(secret, ASCII(timestamp + '.') || exact body bytes). */
export function signEventBody(
  body: string | Uint8Array,
  secret: string,
  timestamp: string
): string {
  validateSigningSecret(secret)
  validTimestamp(timestamp)
  return (
    "v1=" +
    createHmac("sha256", secret)
      .update(timestamp + ".", "ascii")
      .update(bodyBytes(body))
      .digest("hex")
  )
}

export interface VerifyEventSignatureInput {
  body: string | Uint8Array
  secret: string
  timestamp: string | null
  signature: string | null
  /** Unix milliseconds, not seconds; injectable for deterministic tests. */
  nowMs?: number
  timestampWindowSeconds?: number
}

export function verifyEventSignature(input: VerifyEventSignatureInput): void {
  const nowMs = input.nowMs ?? Date.now()
  const windowSeconds =
    input.timestampWindowSeconds ?? DEFAULT_TIMESTAMP_WINDOW_SECONDS
  if (
    !Number.isSafeInteger(nowMs) ||
    nowMs < 0 ||
    !Number.isInteger(windowSeconds) ||
    windowSeconds < 1 ||
    windowSeconds > 3_600
  ) {
    throw new EventVerificationError("invalid_verification_options")
  }
  const timestamp = validTimestamp(input.timestamp)
  if (Math.abs(Math.floor(nowMs / 1_000) - timestamp) > windowSeconds) {
    throw new EventVerificationError("timestamp_outside_window")
  }
  if (input.signature === null || !/^v1=[a-f0-9]{64}$/.test(input.signature)) {
    throw new EventVerificationError("invalid_signature")
  }
  const expected = signEventBody(input.body, input.secret, String(timestamp))
  // Both digests have a fixed 32-byte length, so timingSafeEqual never throws on length.
  if (
    !timingSafeEqual(
      Buffer.from(expected.slice(3), "hex"),
      Buffer.from(input.signature.slice(3), "hex")
    )
  ) {
    throw new EventVerificationError("invalid_signature")
  }
}

/** Call with the bounded raw body BEFORE any JSON parser; deduplication remains the receiver's job. */
export function verifyBusinessEventRequest(input: {
  body: string | Uint8Array
  headers: Pick<Headers, "get">
  secret: string
  nowMs?: number
  timestampWindowSeconds?: number
}): BusinessEventV1 {
  verifyEventSignature({
    ...input,
    timestamp: input.headers.get(EVENT_TIMESTAMP_HEADER),
    signature: input.headers.get(EVENT_SIGNATURE_HEADER),
  })
  const event = parseBusinessEvent(input.body)
  if (input.headers.get(IDEMPOTENCY_HEADER) !== event.id) {
    throw new EventVerificationError("idempotency_key_mismatch")
  }
  return event
}
