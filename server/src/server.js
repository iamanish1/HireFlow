import { createServer } from 'node:http';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDatabase } from './config/database.js';
import { loadEnv } from './config/env.js';

try {
  const env = loadEnv();
  await connectDatabase(env.MONGODB_URI, env.MONGODB_DNS_SERVER);
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));

  const server = createServer(createApp({ clientOrigin: env.CLIENT_ORIGIN, config: env }));
  server.once('error', async (error) => {
    console.error(`HTTP server failed: ${error.message}`);
    process.exitCode = 1;
    await mongoose.disconnect();
  });
  server.listen(env.PORT, () => {
    console.log(`HireFlow API listening on port ${env.PORT}`);
  });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      server.close(async () => {
        await mongoose.disconnect();
      });
    });
  }
} catch (error) {
  console.error(error.name === 'Error' ? error.message : 'Backend startup failed: ' + error.name);
  process.exitCode = 1;
  await mongoose.disconnect();
}
