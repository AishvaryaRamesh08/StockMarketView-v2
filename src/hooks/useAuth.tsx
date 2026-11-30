import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  onIdTokenChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, firebaseConfigured } from '../lib/firebase.ts';

export interface BackendUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  authProvider: string | null;
}

interface AuthContextValue {
  user: User | null;
  backendUser: BackendUser | null;
  backendError: string | null;
  loading: boolean;
  configured: boolean;
  register(email: string, password: string): Promise<void>;
  login(email: string, password: string): Promise<void>;
  loginWithGoogle(): Promise<void>;
  sendVerification(): Promise<void>;
  refreshAccount(): Promise<void>;
  resetPassword(email: string): Promise<void>;
  logout(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [backendUser, setBackendUser] = useState<BackendUser | null>(null);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tokenRevision, setTokenRevision] = useState(0);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }
    return onIdTokenChanged(auth, (next) => {
      setUser(next);
      setTokenRevision((revision) => revision + 1);
      setLoading(false);
      setBackendUser(null);
      setBackendError(null);
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void user.getIdToken().then(async (token) => {
      const response = await fetch('/api/v1/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error(response.status === 401 ? 'The API rejected this sign-in. Please sign in again.' : 'Could not load your account from the API.');
      return (await response.json()) as BackendUser;
    }).then((profile) => {
      if (active) setBackendUser(profile);
    }).catch((error: unknown) => {
      if (active) setBackendError(error instanceof Error ? error.message : 'Could not load your account.');
    });
    return () => { active = false; };
  }, [user, tokenRevision]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    backendUser,
    backendError,
    loading,
    configured: firebaseConfigured,
    register: async (email, password) => {
      if (!auth) throw new Error('Firebase is not configured. Add the web app settings to .env.local.');
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await sendEmailVerification(credential.user);
    },
    login: async (email, password) => {
      if (!auth) throw new Error('Firebase is not configured. Add the web app settings to .env.local.');
      await signInWithEmailAndPassword(auth, email.trim(), password);
    },
    loginWithGoogle: async () => {
      if (!auth) throw new Error('Firebase is not configured. Add the web app settings to .env.local.');
      await signInWithPopup(auth, new GoogleAuthProvider());
    },
    sendVerification: async () => {
      if (!auth?.currentUser) throw new Error('Sign in first to verify your email.');
      await sendEmailVerification(auth.currentUser);
    },
    refreshAccount: async () => {
      if (!auth?.currentUser) return;
      await reload(auth.currentUser);
      await auth.currentUser.getIdToken(true);
      setTokenRevision((revision) => revision + 1);
    },
    resetPassword: async (email) => {
      if (!auth) throw new Error('Firebase is not configured. Add the web app settings to .env.local.');
      await sendPasswordResetEmail(auth, email.trim());
    },
    logout: async () => {
      if (auth) await signOut(auth);
    },
  }), [user, backendUser, backendError, loading, tokenRevision]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

export function friendlyAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code;
  const messages: Record<string, string> = {
    'auth/email-already-in-use': 'An account already exists for this email. Try signing in.',
    'auth/invalid-credential': 'The email or password is incorrect.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/weak-password': 'Use a stronger password with at least 8 characters.',
    'auth/popup-closed-by-user': 'Google sign-in was closed before it finished.',
    'auth/popup-blocked': 'Your browser blocked the Google sign-in window. Allow popups and try again.',
    'auth/unauthorized-domain': 'This site domain is not authorized in Firebase Authentication settings.',
    'auth/operation-not-allowed': 'This sign-in method is disabled in Firebase Authentication settings.',
    'auth/account-exists-with-different-credential': 'This email already uses another sign-in method. Sign in with that method first.',
    'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
    'auth/network-request-failed': 'Network request failed. Check your connection and try again.',
  };
  if (error instanceof Error && !code) return error.message;
  return (code && messages[code]) || 'Authentication failed. Please try again.';
}
