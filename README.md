# 🕊️ SangamSutra Backend
## sangamsutra.com — Sacred Thread of Union
### Owner: Mithlesh Pal, Nowrozabad, Umaria MP

---

## API Endpoints

### Auth
- POST /api/auth/send-otp      → Send OTP to mobile
- POST /api/auth/verify-otp    → Verify OTP
- POST /api/auth/admin-login   → Admin login

### Users
- POST /api/users/save         → Save/update profile
- GET  /api/users/:uid         → Get user profile
- GET  /api/users              → Get all profiles
- DELETE /api/users/:uid       → Delete profile
- GET  /api/users/stats/count  → Early bird count
- POST /api/users/interest     → Send interest

### Payments
- POST /api/payments/save      → Record payment
- POST /api/payments/confirm/:id → Confirm payment
- GET  /api/payments/all       → All payments (admin)

### Admin (requires x-admin-key header)
- GET  /api/admin/stats        → Dashboard stats
- GET  /api/admin/users        → All users
- POST /api/admin/users/:uid/status → Block/unblock
- DELETE /api/admin/users/:uid → Delete user
- POST /api/admin/users/:uid/plan → Update plan
- GET  /api/admin/payments     → All payments
- POST /api/admin/payments/:id/confirm → Confirm
- GET  /api/admin/broadcast-list → WhatsApp list

---

## Setup

### Step 1 — Get Firebase Service Account Key
1. Go to console.firebase.google.com
2. sangamsutra-e0924 project
3. Settings (gear icon) → Service Accounts
4. Click "Generate New Private Key"
5. Download JSON file

### Step 2 — Setup Environment
cp .env.example .env
# Fill in values from downloaded JSON

### Step 3 — Install & Run
npm install
npm start

### Step 4 — Deploy on Render.com (Free)
1. Go to render.com
2. Sign up with GitHub
3. New → Web Service
4. Connect GitHub repo
5. Build: npm install
6. Start: npm start
7. Add environment variables
8. Deploy!

---

## Admin Access
Header: x-admin-key: sangamsutra_admin_2026_mithlesh
Or use query: ?adminKey=sangamsutra_admin_2026_mithlesh

---

## UPI Details
PhonePe: 8871945848@ybl
GPay:    mithleshpal555@oksbi
Owner:   Mithlesh Pal
