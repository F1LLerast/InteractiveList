import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { AuthService } from './services/auth';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(
      withInterceptors([
        (req, next) => {
          const router = inject(Router);
          const auth = inject(AuthService);
          return next(req).pipe(
            tap({
              error: (err) => {
                if (
                  err.status === 401 &&
                  req.url.startsWith('/api/') &&
                  !req.url.startsWith('/api/users/')
                ) {
                  auth.logout();
                  router.navigate(['/login']);
                }
              },
            }),
          );
        },
      ]),
    ),
  ],
};
