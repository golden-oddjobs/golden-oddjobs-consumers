// Reads one required environment variable, or fails at startup with a clear message.
export function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable ${name}`);
  }
  return value;
}

export const config = {
  brokers: (process.env.KAFKA_BROKERS ?? 'kafka:29092').split(','),
  region: process.env.AWS_REGION ?? 'us-east-1',
  maxAttempts: Number(process.env.MAX_ATTEMPTS ?? 3),
};
