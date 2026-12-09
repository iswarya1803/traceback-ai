import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type Auth
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

export const isFirebaseClientConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;

export function getFirebaseAuth(): Auth | null {
  if (!isFirebaseClientConfigured) return null;
  if (!app) {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
  }
  return auth;
}

export async function signInWithGoogleFirebase() {
  const instance = getFirebaseAuth();
  if (!instance) throw new Error('Firebase client configuration is missing.');
  const provider = new GoogleAuthProvider();
  return signInWithPopup(instance, provider);
}

export async function signInWithEmailFirebase(email: string, password: string) {
  const instance = getFirebaseAuth();
  if (!instance) throw new Error('Firebase client configuration is missing.');
  return signInWithEmailAndPassword(instance, email, password);
}

export async function signUpWithEmailFirebase(email: string, password: string) {
  const instance = getFirebaseAuth();
  if (!instance) throw new Error('Firebase client configuration is missing.');
  return createUserWithEmailAndPassword(instance, email, password);
}

export async function signOutFirebase() {
  const instance = getFirebaseAuth();
  if (instance) {
    await signOut(instance);
  }
}
