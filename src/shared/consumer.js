import { Kafka, logLevel } from 'kafkajs';
import { config } from './config.js';
import { parseEvent } from './events.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Runs handler(event) up to maxAttempts times with a growing pause.
// Returns true if it succeeded, false if every attempt failed.
export async function withRetries(handler, event, { maxAttempts = config.maxAttempts, baseDelayMs = 1000, log = console } = {}) {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await handler(event);
      return true;
    } catch (error) {
      log.error(`[${event.eventId}] attempt ${attempt}/${maxAttempts} failed: ${error.message}`);
      if (attempt < maxAttempts) await sleep(baseDelayMs * attempt);
    }
  }
  return false;
}

// Starts one consumer with its own group. Each message is parsed, filtered and handled;
// a message that keeps failing is logged and skipped so it cannot block the partition.
export async function startConsumer({ name, groupId, topics, accepts = () => true, handle }) {
  const kafka = new Kafka({ clientId: name, brokers: config.brokers, logLevel: logLevel.WARN });
  const consumer = kafka.consumer({ groupId });

  await consumer.connect();
  for (const topic of topics) {
    await consumer.subscribe({ topic, fromBeginning: true });
  }
  console.log(`${name} listening on ${topics.join(', ')} with group ${groupId}`);

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      const event = parseEvent(message.value);
      if (!event) {
        console.warn(`${name}: skipped invalid message ${topic}/${partition}@${message.offset}`);
        return;
      }
      if (!accepts(event)) return;

      const ok = await withRetries(handle, event);
      if (ok) {
        console.log(`${name}: processed ${event.type} ${event.eventId}`);
      } else {
        console.error(`${name}: gave up on ${event.type} ${event.eventId} (${topic}/${partition}@${message.offset})`);
      }
    },
  });

  const shutdown = async () => {
    await consumer.disconnect();
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
