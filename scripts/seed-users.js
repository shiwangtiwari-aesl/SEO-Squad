/**
 * Run this ONCE after setting up Firebase to create all team member accounts.
 *
 * Prerequisites:
 *   1. Install Firebase CLI: npm install -g firebase-tools
 *   2. Login: firebase login
 *   3. Enable Email/Password auth in Firebase Console > Authentication > Sign-in method
 *
 * Usage:
 *   node scripts/seed-users.js
 *
 * This script uses the Firebase Admin SDK to create user accounts.
 * You need to download a service account key from:
 *   Firebase Console > Project Settings > Service Accounts > Generate New Private Key
 * Save it as scripts/serviceAccountKey.json
 */

const admin = require('firebase-admin');
const serviceAccount = require('./serviceAccountKey.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const TEAM = [
  { email: 'shubhamkumar@aesl.in', password: 'shubham123', displayName: 'Shubham Kumar' },
  { email: 'shiwangtiwari@aesl.in', password: 'shiwang123', displayName: 'Shiwang Tiwari' },
  { email: 'inderjeetsharma@aesl.in', password: 'inderjeet123', displayName: 'Inderjeet Sharma' },
  { email: 'kuldeepsharma@aesl.in', password: 'kuldeep123', displayName: 'Kuldeep Sharma' },
  { email: 'anujsinghal@aesl.in', password: 'anuj123', displayName: 'Anuj Singhal' },
  { email: 'jatinbola@aesl.in', password: 'jatin123', displayName: 'Jatin Bola' },
  { email: 'tiaaverma@aesl.in', password: 'tiaa123', displayName: 'Tiaa Verma' },
];

async function seedUsers() {
  for (const user of TEAM) {
    try {
      const created = await admin.auth().createUser({
        email: user.email,
        password: user.password,
        displayName: user.displayName,
      });
      console.log(`Created: ${user.email} (uid: ${created.uid})`);
    } catch (err) {
      if (err.code === 'auth/email-already-exists') {
        console.log(`Already exists: ${user.email}`);
      } else {
        console.error(`Error creating ${user.email}:`, err.message);
      }
    }
  }
  console.log('\nDone! All users created.');
  process.exit(0);
}

seedUsers();
