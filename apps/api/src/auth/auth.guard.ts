import { ForbiddenException, Inject, Injectable, UnauthorizedException, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { hasRole, type Role } from '@alterwear/shared';
import { CustomersService } from '../modules/customers/customers.service.js';
import { IS_PUBLIC, REQUIRED_ROLE, type AuthenticatedRequest } from './decorators.js';
import { TokenVerifier } from './token-verifier.js';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(TokenVerifier) private readonly tokens: TokenVerifier,
    @Inject(CustomersService) private readonly customers: CustomersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException('Увійдіть, щоб продовжити');

    // Роль береться з бази, а не з токена: зміна прав діє одразу.
    const profile = await this.customers.findOrCreate(await this.tokens.verify(token));
    const role = this.reflector.getAllAndOverride<Role>(REQUIRED_ROLE, targets);
    if (role && !hasRole(profile.role, role)) throw new ForbiddenException('Недостатньо прав');

    request.user = profile;
    return true;
  }
}
