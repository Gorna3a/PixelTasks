import type { FirebaseApp } from "firebase/app";
import type { Auth } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import { firebaseConfig, isFirebaseConfigured } from "./config.ts";

let _app: FirebaseApp | null | undefined;
let _auth: Auth | null | undefined;
let _db: Firestore | null | undefined;

async function getFirebaseApp(): Promise<FirebaseApp | null> {
  if (!isFirebaseConfigured) return null;
  if (_app !== undefined) return _app;
  const { initializeApp, getApps } = await import("firebase/app");
  _app = getApps()[0] ?? initializeApp(firebaseConfig);
  return _app;
}

export async function getFirebaseAuth(): Promise<Auth | null> {
  if (!isFirebaseConfigured) return null;
  if (_auth !== undefined) return _auth;
  const app = await getFirebaseApp();
  if (!app) { _auth = null; return null; }
  const { getAuth } = await import("firebase/auth");
  _auth = getAuth(app);
  return _auth;
}

export async function getFirebaseDb(): Promise<Firestore | null> {
  if (!isFirebaseConfigured) return null;
  if (_db !== undefined) return _db;
  const app = await getFirebaseApp();
  if (!app) { _db = null; return null; }
  const { getFirestore } = await import("firebase/firestore");
  _db = getFirestore(app);
  return _db;
}

export async function getGoogleProvider() {
  const { GoogleAuthProvider } = await import("firebase/auth");
  const p = new GoogleAuthProvider();
  p.addScope("https://www.googleapis.com/auth/userinfo.email");
  return p;
}

export async function getGithubProvider() {
  const { GithubAuthProvider } = await import("firebase/auth");
  const p = new GithubAuthProvider();
  p.addScope("read:user");
  p.addScope("user:email");
  return p;
}

export { isFirebaseConfigured };
