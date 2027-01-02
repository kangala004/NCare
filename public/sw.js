const CACHE_NAME = 'naatu-kolla-doctor-v3';
const APP_SHELL = [
  '/',
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
];

const IDB_NAME = 'kodimitra-reminders-db';
const IDB_STORE = 'kv';
const IDB_VERSION = 1;

function openReminderDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbGet(key) {
  return openReminderDB().then(
    (db) =>
      new Promise((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const req = tx.objectStore(IDB_STORE).get(key);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(undefined);
        } catch {
          resolve(undefined);
        }
      })
  ).catch(() => undefined);
}

function idbSet(key, value) {
  return openReminderDB().then(
    (db) =>
      new Promise((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(value, key);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch {
          resolve(false);
        }
      })
  ).catch(() => false);
}

function parseMinutes(hhmm, fallback) {
  if (typeof hhmm !== 'string' || !/^\d{2}:\d{2}$/.test(hhmm)) return fallback;
  const parts = hhmm.split(':').map(Number);
  return parts[0] * 60 + parts[1];
}

function isQuietHours(settings, nowDate) {
  if (!settings || !settings.quietHoursEnabled) return false;
  const cur = nowDate.getHours() * 60 + nowDate.getMinutes();
  const start = parseMinutes(settings.quietStart, 22 * 60);
  const end = parseMinutes(settings.quietEnd, 6 * 60);
  if (start === end) return false;
  if (start < end) return cur >= start && cur < end;
  return cur >= start || cur < end;
}

function parseTargetMs(r) {
  if (typeof r.snoozedUntilMs === 'number' && r.snoozedUntilMs > 0) return r.snoozedUntilMs;
  if (!r.date || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return Infinity;
  const [y, m, d] = r.date.split('-').map(Number);
  const [hh, mm] = (r.time && /^\d{2}:\d{2}$/.test(r.time) ? r.time : '08:00').split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0).getTime();
}

function getTypeLabel(type, te) {
  const map = {
    vaccination: te ? 'టీకా' : 'Vaccination',
    medicine: te ? 'మందు' : 'Medicine',
    feed: te ? 'దాణా' : 'Feed',
    'egg-check': te ? 'గుడ్ల సేకరణ' : 'Egg Collection',
    'vet-visit': te ? 'వైద్యుని అపాయింట్‌మెంట్' : 'Doctor Appointment',
    deworming: te ? 'నులిపురుగుల మందు' : 'Deworming',
    'shed-cleaning': te ? 'షెడ్ శుభ్రత' : 'Shed Cleaning',
    'water-tank': te ? 'నీటి ట్యాంక్ శుభ్రత' : 'Water Tank Cleaning',
    'litter-change': te ? 'పొట్టు మార్చడం' : 'Litter Change',
  };
  return map[type] || (te ? 'కస్టమ్ రిమైండర్' : 'Custom Reminder');
}

async function checkDueRemindersInSW() {
  const [reminders, settings, lang] = await Promise.all([
    idbGet('reminders'),
    idbGet('settings'),
    idbGet('language'),
  ]);
  if (!Array.isArray(reminders) || reminders.length === 0) return;

  const te = lang === 'te';
  const nowMs = Date.now();
  const quiet = isQuietHours(settings, new Date(nowMs));
  const offsets = [1, 5, 15];
  const maxAttempts = settings && settings.repeatVoiceEnabled === false ? 1 : 3;
  let changed = false;

  const updated = [];
  for (const r of reminders) {
    if (!r || r.done || r.missed) {
      updated.push(r);
      continue;
    }
    const targetMs = parseTargetMs(r);
    if (nowMs < targetMs) {
      updated.push(r);
      continue;
    }

    const next = { ...r };
    const elapsedMin = (nowMs - targetMs) / 60000;
    const textOn = next.textEnabled !== false && (!settings || settings.textEnabled !== false);
    let shouldShow = false;

    if (next.voiceTargetMs !== targetMs) {
      next.voiceTargetMs = targetMs;
      next.voiceAttempts = 0;
      next.textNotifiedForTargetMs = undefined;
      changed = true;
    }

    if (textOn && next.textNotifiedForTargetMs !== targetMs) {
      next.textNotifiedForTargetMs = targetMs;
      next.textNotifiedAtMs = nowMs;
      shouldShow = true;
      changed = true;
    } else if (elapsedMin <= 24 * 60) {
      const attempts = next.voiceAttempts || 0;
      if (attempts < maxAttempts && offsets[attempts] !== undefined && elapsedMin >= offsets[attempts]) {
        next.voiceAttempts = attempts + 1;
        next.lastVoiceAtMs = nowMs;
        if (!quiet) shouldShow = true;
        changed = true;
      }
    }

    if (elapsedMin > 24 * 60 || (next.voiceAttempts || 0) >= maxAttempts && elapsedMin >= 20) {
      next.missed = true;
      changed = true;
    }

    if (shouldShow && self.registration && typeof self.registration.showNotification === 'function') {
      const typeLabel = getTypeLabel(next.type, te);
      const title = te
        ? `కోడిమిత్ర - ${next.titleTe || typeLabel}`
        : `KodiMitra - ${next.titleEn || typeLabel}`;
      const body = te
        ? `${typeLabel} సమయం అయింది. యాప్ తెరవండి లేదా పూర్తి నొక్కండి.`
        : `${typeLabel} is due now. Tap Done or open the app for voice alert.`;
      await self.registration.showNotification(title, {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: `kodimitra-rem-${next.id}`,
        renotify: true,
        requireInteraction: true,
        silent: quiet,
        vibrate: quiet ? undefined : [250, 120, 250, 120, 350],
        data: { reminderId: next.id, url: '/' },
        actions: [
          { action: 'done', title: te ? 'పూర్తి' : 'Done' },
          { action: 'snooze30', title: te ? '30 నిమి. వాయిదా' : 'Snooze 30 min' },
        ],
      }).catch(() => undefined);
    }

    updated.push(next);
  }

  if (changed) {
    await idbSet('reminders', updated);
  }
}

async function queuePendingActionInSW(action, reminderId) {
  const existing = (await idbGet('pendingActions')) || [];
  const next = Array.isArray(existing) ? existing : [];
  next.push({ action, reminderId, atMs: Date.now() });
  await idbSet('pendingActions', next);

  // Immediately reflect Done / Snooze 30 min in IndexedDB reminders so background sync won't re-notify
  const reminders = await idbGet('reminders');
  if (Array.isArray(reminders)) {
    const snoozeMs = Date.now() + 30 * 60000;
    const updated = reminders.map((r) => {
      if (!r || r.id !== reminderId) return r;
      if (action === 'done') {
        return { ...r, done: true, doneAtMs: Date.now(), missed: false, snoozedUntilMs: undefined };
      }
      if (action === 'snooze30') {
        return {
          ...r,
          done: false,
          missed: false,
          snoozedUntilMs: snoozeMs,
          voiceAttempts: 0,
          voiceTargetMs: snoozeMs,
          textNotifiedForTargetMs: undefined,
        };
      }
      return r;
    });
    await idbSet('reminders', updated);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL).catch(() => undefined))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('/', clone));
          return response;
        })
        .catch(() => caches.match('/'))
    );
    return;
  }

  if (
    url.origin === self.location.origin ||
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            if (response && response.status === 200) {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            }
            return response;
          })
          .catch(() => cached);
      })
    );
  }
});

// Background Periodic Sync / One-off Sync when app tab is closed (supported on Chromium/Android PWAs)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'kodimitra-reminder-check') {
    event.waitUntil(checkDueRemindersInSW());
  }
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'kodimitra-reminder-check') {
    event.waitUntil(checkDueRemindersInSW());
  }
});

// Web Push / FCM listener so server-triggered reminders work even when the app is force-closed
self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : '' };
  }
  const te = payload.language === 'te';
  const title = payload.title || (te ? 'కోడిమిత్ర రిమైండర్' : 'KodiMitra Reminder');
  const body =
    payload.body ||
    (te
      ? 'రిమైండర్ సమయం అయింది. వాయిస్ కోసం యాప్ తెరవండి.'
      : 'Your reminder is due now. Open the app for voice alert.');
  const reminderId = payload.reminderId || '';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: reminderId ? `kodimitra-rem-${reminderId}` : 'kodimitra-rem-push',
      renotify: true,
      requireInteraction: true,
      vibrate: [250, 120, 250, 120, 350],
      data: { reminderId, url: '/' },
      actions: [
        { action: 'done', title: te ? 'పూర్తి' : 'Done' },
        { action: 'snooze30', title: te ? '30 నిమి. వాయిదా' : 'Snooze 30 min' },
      ],
    })
  );
});

// Handle Voice/Text Reminder notification button clicks (Done / Snooze 30 min)
// Works both while app is open and when all app tabs are closed (via IndexedDB queue)
self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action || 'open';
  const data = notification.data || {};
  const reminderId = data.reminderId || '';

  notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clientList) => {
      if (action === 'done' || action === 'snooze30') {
        if (reminderId) {
          await queuePendingActionInSW(action, reminderId);
        }
        if (clientList.length > 0) {
          const client = clientList[0];
          client.postMessage({
            type: 'REMINDER_ACTION',
            action,
            reminderId,
          });
        }
        // When user explicitly taps Done/Snooze 30 min with app closed, state is saved silently in IndexedDB!
        return undefined;
      }

      for (const client of clientList) {
        if ('focus' in client) {
          if (reminderId) {
            client.postMessage({
              type: 'REMINDER_ACTION',
              action: 'open',
              reminderId,
            });
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(
          reminderId
            ? `/?reminderAction=open&reminderId=${encodeURIComponent(reminderId)}`
            : '/'
        );
      }
      return undefined;
    })
  );
});
