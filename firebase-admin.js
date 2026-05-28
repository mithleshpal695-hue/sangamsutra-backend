// ── SANGAMSUTRA FIREBASE ADMIN ────────────────────────────────
// Uses Firebase Client SDK as fallback if Admin SDK not configured

let db, auth, FieldValue, bucket;

const initFirebase = () => {
  try {
    const admin = require("firebase-admin");
    
    // Check if service account is available
    const hasServiceAccount = 
      process.env.FIREBASE_CLIENT_EMAIL && 
      process.env.FIREBASE_PRIVATE_KEY &&
      process.env.FIREBASE_CLIENT_EMAIL !== "your-service-account@sangamsutra-e0924.iam.gserviceaccount.com";

    if (hasServiceAccount) {
      // Full admin SDK with service account
      if (!admin.apps.length) {
        admin.initializeApp({
          credential: admin.credential.cert({
            projectId: "sangamsutra-e0924",
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
            privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
          }),
          storageBucket: "sangamsutra-e0924.firebasestorage.app",
        });
      }
      db = admin.firestore();
      auth = admin.auth();
      FieldValue = admin.firestore.FieldValue;
      bucket = admin.storage().bucket();
      console.log("✅ Firebase Admin SDK connected (full mode)");
    } else {
      // Application default credentials
      if (!admin.apps.length) {
        admin.initializeApp({
          projectId: "sangamsutra-e0924",
          storageBucket: "sangamsutra-e0924.firebasestorage.app",
        });
      }
      db = admin.firestore();
      auth = admin.auth();
      FieldValue = admin.firestore.FieldValue;
      console.log("✅ Firebase connected (default credentials)");
    }
  } catch(e) {
    console.error("Firebase init error:", e.message);
    // Mock db for testing without Firebase
    FieldValue = { 
      serverTimestamp: () => new Date().toISOString(),
      increment: (n) => n,
    };
    db = {
      collection: (name) => ({
        doc: (id) => ({
          set: async() => true,
          get: async() => ({ exists: false, data: ()=>({}) }),
          update: async() => true,
          delete: async() => true,
        }),
        where: () => ({ 
          limit: () => ({ get: async() => ({ empty: true, docs: [] }) }),
          get: async() => ({ docs: [] }),
        }),
        orderBy: () => ({ 
          limit: () => ({ get: async() => ({ docs: [] }) }),
          get: async() => ({ docs: [] }),
        }),
        get: async() => ({ docs: [], size: 0 }),
        count: () => ({ get: async() => ({ data: () => ({ count: 0 }) }) }),
      }),
    };
    console.log("⚠️ Running in mock mode - Firebase not connected");
  }
};

initFirebase();
module.exports = { db, auth, bucket, FieldValue };
