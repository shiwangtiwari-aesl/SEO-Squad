import {
  collection, doc, getDocs, getDoc, addDoc, updateDoc, deleteDoc,
  onSnapshot, query, orderBy, serverTimestamp, setDoc
} from 'firebase/firestore';
import { db } from './firebase';

// ===== TASKS =====
const tasksRef = collection(db, 'tasks');

export function subscribeTasks(callback) {
  return onSnapshot(query(tasksRef, orderBy('created', 'desc')), (snap) => {
    const tasks = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    callback(tasks);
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
  });
}

export async function addMeeting(meeting) {
  await addDoc(meetingsRef, { ...meeting, createdAt: serverTimestamp() });
}

export async function deleteMeeting(id) {
  await deleteDoc(doc(db, 'meetings', id));
}

// ===== ATTENDANCE =====
// Document per person per date: attendance/{userId_YYYY-MM-DD}
export function subscribeAttendance(callback) {
  return onSnapshot(collection(db, 'attendance'), (snap) => {
    const att = {};
    snap.docs.forEach(d => { att[d.id] = d.data().status; });
    callback(att);
  });
}

export async function setAttendance(userId, date, status) {
  const key = `${userId}_${date}`;
  await setDoc(doc(db, 'attendance', key), { userId, date, status, updatedAt: serverTimestamp() });
}

// ===== NOTIFICATIONS =====
const notifsRef = collection(db, 'notifications');

export function subscribeNotifications(callback) {
  return onSnapshot(query(notifsRef, orderBy('createdAt', 'desc')), (snap) => {
    const notifs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    callback(notifs);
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
  });
}

export async function updateSettings(data) {
  await setDoc(doc(db, 'settings', 'general'), data, { merge: true });
}
