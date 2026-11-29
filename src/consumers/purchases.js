// c_compras: group "compras". Listens to approved payments and sends them to the purchases
// Lambda, which records the purchase in Supabase for the "Mis compras" list.
import { requireEnv } from '../shared/config.js';
import { startConsumer } from '../shared/consumer.js';
import { TOPICS, isApprovedPayment } from '../shared/events.js';
import { invokeLambda } from '../shared/lambda.js';

const functionName = requireEnv('PURCHASES_FUNCTION');

await startConsumer({
  name: 'c_compras',
  groupId: 'compras',
  topics: [TOPICS.PAYMENTS],
  accepts: isApprovedPayment,
  handle: (event) => invokeLambda(functionName, event),
});
