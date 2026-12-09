import dotenv from 'dotenv';
import { SecretManagerServiceClient } from '@google-cloud/secret-manager';

dotenv.config();

export interface MatchingWeights {
  image: number;
  description: number;
  location: number;
  time: number;
}

export interface AppConfig {
  nodeEnv: string;
  port: number;
  corsOrigin: string;
  allowDemoAuth: boolean;
  geminiApiKey: string;
  geminiModel: string;
  geminiTimeoutMs: number;
  googleCloudProject: string;
  firestoreProjectId: string;
  firebaseServiceAccountJson: string;
  useSecretManager: boolean;
  geminiSecretName: string;
  weights: MatchingWeights;
  thresholds: {
    strongCandidate: number;
    possibleCandidate: number;
  };
  maxVerificationAttempts: number;
  handoverCodeTtlMinutes: number;
}

export const config: AppConfig = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 8080),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  allowDemoAuth:
    process.env.ALLOW_DEMO_AUTH === 'true' ||
    (process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEMO_AUTH !== 'false'),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  geminiTimeoutMs: Number(process.env.GEMINI_TIMEOUT_MS || 15000),
  googleCloudProject: process.env.GOOGLE_CLOUD_PROJECT || '',
  firestoreProjectId: process.env.FIRESTORE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || '',
  firebaseServiceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '',
  useSecretManager: process.env.USE_SECRET_MANAGER === 'true',
  geminiSecretName: process.env.GEMINI_SECRET_NAME || '',
  weights: {
    image: 0.4,
    description: 0.3,
    location: 0.2,
    time: 0.1
  },
  thresholds: {
    strongCandidate: 85,
    possibleCandidate: 65
  },
  maxVerificationAttempts: 3,
  handoverCodeTtlMinutes: 60
};

/**
 * Loads production secrets from Google Secret Manager when enabled and
 * credentials are not already provided via environment variables.
 */
export async function loadRuntimeSecrets(): Promise<void> {
  if (!config.useSecretManager) {
    return;
  }
  if (!config.geminiApiKey && config.geminiSecretName) {
    try {
      const client = new SecretManagerServiceClient();
      const [version] = await client.accessSecretVersion({
        name: config.geminiSecretName
      });
      const rawData = version.payload?.data;
      const payload = rawData ? Buffer.from(rawData).toString('utf8').trim() : '';
      if (payload) {
        config.geminiApiKey = payload;
        console.info('[SecretManager] Loaded GEMINI_API_KEY from Google Secret Manager.');
      }
    } catch (error) {
      console.error('[SecretManager] Failed to access secret:', (error as Error).message);
    }
  }
}
