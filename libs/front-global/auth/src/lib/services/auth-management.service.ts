import { Injectable, OnInit } from '@angular/core';
import { UserAuth, UserAuthStatus, UserDTO } from '@ubs-platform/users-common';
import { environment } from '@lotus-web/environment';
import {
  map,
  Observable,
  catchError,
  throwError,
  ReplaySubject,
  switchMap,
  of,
} from 'rxjs';
import { TokenGetter, TOKEN_FIELD } from '../common/token-getter';
import { bearerTokenInterceptorGetReady } from '../interceptors/bearer-token-ready';
import { AuthService } from './auth.service';
import { Router } from '@angular/router';
import { onlineStatus } from '@lotus/front-global/mona-mobile-experience-ng';

@Injectable({
  providedIn: 'root',
})
export class AuthManagementService {
  readonly RESOURCE_URL = environment.authUrl;
  private readonly _user = new ReplaySubject<UserDTO | null | undefined>(
    1,
    Infinity
  );
  firstRun = false;
  constructor(
    private authService: AuthService,
    private tokenGetter: TokenGetter,
    private router: Router
  ) {}

  hasRole(...role: string[]) {
    if (!this._user) {
      return of(false);
    } else {
      return this.authService.hasRole(...role);
    }
  }

  hasLoggedUserNow() {
    return this._user.asObservable().pipe(map(user => !!user));
  }

  login(a: UserAuth, rememberMe = true) {
    return this.authService.authenticate(a).pipe(
      switchMap((b) => this.loginWithToken(b.token!, rememberMe))
    );
  }

  /** Completes a login whose token came from another flow, such as OAuth. */
  loginWithToken(token: string, rememberMe = true) {
    this.saveToken(token, rememberMe);
    return this.checkUser();
  }

  saveToken(token: string, rememberMe = true) {
    const storage = rememberMe ? localStorage : sessionStorage;
    const otherStorage = rememberMe ? sessionStorage : localStorage;
    storage.setItem(TOKEN_FIELD, token);
    otherStorage.removeItem(TOKEN_FIELD);
  }

  /**
   * Swaps in a token reissued by the backend (after other sessions were
   * revoked), keeping the storage the current token was saved in.
   */
  replaceToken(token: string) {
    this.saveToken(token, localStorage.getItem(TOKEN_FIELD) != null);
  }

  getToken() {
    return this.tokenGetter.getToken();
  }

  checkUser(): Observable<UserDTO | null> {
    let action = this.authService.findCurrentUser();
    if (!this.getToken()) {
      action = throwError(() => 'Token is not available');
    }
    return action.pipe(
      catchError((a) => {
        console.error(a);
        this._user.next(null);

        this.removeToken();
        return throwError(() => a);
      }),
      map((a) => {
        if (a.suspended) {
          sessionStorage.setItem('suspendReason', a.suspendReason ?? 'Unknown');
          this.router.navigate(['suspended'], {
            skipLocationChange: true,
            state: { suspendReason: a.suspendReason },
          });
          this.removeToken();
        } else {
          this._user.next(a);
        }
        //

        return a;
      })
    );
  }

  userChange() {
    this.initialize();
    return onlineStatus.pipe((a) => (a ? this._user.asObservable() : of(null)));
  }

  private initialize() {
    if (!this.firstRun) {
      this.checkUser().subscribe();
      this.firstRun = true;
    }
  }

  removeToken() {
    localStorage.removeItem(TOKEN_FIELD);
    sessionStorage.removeItem(TOKEN_FIELD);
  }

  logout() {
    return this.authService.logout().pipe(
      map(() => {
        // location.reload();
        this.removeToken();
        this._user.next(null);
        return true;
      })
    );
  }

  /** Signs out on every device, this one included. */
  logoutAllSessions() {
    return this.authService.logoutAll().pipe(
      map(() => {
        this.removeToken();
        this._user.next(null);
        return true;
      })
    );
  }
}
