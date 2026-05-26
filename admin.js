const express = require("express");
const router = express.Router();
const { db, FieldValue } = require("../firebase-admin");

const checkAdmin = (req, res, next) => {
  const key = req.headers["x-admin-key"] || req.query.adminKey;
  if (key === process.env.ADMIN_SECRET_KEY || key === "admin@vivah123") {
    next();
  } else {
    res.status(401).json({ success:false, message:"Unauthorized" });
  }
};

// Dashboard stats
router.get("/stats", checkAdmin, async (req, res) => {
  try {
    const [usersSnap, paymentsSnap] = await Promise.all([
      db.collection("users").get(),
      db.collection("payments").get(),
    ]);

    const users = usersSnap.docs.map(d => d.data());
    const payments = paymentsSnap.docs.map(d => d.data());

    const stats = {
      totalUsers: users.length,
      activeUsers: users.filter(u => u.status === "active").length,
      blockedUsers: users.filter(u => u.status === "blocked").length,
      premiumUsers: users.filter(u => u.plan !== "free").length,
      freeUsers: users.filter(u => u.plan === "free").length,
      totalRevenue: payments
        .filter(p => p.status === "confirmed")
        .reduce((s,p) => s + (p.amount||0), 0),
      pendingPayments: payments.filter(p => p.status === "pending_verification").length,
      earlyBirdRemaining: Math.max(0, 500 - users.length),
      todayRegistrations: users.filter(u => {
        const d = u.createdAt?.toDate?.() || new Date(u.joined);
        const today = new Date();
        return d.toDateString() === today.toDateString();
      }).length,
    };

    res.json({ success:true, stats });
  } catch(e) {
    res.json({ success:false, message:"Failed to get stats" });
  }
});

// Get all users
router.get("/users", checkAdmin, async (req, res) => {
  try {
    const snap = await db.collection("users")
      .orderBy("createdAt","desc").limit(200).get();
    const users = snap.docs.map(d => ({ id:d.id, ...d.data() }));
    res.json({ success:true, users, total:users.length });
  } catch(e) {
    res.json({ success:false, users:[] });
  }
});

// Block/Unblock user
router.post("/users/:uid/status", checkAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    await db.collection("users").doc(req.params.uid).update({
      status,
      updatedAt: FieldValue.serverTimestamp(),
    });
    res.json({ success:true, message:`User ${status}` });
  } catch(e) {
    res.json({ success:false, message:"Failed to update status" });
  }
});

// Delete user
router.delete("/users/:uid", checkAdmin, async (req, res) => {
  try {
    await db.collection("users").doc(req.params.uid).delete();
    res.json({ success:true, message:"User deleted" });
  } catch(e) {
    res.json({ success:false, message:"Failed to delete" });
  }
});

// Update plan manually
router.post("/users/:uid/plan", checkAdmin, async (req, res) => {
  try {
    const { plan } = req.body;
    await db.collection("users").doc(req.params.uid).update({
      plan,
      planActivatedAt: FieldValue.serverTimestamp(),
      planActivatedBy: "admin",
    });
    res.json({ success:true, message:`Plan updated to ${plan}` });
  } catch(e) {
    res.json({ success:false, message:"Failed to update plan" });
  }
});

// Get all payments
router.get("/payments", checkAdmin, async (req, res) => {
  try {
    const snap = await db.collection("payments")
      .orderBy("createdAt","desc").get();
    const payments = snap.docs.map(d => ({ id:d.id, ...d.data() }));
    const revenue = payments
      .filter(p => p.status === "confirmed")
      .reduce((s,p) => s + (p.amount||0), 0);
    res.json({ success:true, payments, revenue });
  } catch(e) {
    res.json({ success:false, payments:[] });
  }
});

// Confirm payment
router.post("/payments/:payId/confirm", checkAdmin, async (req, res) => {
  try {
    const paySnap = await db.collection("payments").doc(req.params.payId).get();
    if (!paySnap.exists)
      return res.json({ success:false, message:"Payment not found" });

    const payment = paySnap.data();
    await db.collection("payments").doc(req.params.payId).update({
      status:"confirmed",
      confirmedAt: FieldValue.serverTimestamp(),
    });
    await db.collection("users").doc(payment.uid).update({
      plan: payment.plan?.toLowerCase() || "gold",
      planActivatedAt: FieldValue.serverTimestamp(),
    });
    res.json({ success:true, message:"Payment confirmed & plan activated" });
  } catch(e) {
    res.json({ success:false, message:"Failed to confirm" });
  }
});

// Send broadcast notification (WhatsApp message template)
router.get("/broadcast-list", checkAdmin, async (req, res) => {
  try {
    const { plan="free" } = req.query;
    const snap = await db.collection("users")
      .where("plan","==",plan).get();
    const contacts = snap.docs.map(d => ({
      name: d.data().name,
      mobile: d.data().mobile,
      plan: d.data().plan,
      district: d.data().district,
    }));
    res.json({ success:true, contacts, total:contacts.length });
  } catch(e) {
    res.json({ success:false, contacts:[] });
  }
});

module.exports = router;
