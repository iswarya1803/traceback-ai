import { Router } from 'express';
import { config } from '../config/env.js';
import { getFirebaseRuntime } from '../config/firebase.js';
import { getAIProvider } from '../services/geminiClient.js';
import { getRepository } from '../services/repository.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const ai = getAIProvider();
  const repo = getRepository();
  const firebase = getFirebaseRuntime();

  res.json({
    status: 'ok',
    service: 'traceback-ai',
    version: '1.0.0',
    environment: config.nodeEnv,
    geminiMode: ai.isLiveGemini ? 'gemini' : 'simulation',
    geminiModel: config.geminiModel,
    storageBackend: repo.backendName,
    firebaseAuthEnabled: firebase.enabled,
    demoAuthEnabled: config.allowDemoAuth,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  });
});
