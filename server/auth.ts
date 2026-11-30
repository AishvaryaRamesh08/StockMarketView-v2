import { createRemoteJWKSet, jwtVerify } from 'jose';

const jwksByProject = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
const FIREBASE_KEYS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

export interface FirebaseIdentity {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  authProvider: string | null;
}

function jwks(projectId: string) {
  let keys = jwksByProject.get(projectId);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(FIREBASE_KEYS_URL));
    jwksByProject.set(projectId, keys);
  }
  return keys;
}

/** Verifies a Firebase ID token and returns only identity claims trusted by this API. */
export async function verifyFirebaseIdentity(request: Request, projectId: string): Promise<FirebaseIdentity | null> {
  const authorization = request.headers.get('Authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  if (!match || !projectId) return null;

  try {
    const { payload } = await jwtVerify(match[1], jwks(projectId), {
      algorithms: ['RS256'],
      audience: projectId,
      issuer: `https://securetoken.google.com/${projectId}`,
      clockTolerance: 5,
    });
    const now = Math.floor(Date.now() / 1000);
    if (
      typeof payload.sub !== 'string' || !payload.sub ||
      typeof payload.iat !== 'number' || payload.iat > now + 5 ||
      typeof payload.auth_time !== 'number' || payload.auth_time > now + 5
    ) return null;
    const firebase = payload.firebase as { sign_in_provider?: unknown } | undefined;
    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : null,
      displayName: typeof payload.name === 'string' ? payload.name : null,
      photoURL: typeof payload.picture === 'string' ? payload.picture : null,
      emailVerified: payload.email_verified === true,
      authProvider: typeof firebase?.sign_in_provider === 'string' ? firebase.sign_in_provider : null,
    };
  } catch {
    return null;
  }
}
