const CACHE_VERSION = 'v4';
const CACHE_NAME = `bahrna-cache-${CACHE_VERSION}`;

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './Premium Seafood Marketplace Icon.png'
];

// تثبيت الـ Service Worker وتخزين الملفات الأساسية وصورة التطبيق في الكاش سايفر
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(CORE_ASSETS).catch((err) => {
        console.warn('Some core assets could not be pre-cached:', err);
      });
    })
  );
  self.skipWaiting();
});

// تفعيل النسخة الجديدة وحذف أي نسخ قديمة من الكاش تلقائياً
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key.startsWith('bahrna-cache-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

// اعتراض طلبات الشبكة وإدارة الكاش سايفر
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // عدم تخزين طلبات قاعدة البيانات Supabase في الكاش لتبقى البيانات محدثة
  if (url.hostname.includes('supabase.co')) {
    return;
  }

  // استراتيجية Network-First لصفحة التطبيق الرئيسية مع العودة للكاش عند انقطاع الاتصال
  if (request.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname === '/') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() =>
          caches.match(request).then((cached) => cached || caches.match('./index.html'))
        )
    );
    return;
  }

  // استراتيجية Cache-First مع تحديث في الخلفية لباقي الملفات، الأيقونات، والصور
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const networkFetch = fetch(request)
        .then((networkResponse) => {
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            (networkResponse.type === 'basic' ||
              networkResponse.type === 'cors' ||
              networkResponse.type === 'opaque')
          ) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || networkFetch;
    })
  );
});
