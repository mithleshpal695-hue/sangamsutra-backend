// ── FIREBASE ADMIN INITIALIZATION ────────────────────────────
const admin = require("firebase-admin");

let firebaseInitialized = false;

const initFirebase = () => {
  if (firebaseInitialized) return;
  try {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
      }),
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
    });
    firebaseInitialized = true;
    console.log("✅ Firebase Admin connected to sangamsutra-e0924");
  } catch (err) {
    console.error("❌ Firebase Admin init error:", err.message);
  }
};

initFirebase();

const db = admin.firestore();
const auth = admin.auth();
const storage = admin.storage();
const bucket = storage.bucket();
const FieldValue = admin.firestore.FieldValue;

module.exports = { admin, db, auth, bucket, FieldValue };
