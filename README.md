# 🕊️ SangamSutra Backend v2.0.0
## Sacred Thread of Union — sangamsutra.com

**Owner:** Mithlesh Pal, Nowrozabad, Umaria MP  
**Status:** ✅ Secure & Production Ready

---

## 📋 Features

- ✅ **Secure OTP Authentication** with rate limiting
- ✅ **Encrypted Data Storage** for sensitive information
- ✅ **Admin Dashboard** with comprehensive statistics
- ✅ **Payment Processing** with audit trails
- ✅ **User Matching** with advanced filtering
- ✅ **Interest Management** system
- ✅ **Comprehensive Logging** for debugging
- ✅ **Rate Limiting** to prevent abuse
- ✅ **CORS Protection** with whitelisted origins
- ✅ **Error Handling** with detailed responses
- ✅ **Caching** for better performance
- ✅ **Audit Logging** for compliance

---

## 🚀 Quick Start

### Prerequisites
- Node.js >= 14.0.0
- npm >= 6.0.0
- Firebase Project (Firestore Database)

### Step 1: Clone Repository
```bash
git clone https://github.com/mithleshpal695-hue/sangamsutra-backend.git
cd sangamsutra-backend
```

### Step 2: Install Dependencies
```bash
npm install
```

### Step 3: Setup Environment Variables
```bash
cp .env.example .env
```

Edit `.env` and add your Firebase credentials:

**Getting Firebase Credentials:**
1. Go to [Firebase Console](https://console.firebase.google.com)
2. Select `sangamsutra-e0924` project
3. Go to Settings (⚙️) → Service Accounts
4. Click "Generate New Private Key"
5. Copy values from the downloaded JSON file

**Fill in .env:**
```env
FIREBASE_PROJECT_ID=sangamsutra-e0924
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@sangamsutra-e0924.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_STORAGE_BUCKET=sangamsutra-e0924.appspot.com

ADMIN_SECRET_KEY=your_super_secret_admin_key_min_32_chars
ENCRYPTION_KEY=your_encryption_key_min_32_chars
JWT_SECRET=your_jwt_secret_key_min_32_chars

MSG91_AUTH_KEY=your_msg91_key
MSG91_TEMPLATE_ID=your_template_id

NODE_ENV=production
PORT=5000
```

### Step 4: Run Server

**Development:**
```bash
npm run dev
```

**Production:**
```bash
npm start
```

---

## 📡 API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/send-otp` | Send OTP to mobile |
| POST | `/api/auth/verify-otp` | Verify OTP and login |
| POST | `/api/auth/admin-login` | Admin authentication |

### Users
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/users/save` | Create/update profile |
| GET | `/api/users/:uid` | Get user profile |
| GET | `/api/users` | Get all profiles (with filters) |
| DELETE | `/api/users/:uid` | Delete profile |
| GET | `/api/users/stats/count` | Get early bird count |
| POST | `/api/users/interest` | Send interest |
| GET | `/api/users/interests/:uid` | Get received interests |

### Payments
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/payments/save` | Record payment |
| POST | `/api/payments/confirm/:payId` | Confirm payment (Admin) |
| GET | `/api/payments/all` | Get all payments (Admin) |
| GET | `/api/payments/:payId` | Get payment details (Admin) |

### Admin
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/stats` | Dashboard statistics |
| GET | `/api/admin/users` | Get all users |
| POST | `/api/admin/users/:uid/status` | Update user status |
| DELETE | `/api/admin/users/:uid` | Delete user |
| POST | `/api/admin/users/:uid/plan` | Update user plan |
| GET | `/api/admin/payments` | Get all payments |
| GET | `/api/admin/broadcast-list` | Get broadcast contacts |

---

## 🔐 Security Headers

All requests (except `/health`) require:
```
x-admin-key: your_admin_secret_key
```

**Note:** Admin key must be sent in headers only, never in query parameters.

---

## 📊 Request/Response Examples

### Send OTP
```bash
curl -X POST http://localhost:5000/api/auth/send-otp \
  -H "Content-Type: application/json" \
  -d '{"mobile": "9999999999"}'
```

**Response:**
```json
{
  "success": true,
  "message": "OTP sent to +919999999999",
  "expiresIn": 600
}
```

### Verify OTP
```bash
curl -X POST http://localhost:5000/api/auth/verify-otp \
  -H "Content-Type: application/json" \
  -d '{"mobile": "9999999999", "otp": "123456"}'
```

### Admin Stats
```bash
curl -X GET http://localhost:5000/api/admin/stats \
  -H "x-admin-key: your_secret_key"
```

---

## 🌍 Deployment

### Deploy on Render.com (Recommended)

1. Sign up at [render.com](https://render.com)
2. Connect GitHub account
3. New → Web Service
4. Select this repository
5. Build command: `npm install`
6. Start command: `npm start`
7. Add all environment variables from `.env`
8. Click Deploy

### Deploy on Heroku

```bash
# Install Heroku CLI
heroku create sangamsutra-backend
heroku config:set FIREBASE_PROJECT_ID=sangamsutra-e0924
heroku config:set FIREBASE_CLIENT_EMAIL=...
# ... set all other env vars
git push heroku main
```

### Deploy on AWS

1. Use **Elastic Beanstalk** with Node.js platform
2. Upload `.env` variables to **Secrets Manager**
3. Configure environment from there

---

## 📝 Database Schema

### Collections

#### users
```
uid (string) - User ID
name (string) - Full name
email (string) - Email address
mobile (string) - 10-digit phone number
gender (string) - male/female/other
age (number) - Age in years
religion (string) - Religion
caste (string) - Caste
education (string) - Education level
occupation (string) - Occupation
state (string) - State
district (string) - District
bio (string) - Profile bio
plan (string) - free/gold/platinum/diamond
status (string) - active/inactive/blocked
createdAt (timestamp) - Creation time
updatedAt (timestamp) - Last update time
```

#### payments
```
id (string) - Payment ID (UUID)
uid (string) - User ID
plan (string) - Purchased plan
amount (number) - Amount in INR
utr (string) - UTR number (for bank transfers)
status (string) - pending_verification/confirmed/failed
createdAt (timestamp) - Creation time
confirmedAt (timestamp) - Confirmation time
```

#### otps
```
mobile (string) - Phone number
otp (string) - 6-digit OTP
expiry (number) - Expiry timestamp
attempts (number) - Failed attempts
createdAt (timestamp) - Creation time
```

#### interests
```
from (string) - Sender user ID
to (string) - Receiver user ID
status (string) - pending/accepted/rejected
createdAt (timestamp) - Creation time
```

#### audit_logs
```
action (string) - Action performed
userId (string) - User ID (if applicable)
timestamp (timestamp) - Action time
details (object) - Additional info
```

---

## 🔧 Firestore Indexes

Create these indexes in Firestore console for optimal performance:

```
Collection: users
- Fields: status (Asc), createdAt (Desc)
- Fields: plan (Asc)
- Fields: state (Asc), gender (Asc)
- Fields: district (Asc)

Collection: payments
- Fields: status (Asc), createdAt (Desc)
- Fields: uid (Asc), createdAt (Desc)

Collection: interests
- Fields: to (Asc), createdAt (Desc)
- Fields: from (Asc), status (Asc)
```

---

## 📊 Monitoring & Logs

Logs are stored in `logs/` directory:
- `error.log` - Error messages only
- `combined.log` - All logs

In production, use:
- **Render:** Built-in logs panel
- **AWS CloudWatch:** For centralized logging
- **DataDog:** For advanced monitoring

---

## 🐛 Common Issues

### Firebase Connection Error
```
Error: Missing environment variable: FIREBASE_PROJECT_ID
```
**Fix:** Verify all Firebase env vars are set correctly in `.env`

### OTP Not Sending
```
Error: MSG91 SMS failed
```
**Fix:** Verify MSG91 credentials and API key in `.env`

### Admin Access Denied
```
Error: Unauthorized - Admin key required
```
**Fix:** Send `x-admin-key` header in all admin requests

---

## 🤝 Contributing

Contributions are welcome! Please:
1. Create a feature branch
2. Make changes
3. Submit pull request

---

## 📄 License

MIT License - Feel free to use this code

---

## 📞 Support

**For issues or questions:**
- Create GitHub Issue
- Contact: mithleshpal695@gmail.com
- Phone: +91-8871945848

---

**Last Updated:** 2026-05-27  
**Version:** 2.0.0  
**Status:** ✅ Production Ready
