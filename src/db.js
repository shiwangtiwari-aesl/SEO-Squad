import {
  collection, doc, getDocs, getDoc, addDoc, updateDoc, deleteDoc,
  onSnapshot, query, orderBy, serverTimestamp, setDoc
} from 'firebase/firestore';
import { db } from './firebase';
import TEAM from './team';

// Helper: resolve a userId (which might be a Firebase UID) to a team ID
// by checking the stored userId field's associated email or matching patterns
function resolveUserId(docData, docId) {
  // If the userId in the document matches a team member ID, use it directly
  const userId = docData.userId || '';
  const teamMember = TEAM.find(m => m.id === userId);
  if (teamMember) return userId;

  // Otherwise try to extract the team ID from the document key
  // Keys are formatted as: userId_YYYY-MM-DD
  const parts = docId.split('_');
  if (parts.length >= 2) {
    const potentialId = parts[0];
    const member = TEAM.find(m => m.id === potentialId);
    if (member) return potentialId;
  }

  // Fallback: return whatever userId is stored (could be Firebase UID)
  return userId;
}

// ===== TASKS =====
const tasksRef = collection(db, 'tasks');

export function subscribeTasks(callback) {
  return onSnapshot(query(tasksRef, orderBy('created', 'desc')), (snap) => {
    const tasks = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    callback(tasks);
  }, (err) => {
    console.error('Tasks subscription error:', err);
    callback([]);
  });
}

export async function addTask(task) {
  const docRef = await addDoc(tasksRef, { ...task, created: serverTimestamp(), updatedAt: serverTimestamp() });
  return docRef.id;
}

export async function updateTask(id, data) {
  await updateDoc(doc(db, 'tasks', id), { ...data, updatedAt: serverTimestamp() });
}

export async function deleteTask(id) {
  await deleteDoc(doc(db, 'tasks', id));
}

// ===== MEETINGS =====
const meetingsRef = collection(db, 'meetings');

export function subscribeMeetings(callback) {
  return onSnapshot(query(meetingsRef, orderBy('date', 'asc')), (snap) => {
    const meetings = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    callback(meetings);
  }, (err) => {
    console.error('Meetings subscription error:', err);
    callback([]);
  });
}

export async function addMeeting(meeting) {
  await addDoc(meetingsRef, { ...meeting, createdAt: serverTimestamp() });
}

export async function deleteMeeting(id) {
  await deleteDoc(doc(db, 'meetings', id));
}

// ===== ATTENDANCE =====
// Document per person per date: attendance/{teamId_YYYY-MM-DD}
// Always uses the team ID (e.g., 'inderjeet'), never the Firebase UID
export function subscribeAttendance(callback) {
  return onSnapshot(collection(db, 'attendance'), (snap) => {
    const att = {};
    snap.docs.forEach(d => {
      const data = d.data();
      const resolvedId = resolveUserId(data, d.id);
      const date = data.date || '';
      if (resolvedId && date) {
        // Normalize key to always be teamId_date
        att[`${resolvedId}_${date}`] = data.status;
      } else {
        // Fallback: use document ID as key
        att[d.id] = data.status;
      }
    });
    callback(att);
  }, (err) => {
    console.error('Attendance subscription error:', err);
    callback({});
  });
}

export async function setAttendance(userId, date, status) {
  // Always use team ID for the document key — never Firebase UID
  const key = `${userId}_${date}`;
  await setDoc(doc(db, 'attendance', key), { userId, date, status, updatedAt: serverTimestamp() });
}

// ===== NOTIFICATIONS =====
const notifsRef = collection(db, 'notifications');

export function subscribeNotifications(callback) {
  return onSnapshot(query(notifsRef, orderBy('createdAt', 'desc')), (snap) => {
    const notifs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    callback(notifs);
  }, (err) => {
    console.error('Notifications subscription error:', err);
    callback([]);
  });
}

export async function addNotification(text) {
  await addDoc(notifsRef, { text, createdAt: serverTimestamp(), read: false });
}

export async function markNotifsRead() {
  const snap = await getDocs(query(notifsRef));
  const batch = [];
  snap.docs.forEach(d => {
    if (!d.data().read) {
      batch.push(updateDoc(doc(db, 'notifications', d.id), { read: true }));
    }
  });
  await Promise.all(batch);
}

// ===== USERS (for password storage) =====
export async function getUserPassword(userId) {
  const snap = await getDoc(doc(db, 'users', userId));
  if (snap.exists()) return snap.data().password;
  return null;
}

export async function setUserPassword(userId, password) {
  await setDoc(doc(db, 'users', userId), { password }, { merge: true });
}

// ===== WHATSAPP LINK =====
export function subscribeSettings(callback) {
  return onSnapshot(doc(db, 'settings', 'general'), (snap) => {
    callback(snap.exists() ? snap.data() : {});
  }, (err) => {
    console.error('Settings subscription error:', err);
    callback({});
  });
}

export async function updateSettings(data) {
  await setDoc(doc(db, 'settings', 'general'), data, { merge: true });
}