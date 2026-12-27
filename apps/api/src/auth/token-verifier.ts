import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';

const claimsSchema = z.object({
  sub: z.uuid(),
  iat: z.number(),
  email: z.string().default(''),
  user_metadata: z.object({ full_name: z.string().optional().catch(undefined) }).optional(),
});

export type Identity = { id: string; email: string; fullName: string | null; issuedAt: Date };

/**
 * Паролі перевіряє Supabase, а сервер перевіряє лише підписаний токен:
 * підпис, видавця, призначення і строк дії. Відкритий ключ для підпису
 * jose завантажує з Supabase і тримає в кеші.
 */
@Injectable()
export class TokenVerifier {
  private readonly issuer: string | undefined;
  private readonly keys: JWTVerifyGetKey | undefined;

  constructor(supabaseUrl: string | undefined, keys?: JWTVerifyGetKey) {
    if (!supabaseUrl) return;
    this.issuer = `${supabaseUrl}/auth/v1`;
    this.keys = keys ?? createRemoteJWKSet(new URL(`${this.issuer}/.well-known/jwks.json`));
  }

  async verify(token: string): Promise<Identity> {
    if (!this.keys || !this.issuer) {
      throw new ServiceUnavailableException('Вхід ще не налаштовано: на сервері немає SUPABASE_URL');
    }
    try {
      const { payload } = await jwtVerify(token, this.keys, {
        issuer: this.issuer,
        audience: 'authenticated',
        algorithms: ['ES256', 'RS256'],
        requiredClaims: ['exp', 'sub'],
      });
      const claims = claimsSchema.parse(payload);
      return { id: claims.sub, email: claims.email, fullName: claims.user_metadata?.full_name ?? null, issuedAt: new Date(claims.iat * 1000) };
    } catch (error) {
      if (error instanceof errors.JWKSTimeout) {
        throw new ServiceUnavailableException('Сервіс входу не відповідає, спробуйте ще раз');
      }
      throw new UnauthorizedException('Увійдіть, щоб продовжити');
    }
  }
}
