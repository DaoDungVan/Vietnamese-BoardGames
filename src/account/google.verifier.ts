// Kiểm tra ở server rằng ID token đúng là do Google cấp cho ứng dụng này.
import { OAuth2Client } from 'google-auth-library';
import { isAvatarUrl } from '../shared/avatar';
import type { Account } from './account.store';

export interface GoogleVerifier {
  // null nếu token giả, hết hạn, hoặc cấp cho ứng dụng khác.
  verify(credential: string): Promise<Account | null>;
}

export const GOOGLE_VERIFIER = Symbol('GOOGLE_VERIFIER');

export class LibraryGoogleVerifier implements GoogleVerifier {
  private readonly client = new OAuth2Client();

  constructor(private readonly clientId: string) {}

  async verify(credential: string): Promise<Account | null> {
    if (!this.clientId) return null;
    try {
      const ticket = await this.client.verifyIdToken({
        idToken: credential,
        audience: this.clientId,
      });
      const payload = ticket.getPayload();
      if (!payload?.sub) return null;
      return {
        id: payload.sub,
        name: (payload.name ?? payload.given_name ?? '').trim() || 'Người chơi',
        picture: isAvatarUrl(payload.picture) ? payload.picture : undefined,
        // Email chưa xác minh thì không dùng để cấp quyền.
        email: payload.email_verified ? payload.email?.toLowerCase() : undefined,
      };
    } catch {
      return null;
    }
  }
}
