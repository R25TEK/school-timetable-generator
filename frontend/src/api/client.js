// WHY: Centralised fetch layer so every API call uses credentials, JSON headers,
// and consistent error handling. If the shape changes, one file changes.

async function request(path, options = {}) {
  const res = await fetch('/api' + path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (res.status === 204) return null;

  const body = await res.json().catch(() => ({}));

  if (!res.ok) {
    const msg = body.error || `Request failed (${res.status})`;
    throw new Error(msg);
  }

  return body;
}

export const api = {
  get: (p) => request(p),
  post: (p, data) =>
    request(p, { method: 'POST', body: JSON.stringify(data) }),
  put: (p, data) =>
    request(p, { method: 'PUT', body: JSON.stringify(data) }),
  del: (p) => request(p, { method: 'DELETE' }),
};
