import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';

const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID || 'stockmarket-db937';
const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
const appId = import.meta.env.VITE_FIREBASE_APP_ID;
const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`;
const messagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID;

export const firebaseConfigured = Boolean(apiKey && appId && projectId);

let auth: Auth | null = null;
if (firebaseConfigured) {
  const app = getApps().length
    ? getApp()
    : initializeApp({ apiKey, appId, authDomain, projectId, messagingSenderId });
  auth = getAuth(app);
}

export { auth };
