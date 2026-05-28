const express = require("express");
const router = express.Router();
const { db, FieldValue } = require("../firebase-admin");

// Save / Update user profile
router.post("/save", async (req, res) => {
  try {
    const { uid, ...profileData } = req.body;
    if (!uid) return res.json({ success:false, message:"UID required" });

    await db.collection("users").doc(uid).set({
      ...profileData, uid,
      updatedAt: FieldValue.serverTimestamp(),
      createdAt: profileData.createdAt || FieldValue.serverTimestamp(),
      status: profileData.status || "active",
      plan: profileData.plan || "free",
    }, { merge:true });

    // Update early bird count
    const count = (await db.collection("users").count().get()).data().count;
    await db.collection("stats").doc("global").set({
      totalUsers: count,
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge:true });

    res.json({ success:true, message:"Profile saved", uid });
  } catch(e) {
    console.error(e);
    res.json({ success:false, message:"Failed to save profile" });
  }
});

// Get user profile
router.get("/:uid", async (req, res) => {
  try {
    const snap = await db.collection("users").doc(req.params.uid).get();
    if (!snap.exists)
      return res.json({ success:false, message:"User not found" });
    res.json({ success:true, user:{ id:snap.id, ...snap.data() } });
  } catch(e) {
    res.json({ success:false, message:"Failed to get profile" });
  }
});

// Get all profiles (for matching)
router.get("/", async (req, res) => {
  try {
    const { religion, caste, state, district, gender, limit=50 } = req.query;
    let query = db.collection("users").where("status","==","active");
    if (religion) query = query.where("rel","==",religion);
    if (state) query = query.where("state","==",state);
    if (district) query = query.where("district","==",district);

    const snap = await query.limit(parseInt(limit)).get();
    const users = snap.docs.map(d => ({ id:d.id, ...d.data() }));
    res.json({ success:true, users, total:users.length });
  } catch(e) {
    res.json({ success:false, message:"Failed to get profiles" });
  }
});

// Delete user
router.delete("/:uid", async (req, res) => {
  try {
    await db.collection("users").doc(req.params.uid).delete();
    res.json({ success:true, message:"Profile deleted" });
  } catch(e) {
    res.json({ success:false, message:"Failed to delete" });
  }
});

// Get total user count (for early bird)
router.get("/stats/count", async (req, res) => {
  try {
    const snap = await db.collection("stats").doc("global").get();
    const count = snap.exists ? snap.data().totalUsers || 0 : 0;
    res.json({ success:true, count, remaining: Math.max(0, 500-count) });
  } catch(e) {
    res.json({ success:false, count:0 });
  }
});

// Send interest
router.post("/interest", async (req, res) => {
  try {
    const { fromUid, toUid } = req.body;
    await db.collection("interests").doc(`${fromUid}_${toUid}`).set({
      from:fromUid, to:toUid,
      status:"pending",
      createdAt: FieldValue.serverTimestamp(),
    });
    res.json({ success:true, message:"Interest sent" });
  } catch(e) {
    res.json({ success:false, message:"Failed to send interest" });
  }
});

// Get interests received by a user
router.get("/interests/:uid", async (req, res) => {
  try {
    const snap = await db.collection("interests")
      .where("to","==",req.params.uid).get();
    const interests = snap.docs.map(d => d.data());
    res.json({ success:true, interests, count:interests.length });
  } catch(e) {
    res.json({ success:false, interests:[] });
  }
});

module.exports = router;
