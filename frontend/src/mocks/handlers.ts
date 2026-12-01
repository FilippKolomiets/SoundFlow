import {http, HttpResponse} from 'msw';
import {handleMockRequest} from '@/src/mocks/mockRouter';

export const handlers = [
  http.all('/api/v1/*', async ({request}) => {
    const url = new URL(request.url);
    const pathWithQuery = `${url.pathname}${url.search}`;
    const headers: Record<string, string> = {};
    request.headers.forEach((value, key) => {
      headers[key] = value;
    });

    let body: unknown;
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      const text = await request.text();
      if (text) {
        try {
          body = JSON.parse(text);
        } catch {
          body = text;
        }
      }
    }

    const result = await handleMockRequest(
      request.method,
      pathWithQuery,
      body,
      headers,
      request.signal,
    );

    if (result.status === 204) {
      return new HttpResponse(null, {status: 204});
    }

    return HttpResponse.json(result.body as Record<string, unknown>, {
      status: result.status,
    });
  }),
];
