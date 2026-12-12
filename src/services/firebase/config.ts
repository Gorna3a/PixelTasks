const readEnv = (key: string): string => {
  try {
    const metaEnv = (import.meta as any)?.env as Record<string, unknown> | undefined;
    const value = metaEnv?.[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  } catch {
    // ignore
  }
  const proc = (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process;
  if (proc?.env) {
    const value = proc.env[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
};

export const firebaseConfig = {
  apiKey: readEnv("VITE_FIREBASE_API_KEY"),
  authDomain: readEnv("VITE_FIREBASE_AUTH_DOMAIN"),
  projectId: readEnv("VITE_FIREBASE_PROJECT_ID"),
  storageBucket: readEnv("VITE_FIREBASE_STORAGE_BUCKET"),
  messagingSenderId: readEnv("VITE_FIREBASE_MESSAGING_SENDER_ID"),
  appId: readEnv("VITE_FIREBASE_APP_ID"),
  measurementId: readEnv("VITE_FIREBASE_MEASUREMENT_ID"),
} as const;

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.appId &&
    firebaseConfig.apiKey !== "your_firebase_api_key",
);
