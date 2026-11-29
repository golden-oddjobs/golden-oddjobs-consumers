// c_desbloqueo: group "desbloqueo". Listens to approved payments and sends them to the unlock
// Lambda, which marks the request as PAGADA in Supabase so the download becomes available.
import { requireEnv } from '../shared/config.js';
import { startConsumer } from '../shared/consumer.js';
import { TOPICS, isApprovedPayment } from '../shared/events.js';
import { invokeLambda } from '../shared/lambda.js';

const functionName = requireEnv('UNLOCK_FUNCTION');

await startConsumer({
  name: 'c_desbloqueo',
  groupId: 'desbloqueo',
  topics: [TOPICS.PAYMENTS],
  accepts: isApprovedPayment,
  handle: (event) => invokeLambda(functionName, event),
});
