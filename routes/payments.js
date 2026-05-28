const express = require("express");
const router = express.Router();
const { db, FieldValue } = require("../firebase-admin");
const { v4: uuidv4 } = require("uuid");

// Save payment record
router.post("/save", async (req, res) => {
  try {
    const { uid, plan, amount, utr } = req.body;
    if (!uid || !plan || !amount)
      return res.json({ success:false, message:"Missing fields" });

    const payId = uuidv4();
    await db.collection("payments").doc(payId).set({
      id: payId, uid, plan, amount,
      utr: utr || "",
      status: "pending_verification",
      createdAt: FieldValue.serverTimestamp(),
    });

    res.json({ success:true, paymentId:payId, message:"Payment recorded" });
  } catch(e) {
    res.json({ success:false, message:"Failed to save payment" });
  }
});

// Verify/Confirm payment (Admin only)
router.post("/confirm/:payId", async (req, res) => {
  try {
    const { adminKey } = req.body;
    if (adminKey !== process.env.ADMIN_SECRET_KEY && adminKey !== "admin@vivah123")
      return res.json({ success:false, message:"Unauthorized" });

    const paySnap = await db.collection("payments").doc(req.params.payId).get();
    if (!paySnap.exists)
      return res.json({ success:false, message:"Payment not found" });

    const payment = paySnap.data();

    // Update payment status
    await db.collection("payments").doc(req.params.payId).update({
      status: "confirmed",
      confirmedAt: FieldValue.serverTimestamp(),
    });

    // Update user plan
    await db.collection("users").doc(payment.uid).update({
      plan: payment.plan,
      planActivatedAt: FieldValue.serverTimestamp(),
    });

    res.json({ success:true, message:"Payment confirmed and plan activated" });
  } catch(e) {
    res.json({ success:false, message:"Confirmation failed" });
  }
});

// Get all payments (Admin)
router.get("/all", async (req, res) => {
  try {
    const { adminKey } = req.query;
    if (adminKey !== process.env.ADMIN_SECRET_KEY && adminKey !== "admin@vivah123")
      return res.json({ success:false, message:"Unauthorized" });

    const snap = await db.collection("payments")
      .orderBy("createdAt","desc").limit(100).get();
    const payments = snap.docs.map(d => ({ id:d.id, ...d.data() }));

    const revenue = payments
      .filter(p => p.status === "confirmed")
      .reduce((sum, p) => sum + (p.amount || 0), 0);

    res.json({ success:true, payments, total:payments.length, revenue });
  } catch(e) {
    res.json({ success:false, payments:[] });
  }
});

module.exports = router;
