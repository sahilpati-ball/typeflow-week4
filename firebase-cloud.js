/**
 * TypeFlow — firebase-cloud.js
 * Plain ES Module Firebase Auth + Firestore integration (no frameworks, no build step).
 * Uses Firebase Auth (Email/Password + Username & Google Sign-In) and Firestore (keystroke-db).
 */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyApwAclsppidrffuLgca9nv-cyek3UyLA8',
  appId: '1:960116774718:web:96451846d5672f2b26fe6f',
  authDomain: 'clever-rush-vjq9c.firebaseapp.com',
  messagingSenderId: '960116774718',
  projectId: 'clever-rush-vjq9c',
  projectNumber: '960116774718',
  storageBucket: 'clever-rush-vjq9c.firebasestorage.app',
  firestoreDatabaseId: 'keystroke-db',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{2,24}$/;

function validateUsername(raw) {
  const trimmed = String(raw || '').trim();
  if (trimmed.length < 2) return 'Username must be at least 2 characters.';
  if (trimmed.length > 24) return 'Username must be 24 characters or fewer.';
  if (!USERNAME_REGEX.test(trimmed)) {
    return 'Use only letters, numbers, dots, hyphens, or underscores.';
  }
  return null;
}

function buildFallbackUsername(user) {
  const rawBase =
    (user && user.displayName && user.displayName.trim()) ||
    (user && user.email && user.email.split('@')[0].trim()) ||
    `typist_${(user?.uid || 'user').slice(0, 6)}`;
  const cleaned = rawBase
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9_.-]/g, '')
    .slice(0, 20);
  return cleaned.length >= 2 ? cleaned : `typist_${(user?.uid || 'user').slice(0, 6)}`;
}

function handleFirestoreError(error, operationType, path) {
  const u = auth.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid ?? null,
      email: u?.email ?? null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      tenantId: u?.tenantId ?? null,
      providerInfo: (u?.providerData || []).map((p) => ({
        providerId: p.providerId,
        email: p.email,
      })),
    },
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function normalizeLocalhostForAuth() {
  if (typeof window === 'undefined') return false;
  const url = new URL(window.location.href);
  if (url.hostname === '127.0.0.1') {
    url.hostname = 'localhost';
    window.location.replace(url.toString());
    return true;
  }
  return false;
}

function getStandaloneBrowserUrl() {
  const url = new URL(window.location.href);
  if (url.hostname === '127.0.0.1') url.hostname = 'localhost';
  return url.toString();
}

function formatAuthError(err) {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Try logging in instead.';
  }
  if (
    raw.includes('auth/invalid-credential') ||
    raw.includes('auth/wrong-password') ||
    raw.includes('auth/user-not-found')
  ) {
    return 'Incorrect email or password. Please check and try again.';
  }
  if (raw.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password must be at least 6 characters long.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (
    raw.includes('auth/popup-blocked') ||
    raw.includes('auth/popup-closed-by-user') ||
    raw.includes('auth/cancelled-popup-request')
  ) {
    return 'Google sign-in popup was closed or blocked. Try again or open in a full browser tab.';
  }
  if (raw.includes('auth/unauthorized-domain')) {
    return 'Google sign-in is not yet authorized on this domain. Use email & password or authorize this domain in Firebase Console.';
  }
  return raw;
}

async function getUserProfile(uid) {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? snap.data() : null;
  } catch (err) {
    handleFirestoreError(err, 'get', `users/${uid}`);
  }
}

async function upsertUserProfile(uid, username) {
  const clean = username.trim();
  const now = new Date().toISOString();
  try {
    const existing = await getDoc(doc(db, 'users', uid));
    const profile = {
      ownerId: uid,
      username: clean,
      createdAt: existing.exists() && existing.data().createdAt ? existing.data().createdAt : now,
      updatedAt: now,
    };
    await setDoc(doc(db, 'users', uid), profile);
    return profile;
  } catch (err) {
    handleFirestoreError(err, 'write', `users/${uid}`);
  }
}

async function ensureUserProfile(user) {
  const existing = await getUserProfile(user.uid);
  if (existing && USERNAME_REGEX.test(existing.username)) {
    return existing;
  }
  return upsertUserProfile(user.uid, buildFallbackUsername(user));
}

async function syncUserLeaderboard(uid, username) {
  try {
    const q = query(collection(db, 'scores'), where('ownerId', '==', uid));
    const snap = await getDocs(q);
    if (snap.empty) {
      await deleteDoc(doc(db, 'leaderboard', uid));
      return;
    }

    let bestWpm = -1;
    let bestAccuracy = 0;
    snap.docs.forEach((docSnap) => {
      const data = docSnap.data();
      if (data.wpm > bestWpm || (data.wpm === bestWpm && data.accuracy > bestAccuracy)) {
        bestWpm = data.wpm;
        bestAccuracy = data.accuracy;
      }
    });

    await setDoc(doc(db, 'leaderboard', uid), {
      ownerId: uid,
      username: username.trim(),
      bestWpm: Math.min(400, Math.max(0, Math.round(bestWpm))),
      bestAccuracy: Math.min(100, Math.max(0, Math.round(bestAccuracy))),
      testsCount: snap.size,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, 'write', `leaderboard/${uid}`);
  }
}

function normalizeDurationBucket(seconds) {
  const n = Number(seconds) || 30;
  if (n <= 15) return 15;
  if (n <= 30) return 30;
  if (n <= 60) return 60;
  return 120;
}

function normalizeMode(mode) {
  if (mode === 'quote' || mode === 'quotes') return 'quotes';
  if (mode === 'code') return 'code';
  return 'words';
}

async function signUpWithEmail(email, password, username) {
  const validationErr = validateUsername(username);
  if (validationErr) throw new Error(validationErr);
  const cleanUsername = username.trim();
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(cred.user, { displayName: cleanUsername });
  const profile = await upsertUserProfile(cred.user.uid, cleanUsername);
  return { user: cred.user, profile };
}

async function logInWithEmail(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  const profile = await ensureUserProfile(cred.user);
  return { user: cred.user, profile };
}

async function logInWithGoogle() {
  if (normalizeLocalhostForAuth()) return null;
  const cred = await signInWithPopup(auth, new GoogleAuthProvider());
  const profile = await ensureUserProfile(cred.user);
  return { user: cred.user, profile };
}

async function logOutUser() {
  await signOut(auth);
}

async function updateUsernameEverywhere(uid, newUsername) {
  const validationErr = validateUsername(newUsername);
  if (validationErr) throw new Error(validationErr);
  const clean = newUsername.trim();
  const profile = await upsertUserProfile(uid, clean);
  if (auth.currentUser && auth.currentUser.uid === uid) {
    await updateProfile(auth.currentUser, { displayName: clean });
  }
  await syncUserLeaderboard(uid, clean);
  return profile;
}

async function recordTypingScore(uid, username, score) {
  const cleanUsername = username.trim();
  const payload = {
    ownerId: uid,
    username: cleanUsername,
    wpm: Math.min(400, Math.max(0, Math.round(score.wpm || 0))),
    rawWpm: Math.min(500, Math.max(0, Math.round(score.rawWpm ?? score.wpm ?? 0))),
    accuracy: Math.min(100, Math.max(0, Math.round(score.accuracy ?? 100))),
    durationSeconds: normalizeDurationBucket(score.durationSeconds),
    correctChars: Math.min(10000, Math.max(0, Math.round(score.correctChars || 0))),
    incorrectChars: Math.min(10000, Math.max(0, Math.round(score.incorrectChars || 0))),
    mode: normalizeMode(score.mode),
    createdAt: new Date().toISOString(),
  };

  try {
    const ref = await addDoc(collection(db, 'scores'), payload);
    await syncUserLeaderboard(uid, cleanUsername);
    return { id: ref.id, ...payload };
  } catch (err) {
    handleFirestoreError(err, 'create', 'scores');
  }
}

async function deleteTypingScore(scoreId, uid, username) {
  try {
    await deleteDoc(doc(db, 'scores', scoreId));
    await syncUserLeaderboard(uid, username);
  } catch (err) {
    handleFirestoreError(err, 'delete', `scores/${scoreId}`);
  }
}

function subscribeUserScores(uid, onData, onError) {
  const q = query(collection(db, 'scores'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, 'list', 'scores');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped.message : String(wrapped));
      }
    }
  );
}

function subscribeLeaderboard(onData, onError) {
  const q = query(collection(db, 'leaderboard'), orderBy('bestWpm', 'desc'), limit(10));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, 'list', 'leaderboard');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped.message : String(wrapped));
      }
    }
  );
}

function watchAuthState(callback) {
  return onAuthStateChanged(auth, callback);
}

window.TypeFlowCloud = {
  getCurrentUser: () => auth.currentUser,
  normalizeLocalhostForAuth,
  getStandaloneBrowserUrl,
  validateUsername,
  buildFallbackUsername,
  formatAuthError,
  watchAuthState,
  ensureUserProfile,
  signUpWithEmail,
  logInWithEmail,
  logInWithGoogle,
  logOutUser,
  updateUsernameEverywhere,
  recordTypingScore,
  deleteTypingScore,
  subscribeUserScores,
  subscribeLeaderboard,
};

window.dispatchEvent(new CustomEvent('typeflow-cloud-ready'));
