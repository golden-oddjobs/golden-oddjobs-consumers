import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda';
import { config } from './config.js';

// Credentials come from the EC2 instance role (LabInstanceProfile), never from files.
const client = new LambdaClient({ region: config.region });

// Invokes a Lambda synchronously. Throws if the call fails or the function itself errors,
// so the consumer does not commit the offset and the message is retried.
export async function invokeLambda(functionName, payload, lambdaClient = client) {
  const response = await lambdaClient.send(new InvokeCommand({
    FunctionName: functionName,
    InvocationType: 'RequestResponse',
    Payload: Buffer.from(JSON.stringify(payload)),
  }));
  const body = response.Payload ? Buffer.from(response.Payload).toString() : '';
  if (response.FunctionError) {
    throw new Error(`Lambda ${functionName} failed: ${body}`);
  }
  return body ? JSON.parse(body) : null;
}
