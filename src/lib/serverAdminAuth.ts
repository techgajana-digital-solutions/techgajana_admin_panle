import fs from "node:fs";
import path from "node:path";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";

const DEFAULT_PROJECT_ID = "techgajana-website";

let adminAppInstance: App | null = null;

function getAdminProjectId(): string {
  return (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    DEFAULT_PROJECT_ID
  );
}

function getFirebaseAdminApp(): App {
  if (adminAppInstance) {
    return adminAppInstance;
  }

  if (getApps().length > 0) {
    adminAppInstance = getApps()[0];
    return adminAppInstance;
  }

  const projectId = getAdminProjectId();
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const serviceAccountPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (serviceAccountJson) {
    const parsed = JSON.parse(serviceAccountJson);
    adminAppInstance = initializeApp({
      credential: cert(parsed),
      projectId,
    });
    return adminAppInstance;
  }

  if (serviceAccountPath) {
    const resolved = path.resolve(serviceAccountPath);
    const parsed = JSON.parse(fs.readFileSync(resolved, "utf8"));
    adminAppInstance = initializeApp({
      credential: cert(parsed),
      projectId,
    });
    return adminAppInstance;
  }

  // Verifying Firebase ID tokens only requires projectId (uses Google public JWKS).
  adminAppInstance = initializeApp({ projectId });
  return adminAppInstance;
}

export interface ServerAdminAuthResult {
  authorized: boolean;
  status: 200 | 401;
  uid?: string;
  email?: string;
  token?: DecodedIdToken;
  error?: string;
}

/**
 * Verifies a Firebase ID token on the server.
 * Any valid authenticated user in the Firebase project is authorized.
 */
export async function verifyAdminIdToken(
  idToken: string
): Promise<ServerAdminAuthResult> {
  if (!idToken || !idToken.trim()) {
    return {
      authorized: false,
      status: 401,
      error: "Missing Firebase ID token.",
    };
  }

  try {
    const app = getFirebaseAdminApp();
    const auth = getAuth(app);
    const decoded = await auth.verifyIdToken(idToken.trim());

    return {
      authorized: true,
      status: 200,
      uid: decoded.uid,
      email: decoded.email,
      token: decoded,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to verify Firebase ID token.";
    return {
      authorized: false,
      status: 401,
      error: message,
    };
  }
}

/**
 * Extracts and verifies the `Authorization: Bearer <idToken>` header for
 * protected server routes.
 */
export async function requireAdminRequest(
  request: Request
): Promise<ServerAdminAuthResult> {
  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return {
      authorized: false,
      status: 401,
      error: "Missing or invalid Authorization Bearer token.",
    };
  }

  return verifyAdminIdToken(match[1]);
}
