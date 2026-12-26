import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionService } from '@core/session/session.service';

/**
 * `/account/<state>` pages: load the session (also after a reload of that URL) and show the
 * page only when it matches the current status; otherwise go where the status belongs.
 */
export const accountStateGuard: CanActivateFn = async (route) => {
  const session = inject(SessionService);
  const router = inject(Router); // before any await: inject() needs the injection context
  const status = await session.load();
  if (status === route.data['state']) {
    return true;
  }
  return router.parseUrl(session.homeFor(route.queryParamMap.get('returnUrl')));
};
