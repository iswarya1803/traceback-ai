import { config, loadRuntimeSecrets } from './config/env.js';
import { getFirebaseRuntime } from './config/firebase.js';
import { createApp } from './app.js';

async function bootstrap(): Promise<void> {
  await loadRuntimeSecrets();
  const firebase = getFirebaseRuntime();
  const app = createApp();

  app.listen(config.port, '0.0.0.0', () => {
    console.info(
      `[TraceBack AI] Server listening on http://0.0.0.0:${config.port} (env=${config.nodeEnv}, gemini=${Boolean(config.geminiApiKey)}, storage=${firebase.enabled ? 'firestore' : 'memory'})`
    );
  });
}

bootstrap().catch((err) => {
  console.error('[TraceBack AI] Fatal startup error:', err);
  process.exit(1);
});
