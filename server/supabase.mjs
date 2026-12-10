export class CampusStoreError extends Error {
  constructor(message, status = 503) {
    super(message);
    this.status = status;
  }
}

export function createSupabaseRequest({ url, secretKey }) {
  const authHeaders = { apikey: secretKey };
  if (secretKey?.startsWith('eyJ')) authHeaders.Authorization = `Bearer ${secretKey}`;

  return async function request(resource, options = {}) {
    if (!url || !secretKey) {
      throw new CampusStoreError('SUPABASE_URL and SUPABASE_SECRET_KEY are required.');
    }
    let response;
    try {
      response = await fetch(new URL(`/rest/v1/${resource}`, url), {
        ...options,
        headers: { ...authHeaders, 'Content-Type': 'application/json', ...options.headers },
        redirect: 'error',
        signal: AbortSignal.timeout(4500),
      });
    } catch (error) {
      throw new CampusStoreError(`Supabase request failed (${error.name}).`);
    }
    if (!response.ok) {
      throw new CampusStoreError(`Supabase ${resource.split('?')[0]} returned HTTP ${response.status}.`);
    }
    return response;
  };
}
