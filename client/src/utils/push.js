// Browser side of push notifications.
import { api } from '../api';

// Push needs a service worker, the Push API, and a "secure context":
// https:// or http://localhost. (Not http://192.168... on a phone!)
export function isPushSupported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && window.isSecureContext;
}

// The VAPID public key comes as base64url text; the browser wants bytes.
function base64UrlToBytes(base64Url) {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

// Is this browser already subscribed?
export async function getCurrentSubscription() {
  if (!isPushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return registration ? registration.pushManager.getSubscription() : null;
}

// "Enable notifications": ask permission, subscribe, send the subscription to the server.
export async function enablePush() {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Notifications are blocked. Allow them from the lock icon next to the address bar.');
  }

  await navigator.serviceWorker.register('/sw.js');
  const registration = await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    const { publicKey } = await api.getVapidPublicKey();
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true, // we promise every push shows a notification
      applicationServerKey: base64UrlToBytes(publicKey)
    });
  }

  await api.savePushSubscription(subscription.toJSON());
  return subscription;
}
