import { createHash, createHmac, randomBytes } from 'node:crypto';

const hashToken = token => createHash('sha256').update(token).digest('hex');

export function createCampusSessions(request, secretKey) {
  function clientHash(ip) {
    return createHmac('sha256', secretKey || '').update(ip).digest('hex');
  }

  return {
    async start(kind, accountId, previousToken, expiresAt) {
      const token = randomBytes(32).toString('hex');
      await request('rpc/replace_campus_session', {
        method: 'POST',
        body: JSON.stringify({
          previous_token_hash: previousToken ? hashToken(previousToken) : null,
          next_token_hash: hashToken(token),
          session_kind: kind,
          session_account: accountId,
          session_expires_at: expiresAt,
        }),
      });
      return token;
    },
    async get(kind, token) {
      if (!token) return null;
      const now = encodeURIComponent(new Date().toISOString());
      const response = await request(`campus_sessions?kind=eq.${kind}&token_hash=eq.${hashToken(token)}&expires_at=gt.${now}&select=account_id,expires_at`);
      const [session] = await response.json();
      return session ?? null;
    },
    async revoke(kind, token) {
      if (!token) return;
      await request(`campus_sessions?kind=eq.${kind}&token_hash=eq.${hashToken(token)}`, { method: 'DELETE' });
    },
    async syncPresence(token, scope, pose, multiplayer) {
      const rpc = multiplayer ? 'sync_campus_multiplayer' : 'sync_campus_presence';
      const response = await request(`rpc/${rpc}`, {
        method: 'POST',
        body: JSON.stringify({ session_token_hash: hashToken(token), requested_scope: scope, next_pose: pose }),
      });
      return response.json();
    },
    async sendChat(token, scope, id, text) {
      const response = await request('rpc/send_campus_message', {
        method: 'POST',
        body: JSON.stringify({ session_token_hash: hashToken(token), requested_scope: scope, message_id: id, message_text: text }),
      });
      return response.json();
    },
    async claimAdminAttempt(ip) {
      const response = await request('rpc/claim_campus_admin_attempt', {
        method: 'POST',
        body: JSON.stringify({ request_client_hash: clientHash(ip) }),
      });
      return response.json();
    },
    async clearAdminAttempts(ip) {
      await request(`campus_admin_login_attempts?client_hash=eq.${clientHash(ip)}`, { method: 'DELETE' });
    },
  };
}
