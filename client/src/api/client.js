/*
 * One place for every call to the backend. Pages never call fetch() directly:
 * they call api.something(), which adds the token, parses JSON and turns
 * error responses into an ApiError with a readable message.
 */
const BASE_URL = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'triage_token';

// localStorage can throw (private mode, blocked storage), so guard every access.
export const tokenStore = {
  get() {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token) {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* the user just won't stay logged in after a refresh */
    }
  },
  clear() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* nothing to clear */
    }
  },
};

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

/** Best human-readable message for an error, preferring field-level details. */
export function describeError(error) {
  if (Array.isArray(error?.details) && error.details.length > 0) {
    return error.details.map((detail) => detail.message).join(' ');
  }
  return error?.message || 'Something went wrong';
}

/** Turns server validation details into { fieldName: message } for forms. */
export function fieldErrorsFrom(error) {
  if (!Array.isArray(error?.details)) return {};
  return Object.fromEntries(
    error.details.filter((detail) => detail.field).map((detail) => [detail.field, detail.message])
  );
}

let handleUnauthorized = () => {};
export function setUnauthorizedHandler(handler) {
  handleUnauthorized = handler;
}

async function request(path, { method = 'GET', body, params } = {}) {
  const url = new URL(BASE_URL + path, window.location.origin);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value);
    }
  }

  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Is the API running on port 4000?', 0);
  }

  if (response.status === 204) return null;

  const payload = await response.json().catch(() => null);

  // Our API always answers with JSON. A non-JSON 5xx comes from the dev proxy or a
  // load balancer when the API itself is down.
  if (!payload && response.status >= 500) {
    throw new ApiError('Cannot reach the server. Is the API running on port 4000?', response.status);
  }

  if (!response.ok) {
    // A logged-in request was rejected: the token expired or the account is gone.
    if (response.status === 401 && token) handleUnauthorized();
    throw new ApiError(
      payload?.error?.message || `Request failed with status ${response.status}`,
      response.status,
      payload?.error?.details
    );
  }

  return payload;
}

export const api = {
  register: (data) => request('/auth/register', { method: 'POST', body: data }),
  login: (data) => request('/auth/login', { method: 'POST', body: data }),
  me: () => request('/auth/me'),

  listIncidents: (params) => request('/incidents', { params }),
  getIncident: (id) => request(`/incidents/${id}`),
  createIncident: (data) => request('/incidents', { method: 'POST', body: data }),
  updateIncident: (id, data) => request(`/incidents/${id}`, { method: 'PATCH', body: data }),
  changeStatus: (id, data) => request(`/incidents/${id}/status`, { method: 'PATCH', body: data }),
  addUpdate: (id, message) => request(`/incidents/${id}/updates`, { method: 'POST', body: { message } }),
  deleteIncident: (id) => request(`/incidents/${id}`, { method: 'DELETE' }),

  stats: () => request('/stats'),
};
