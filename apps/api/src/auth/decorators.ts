import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Profile, Role } from '@alterwear/shared';
import type { Request } from 'express';

export type AuthenticatedRequest = Request & { user?: Profile };

export const IS_PUBLIC = 'isPublic';
export const REQUIRED_ROLE = 'requiredRole';

/** Маршрут доступний без входу. Усі інші закриті за замовчуванням. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
export const RequireRole = (role: Role) => SetMetadata(REQUIRED_ROLE, role);

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
