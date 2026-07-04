// 小老板识货 - Service Worker
// 离线优先 + 智能缓存 + 离线 mock 数据

const CACHE_NAME = 'xiaolaoban-v1.3';
const STATIC_ASSETS = [
  '/',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png'
];

// 安装：缓存静态资源
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => {
        // icon 文件还没生成，先缓存已有的
        return cache.addAll(['/']);
      });
    })
  );
  self.skipWaiting();
});

// 激活：清理旧缓存
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      );
    })
  );
  self.clients.claim();
});

// 拦截请求
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  
  // API 请求：网络优先 + 失败用 mock
  if (url.pathname === '/analyze' && event.request.method === 'POST') {
    event.respondWith(
      fetch(event.request).catch(() => {
        return new Response(
          JSON.stringify({
            ok: true,
            result: {
              summary: '离线模式：AI 模型未连接，显示演示数据。请检查网络后重试。',
              categories: [
                {name: '方便面', estimated_count: 12, percentage: 35, status: 'normal'},
                {name: '矿泉水', estimated_count: 4, percentage: 20, status: 'low'},
                {name: '米袋', estimated_count: 8, percentage: 25, status: 'normal'},
                {name: '纸巾', estimated_count: 6, percentage: 20, status: 'low'}
              ],
              restock_suggestions: [
                {item: '矿泉水', priority: 'high', quantity: '10', reason: '库存占比仅 20%'},
                {item: '纸巾', priority: 'medium', quantity: '5', reason: '库存占比 20%'}
              ],
              total_skus: 4
            },
            offline: true
          }),
          { headers: { 'Content-Type': 'application/json' } }
        );
      })
    );
    return;
  }
  
  // 静态资源：缓存优先
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return cached || fetch(event.request).then((response) => {
        // 只缓存成功的 GET 请求
        if (response.status === 200 && event.request.method === 'GET') {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return response;
      });
    }).catch(() => {
      // 兜底：返回首页
      return caches.match('/');
    })
  );
});
