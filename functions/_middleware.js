// Site suspension. Keep the native app's public blog feed and association file available.
const appPaths = new Set(['/api/naver-blog', '/.well-known/assetlinks.json']);

export function onRequest({request, next}) {
  const path = new URL(request.url).pathname;
  if (appPaths.has(path)) return next();

  const headers = {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    'Retry-After': '86400',
    'X-Content-Type-Options': 'nosniff',
    'X-Promotors-Status': 'site-paused',
    'X-Request-Id': request.headers.get('cf-ray') || crypto.randomUUID()
  };
  const message = '현재 프로모터스 웹사이트 운영이 중단되었습니다.';
  return new Response(request.method === 'HEAD' ? null : message, {status: 503, headers});
}
