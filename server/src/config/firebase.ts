import admin from 'firebase-admin';
import { config } from './env.js';

export interface FirebaseRuntime {
  enabled: boolean;
  auth: admin.auth.Auth | null;
  firestore: admin.firestore.Firestore | null;
  reason: string;
}

let cachedRuntime: FirebaseRuntime | null = null;

/**
 * Initializes Firebase Admin SDK once when credentials or Cloud Run ADC are available.
 * Never throws on missing local credentials so local development and unit tests work cleanly.
 */
export function getFirebaseRuntime(): FirebaseRuntime {
  if (cachedRuntime) {
    return cachedRuntime;
  }

  try {
    if (admin.apps.length === 0) {
      if (config.firebaseServiceAccountJson) {
        const parsed = JSON.parse(config.firebaseServiceAccountJson) as admin.ServiceAccount;
        admin.initializeApp({
          credential: admin.credential.cert(parsed),
          projectId: config.firestoreProjectId || parsed.projectId
        });
      } else if (config.firestoreProjectId || process.env.K_SERVICE) {
        // On Cloud Run (K_SERVICE set), Application Default Credentials are provided automatically.
        admin.initializeApp({
          projectId: config.firestoreProjectId || undefined
        });
      } else {
        cachedRuntime = {
          enabled: false,
          auth: null,
          firestore: null,
          reason: 'Firebase/Firestore credentials not configured; running with local in-memory storage.'
        };
        return cachedRuntime;
      }
    }

    const firestore = admin.firestore();
    firestore.settings({ ignoreUndefinedProperties: true });

    cachedRuntime = {
      enabled: true,
      auth: admin.auth(),
      firestore,
      reason: 'Connected to Firebase Auth & Cloud Firestore.'
    };
    return cachedRuntime;
  } catch (error) {
    cachedRuntime = {
      enabled: false,
      auth: null,
      firestore: null,
      reason: `Firebase initialization failed: ${(error as Error).message}`
    };
    return cachedRuntime;
  }
}

export function resetFirebaseRuntimeForTest(): void {
  cachedRuntime = null;
}
