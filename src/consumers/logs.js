// c_logs: group "logs". Listens to every topic and sends each event to the log-writer Lambda,
// which stores it in the DynamoDB table OperationLog.
import { requireEnv } from '../shared/config.js';
import { startConsumer } from '../shared/consumer.js';
import { TOPICS } from '../shared/events.js';
import { invokeLambda } from '../shared/lambda.js';

const functionName = requireEnv('LOG_WRITER_FUNCTION');

await startConsumer({
  name: 'c_logs',
  groupId: 'logs',
  topics: [TOPICS.PAYMENTS, TOPICS.OPERATIONS],
  handle: (event) => invokeLambda(functionName, event),
});
