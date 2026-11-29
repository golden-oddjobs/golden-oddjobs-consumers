// Event contract shared by every producer (ms-payments, ms-solicitudes, ms-usuarios, BFF).
//
// {
//   "eventId":    "uuid",                      unique; used for idempotency in the Lambdas
//   "type":       "PAYMENT_APPROVED",          see EVENT_TYPES
//   "occurredAt": "2026-11-29T02:30:00Z",
//   "actor":      { "sub": "...", "email": "...", "role": "SOLICITANTE" },
//   "entity":     { "type": "request", "id": "42" },
//   "data":       { ...type-specific fields }
// }

export const TOPICS = {
  PAYMENTS: 'pagos',
  OPERATIONS: 'operaciones',
};

export const EVENT_TYPES = {
  PAYMENT_APPROVED: 'PAYMENT_APPROVED',
  PAYMENT_REJECTED: 'PAYMENT_REJECTED',
};

// Parses a Kafka message value. Returns null for anything that is not a valid event,
// so a malformed message is skipped instead of blocking the partition.
export function parseEvent(rawValue) {
  if (!rawValue) return null;
  let event;
  try {
    event = JSON.parse(rawValue.toString());
  } catch {
    return null;
  }
  if (!event || typeof event !== 'object') return null;
  if (!event.eventId || !event.type || !event.occurredAt) return null;
  return event;
}

export function isApprovedPayment(event) {
  return event?.type === EVENT_TYPES.PAYMENT_APPROVED;
}
