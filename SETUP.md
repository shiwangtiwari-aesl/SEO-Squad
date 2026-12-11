# SEO Squad Tracker — Setup Guide

A React + Firebase full-stack team task management app for the SEO team at Aakash Educational Services.

**Stack:** React 18 + Vite + Firebase (Auth + Firestore) + Netlify

---

## Step 1: Create a Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click **"Add project"** → name it `seo-squad-tracker` → Continue
3. Disable Google Analytics (not needed) → **Create Project**
4. Wait for it to finish → **Continue**

## Step 2: Enable Authentication

1. In Firebase Console sidebar → **Authentication** → **Get started**
2. Click **Sign-in method** tab
3. Enable **Email/Password** → toggle the first switch ON → **Save**

## Step 3: Create Firestore Database

1. In Firebase Console sidebar → **Firestore Database** → **Create database**
2. Select **Start in test mode** (we'll add rules later)
3. Pick the closest region (asia-south1 for India) → **Enable**

## Step 4: Get Firebase Config

1. In Firebase Console → **Project Settings** (gear icon, top-left)
2. Scroll down to **"Your apps"** → Click the **web icon** `</>`
3. Register the app — name it `seo-squad-tracker` → **Register app**
4. Copy the `firebaseConfig` object — you'll need it next
5. Click **Continue to console**

## Step 5: Set Up the Code

```bash
# Clone or download this project folder
cd seo-squad-tracker

# Install dependencies
npm install
```

Now open `src/firebase.js` and replace the placeholder config:

```js
const firebaseConfig = {
  apiKey: "AIzaSy...",              // ← paste your values
  authDomain: "seo-squad-tracker.firebaseapp.com",
  projectId: "seo-squad-tracker",
  storageBucket: "seo-squad-tracker.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
```

## Step 6: Create Team User Accounts

You need to create Firebase Auth accounts for each team member.

### Option A: Using the seed script (recommended)

1. In Firebase Console → **Project Settings** → **Service Accounts**
2. Click **"Generate new private key"** → Save as `scripts/serviceAccountKey.json`
3. Run:

```bash
npm install firebase-admin
node scripts/seed-users.js
```

This creates all 7 user accounts automatically.

### Option B: Manually in Firebase Console

1. Go to **Authentication** → **Users** tab
2. Click **"Add user"** for each team member:

| Email | Password |
|-------|----------|
| shubhamkumar@aesl.in | shubham123 |
| shiwangtiwari@aesl.in | shiwang123 |
| inderjeetsharma@aesl.in | inderjeet123 |
| kuldeepsharma@aesl.in | kuldeep123 |
| anujsinghal@aesl.in | anuj123 |
| jatinbola@aesl.in | jatin123 |
| tiaaverma@aesl.in | tiaa123 |

## Step 7: Test Locally

```bash
npm run dev
```

Open `http://localhost:5173` — try logging in with any team member's credentials.

## Step 8: Set Firestore Security Rules

In Firebase Console → **Firestore Database** → **Rules** tab, replace with:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Only authenticated users can read/write
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

Click **Publish**.

## Step 9: Deploy to Netlify

### Option A: Drag and drop (simplest)

```bash
npm run build
```

1. Go to [app.netlify.com](https://app.netlify.com)
2. Sign up / Log in
3. Click **"Add new site"** → **"Deploy manually"**
4. Drag the `dist/` folder onto the upload area
5. Done! You get a URL like `random-name.netlify.app`

### Option B: Git-based deploy (auto-updates)

1. Push this project to a GitHub repo
2. In Netlify → **"Import from Git"** → select the repo
3. Build command: `npm run build`
4. Publish directory: `dist`
5. Click **Deploy**

Every push to main will auto-deploy.

### Set a custom subdomain

In Netlify → **Site configuration** → **Domain management** → **Change site name**
Pick something like: `seo-squad.netlify.app`

## Step 10: Share with Team

Send the Netlify URL to your team. Each person logs in with their email and password from the table above. They can change their password from the user menu (top-right).

---

## Notes

- **Data is real-time:** When anyone creates a task, updates status, or marks attendance, everyone sees it instantly — no refresh needed.
- **Password change:** Each person can change their password from the top-right user menu.
- **WhatsApp:** The manager can set the WhatsApp group link from the Dashboard. Everyone sees it.
- **Works everywhere:** The app is fully responsive — mobile, tablet, desktop.
- **Free tier limits:** Firebase free tier gives you 1 GB Firestore storage, 50K reads/day, 20K writes/day — more than enough for a team of 7.

## Project Structure

```
seo-squad-tracker/
├── index.html              # Entry HTML
├── package.json            # Dependencies
├── vite.config.js          # Vite build config
├── public/
│   └── favicon.svg         # App icon
├── scripts/
│   └── seed-users.js       # Creates Firebase Auth accounts
└── src/
    ├── main.jsx            # React entry point
    ├── App.jsx             # Main app with all pages
    ├── Login.jsx           # Login screen
    ├── AuthContext.jsx     # Firebase Auth context
    ├── firebase.js         # Firebase config (EDIT THIS)
    ├── db.js               # All Firestore operations
    ├── team.js             # Team members data
    ├── Icons.jsx           # SVG icon components
    └── index.css           # All styles
```
