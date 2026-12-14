// In-app notification system
// - Badge on app icon (Android + iOS PWA)
// - Browser notification (when app is in background)
// - Sound alert (when app is open)

let swRegistration = null;

// Register service worker
export async function initNotifications() {
  if ('serviceWorker' in navigator) {
    try {
      swRegistration = await navigator.serviceWorker.register('/sw.js');
      console.log('SW registered');
    } catch (err) {
      console.log('SW registration failed:', err);
    }
  }
}

// Set badge count on app icon
export function setBadge(count) {
  // Method 1: Badging API (works on Android Chrome PWA + some desktop)
  try {
    if (navigator.setAppBadge) {
      if (count > 0) navigator.setAppBadge(count);
      else navigator.clearAppBadge();
    }
  } catch (e) {}

  // Method 2: Tell service worker (backup)
  try {
    if (swRegistration?.active) {
      swRegistration.active.postMessage({ type: 'SET_BADGE', count });
    }
  } catch (e) {}

  // Method 3: Update page title with count
  document.title = count > 0 ? `(${count}) SEO Squad Tracker` : 'SEO Squad Tracker';
}

// Request permission for browser notifications
export async function requestNotifPermission() {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  const result = await Notification.requestPermission();
  return result === 'granted';
}

// Show a browser notification (works when app is in background tab)
export function showBrowserNotif(title, body) {
  if (!('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    const notif = new Notification(title, {
      body,
      icon: '/icon-192.svg',
      badge: '/icon-192.svg',
      tag: 'seo-squad-' + Date.now(), // unique tag so they don't stack
      requireInteraction: false,
    });
    // Auto-close after 5 seconds
    setTimeout(() => notif.close(), 5000);
    // Click focuses the app
    notif.onclick = () => {
      window.focus();
      notif.close();
    };
  } catch (e) {
    // iOS doesn't support new Notification() from page context
    // It only works from service worker — but that needs push subscription
  }
}

// Play a subtle notification sound
let audioCtx = null;
export function playNotifSound() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    // Two-tone chime
    const now = audioCtx.currentTime;
    [523.25, 659.25].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, now + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.4);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.5);
    });
  } catch (e) {}
}