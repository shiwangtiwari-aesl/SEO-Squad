import {
  collection, doc, getDocs, addDoc, updateDoc, deleteDoc,
  onSnapshot, query, orderBy, serverTimestamp, setDoc, where
} from 'firebase/firestore';
import { db } from './firebase';
import TEAM from './team';

function resolveUserId(data, docId) {
  const userId = data.userId || '';
  if (TEAM.find(m => m.id === userId)) return userId;
  const parts = docId.split('_');
  if (parts.length >= 2 && TEAM.find(m => m.id === parts[0])) return parts[0];
  return userId;
}
function errFallback(name, fallback) {
  return (err) => { console.error(name, err); fallback(); };
}

// ===== TASKS =====
export function subscribeTasks(cb) {
  return onSnapshot(collection(db, 'tasks'), (snap) => {
    const tasks = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    tasks.sort((a, b) => {
      const aT = a.created?.toDate?.() || new Date(0);
      const bT = b.created?.toDate?.() || new Date(0);
      return bT - aT;
    });
    cb(tasks);
  }, errFallback('tasks', () => cb([])));
}
export async function addTask(task) {
  const ref = await addDoc(collection(db, 'tasks'), { ...task, created: serverTimestamp(), updatedAt: serverTimestamp() });
  return ref.id;
}
export async function updateTask(id, data) {
  await updateDoc(doc(db, 'tasks', id), { ...data, updatedAt: serverTimestamp() });
}
export async function deleteTask(id) {
  await deleteDoc(doc(db, 'tasks', id));
}

// ===== TASK HISTORY =====
// Each edit creates a history entry under tasks/{taskId}/history
export async function addTaskHistory(taskId, entry) {
  await addDoc(collection(db, 'tasks', taskId, 'history'), { ...entry, timestamp: serverTimestamp() });
}
export function subscribeTaskHistory(taskId, cb) {
  return onSnapshot(query(collection(db, 'tasks', taskId, 'history'), orderBy('timestamp', 'desc')), (snap) => {
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  }, errFallback('history', () => cb([])));
}

// ===== TASK COMMENTS =====
export async function addTaskComment(taskId, comment) {
  await addDoc(collection(db, 'tasks', taskId, 'comments'), { ...comment, timestamp: serverTimestamp() });
}
export function subscribeTaskComments(taskId, cb) {
  return onSnapshot(query(collection(db, 'tasks', taskId, 'comments'), orderBy('timestamp', 'asc')), (snap) => {
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  }, errFallback('comments', () => cb([])));
}

// ===== APPROVALS =====
export function subscribeApprovals(cb) {
  return onSnapshot(query(collection(db, 'approvals'), orderBy('createdAt', 'desc')), (snap) => {
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  }, errFallback('approvals', () => cb([])));
}
export async function createApproval(data) {
  await addDoc(collection(db, 'approvals'), { ...data, status: 'pending', createdAt: serverTimestamp() });
}
export async function resolveApproval(id, status, approvedBy) {
  await updateDoc(doc(db, 'approvals', id), { status, approvedBy, resolvedAt: serverTimestamp() });
}

// ===== MEETINGS =====
export function subscribeMeetings(cb) {
  return onSnapshot(query(collection(db, 'meetings'), orderBy('date', 'asc')), (snap) => {
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  }, errFallback('meetings', () => cb([])));
}
export async function addMeeting(meeting) {
  await addDoc(collection(db, 'meetings'), { ...meeting, createdAt: serverTimestamp() });
}
export async function deleteMeeting(id) {
  await deleteDoc(doc(db, 'meetings', id));
}

// ===== ATTENDANCE =====
export function subscribeAttendance(cb) {
  return onSnapshot(collection(db, 'attendance'), (snap) => {
    const att = {};
    snap.docs.forEach(d => {
      const data = d.data();
      const rid = resolveUserId(data, d.id);
      const date = data.date || '';
      if (rid && date) att[`${rid}_${date}`] = data.status;
      else att[d.id] = data.status;
    });
    cb(att);
  }, errFallback('attendance', () => cb({})));
}
export async function setAttendance(userId, date, status) {
  const key = `${userId}_${date}`;
  await setDoc(doc(db, 'attendance', key), { userId, date, status, updatedAt: serverTimestamp() });
}

// ===== NOTIFICATIONS =====
export function subscribeNotifications(cb) {
  return onSnapshot(query(collection(db, 'notifications'), orderBy('createdAt', 'desc')), (snap) => {
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  }, errFallback('notifications', () => cb([])));
}
export async function addNotification(text, forUsers = []) {
  await addDoc(collection(db, 'notifications'), { text, forUsers, createdAt: serverTimestamp(), read: false });
}
export async function markNotifsRead() {
  const snap = await getDocs(collection(db, 'notifications'));
  await Promise.all(snap.docs.filter(d => !d.data().read).map(d => updateDoc(doc(db, 'notifications', d.id), { read: true })));
}

// ===== NICKNAMES =====
export function subscribeNicknames(cb) {
  return onSnapshot(doc(db, 'settings', 'nicknames'), (snap) => {
    cb(snap.exists() ? snap.data() : {});
  }, errFallback('nicknames', () => cb({})));
}
export async function setNickname(userId, nickname) {
  await setDoc(doc(db, 'settings', 'nicknames'), { [userId]: nickname }, { merge: true });
}

// ===== TEAM CHAT =====
export function subscribeChat(cb) {
  return onSnapshot(query(collection(db, 'chat'), orderBy('timestamp', 'desc')), (snap) => {
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  }, errFallback('chat', () => cb([])));
}
export async function sendChatMessage(msg) {
  await addDoc(collection(db, 'chat'), { ...msg, timestamp: serverTimestamp() });
}

// ===== SETTINGS =====
export function subscribeSettings(cb) {
  return onSnapshot(doc(db, 'settings', 'general'), (snap) => {
    cb(snap.exists() ? snap.data() : {});
  }, errFallback('settings', () => cb({})));
}
export async function updateSettings(data) {
  await setDoc(doc(db, 'settings', 'general'), data, { merge: true });
}