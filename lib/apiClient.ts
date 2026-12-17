const COLD_START_STATUSES = new Set([502, 503, 504]);
const RETRY_DELAYS_MS = [2000, 4000, 6000, 8000];

function buildHeaders(hasJsonBody = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (hasJsonBody) {
    headers["Content-Type"] = "application/json";
  }
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retries idempotent GET requests when the Hobby-tier backend is waking up
 * (network error or 502/503/504 gateway timeout).
 */
async function fetchGetWithRetry(url: string): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      const response = await fetch(url, { headers: buildHeaders() });
      if (!COLD_START_STATUSES.has(response.status) || attempt === RETRY_DELAYS_MS.length) {
        return response;
      }
    } catch (err) {
      lastError = err;
      if (attempt === RETRY_DELAYS_MS.length) {
        throw err;
      }
    }
    await sleep(RETRY_DELAYS_MS[attempt]);
  }
  throw lastError;
}

export const apiClient = {
  async get(url: string) {
    return fetchGetWithRetry(url);
  },

  async post(url: string, payload: unknown) {
    return fetch(url, {
      method: "POST",
      headers: buildHeaders(true),
      body: JSON.stringify(payload),
    });
  },

  async put(url: string, payload?: unknown) {
    return fetch(url, {
      method: "PUT",
      headers: buildHeaders(Boolean(payload)),
      body: payload ? JSON.stringify(payload) : undefined,
    });
  },

  async delete(url: string) {
    return fetch(url, {
      method: "DELETE",
      headers: buildHeaders(),
    });
  },
};
