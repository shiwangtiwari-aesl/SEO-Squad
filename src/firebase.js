import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyCL9ugJWNW3L4uFEEF4i7QzO1OiGFBIrDs",
  authDomain: "seo-squad-tracker.firebaseapp.com",
  projectId: "seo-squad-tracker",
  storageBucket: "seo-squad-tracker.firebasestorage.app",
  messagingSenderId: "812136864161",
  appId: "1:812136864161:web:e28ec5faa0df4996b513e0",
  measurementId: "G-V6D275QE7P"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export default app;