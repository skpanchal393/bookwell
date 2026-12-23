import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { Role } from './models';

/** Route data: { roles: Role[] }. Signed-out users go to login and come back afterwards. */
export const roleGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = auth.user();
  if (!user) return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  const roles = (route.data['roles'] as Role[] | undefined) ?? [];
  return roles.length === 0 || roles.includes(user.role) ? true : router.createUrlTree([auth.homeFor(user.role)]);
};
