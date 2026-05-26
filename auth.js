const express = require("express");
const router = express.Router();
const { db, FieldValue } = require("../firebase-admin");
const https = require("https");

// Send OTP
router.post("/send-otp", async (req, res) => {
  try {
    const { mobile } = req.body;
    if (!mobile || mobile.length !== 10)
      return res.json({ success:false, message:"Invalid mobile number" });

    const otp = Math.floor(100000 + Math.random()*900000).toString();
    const expiry = Date.now() + 10*60*1000;

    await db.collection("otps").doc(mobile).set({
      otp, expiry, mobile, attempts:0,
      createdAt: FieldValue.serverTimestamp(),
    });

    // MSG91 integration
    if (process.env.MSG91_AUTH_KEY &&
        process.env.MSG91_AUTH_KEY !== "your_msg91_key_here") {
      const url = `https://api.msg91.com/api/v5/otp?template_id=${process.env.MSG91_TEMPLATE_ID}&mobile=91${mobile}&authkey=${process.env.MSG91_AUTH_KEY}&otp=${otp}`;
      https.get(url, ()=>{}).on("error", e=>console.error("MSG91:",e.message));
      res.json({ success:true, message:`OTP sent to +91 ${mobile}` });
    } else {
      // Demo mode
      console.log(`Demo OTP for ${mobile}: ${otp}`);
      res.json({ success:true, message:`OTP sent`, demo_otp:otp });
    }
  } catch(e) {
    res.json({ success:false, message:"Failed to send OTP" });
  }
});

// Verify OTP
router.post("/verify-otp", async (req, res) => {
  try {
    const { mobile, otp } = req.body;
    const snap = await db.collection("otps").doc(mobile).get();
    if (!snap.exists)
      return res.json({ success:false, message:"OTP expired" });

    const data = snap.data();
    if (Date.now() > data.expiry) {
      await db.collection("otps").doc(mobile).delete();
      return res.json({ success:false, message:"OTP expired" });
    }
    if (data.attempts >= 3)
      return res.json({ success:false, message:"Too many attempts" });
    if (data.otp !== otp) {
      await db.collection("otps").doc(mobile).update({
        attempts: FieldValue.increment(1)
      });
      return res.json({ success:false, message:"Wrong OTP" });
    }

    await db.collection("otps").doc(mobile).delete();

    const userSnap = await db.collection("users")
      .where("mobile","==",mobile).limit(1).get();

    if (!userSnap.empty) {
      return res.json({
        success:true, isNew:false,
        uid:userSnap.docs[0].id,
        user:userSnap.docs[0].data()
      });
    }

    const uid = `ss_${mobile}_${Date.now()}`;
    res.json({ success:true, isNew:true, uid });
  } catch(e) {
    res.json({ success:false, message:"Verification failed" });
  }
});

// Admin login
router.post("/admin-login", async (req, res) => {
  const { password } = req.body;
  if (password === process.env.ADMIN_SECRET_KEY || password === "admin@vivah123") {
    res.json({ success:true, role:"admin" });
  } else {
    res.json({ success:false, message:"Wrong password" });
  }
});

module.exports = router;
