import {
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnInit,
  Output,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  AuthManagementService,
  OAuthLinkPasswordForm,
  OAuthLoginService,
} from '@lotus/front-global/auth';
import { Reform } from '@lotus/front-global/minky/core';
import { BasicOverlayService } from '@lotus/front-global/prompt-overlays';
import {
  OAuthLoginResultDTO,
  UBSUsersErrorConsts,
} from '@ubs-platform/users-common';
import { firstValueFrom } from 'rxjs';

/** Shows a sign-in button for each configured provider and runs the OAuth flow. */
@Component({
  selector: 'lotus-web-oauth-login-buttons',
  templateUrl: './oauth-login-buttons.component.html',
  styleUrls: ['./oauth-login-buttons.component.scss'],
  standalone: false,
})
export class OAuthLoginButtonsComponent implements OnInit {
  /** Where the registration page should continue to after sign-up. */
  @Input() redirectTo = '/';
  @Input() rememberMe = true;
  @Output() loginSuccess = new EventEmitter<boolean>();

  /** Set when the backend has Google configured. */
  readonly googleClientId = signal<string | null>(null);
  private busy = false;

  private readonly destroyRef = inject(DestroyRef);
  private readonly oauth = inject(OAuthLoginService);
  private readonly authManager = inject(AuthManagementService);
  private readonly overlay = inject(BasicOverlayService);
  private readonly router = inject(Router);

  ngOnInit(): void {
    this.oauth
      .providers()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((providers) => {
        const google = providers.find((p) => p.name === 'google');
        this.googleClientId.set(google?.clientId || null);
      });
  }

  onCredential(provider: string, credential?: string): void {
    if (!credential || this.busy) {
      return;
    }
    this.busy = true;
    this.oauth.login(provider, credential).subscribe({
      next: (result) => {
        this.busy = false;
        this.handleResult(result);
      },
      error: (e) => {
        this.busy = false;
        this.showError(e);
      },
    });
  }

  private handleResult(result: OAuthLoginResultDTO): void {
    if (result.status === 'LOGGED_IN') {
      this.finishLogin(result.token!);
    } else if (result.status === 'REGISTER_REQUIRED') {
      this.router.navigate(['/login', 'oauth', result.sessionKey], {
        queryParams: {
          redirectTo: this.redirectTo,
          rememberMe: this.rememberMe,
        },
      });
    } else if (result.status === 'LINK_REQUIRED') {
      void this.askPasswordToLink(result);
    }
  }

  /** Re-opens the password dialog after a wrong password until it is cancelled. */
  private async askPasswordToLink(result: OAuthLoginResultDTO): Promise<void> {
    const reform = new Reform(OAuthLinkPasswordForm);
    for (;;) {
      const confirmed = await firstValueFrom(
        this.overlay.reformDialog(
          reform,
          'mona.oauth.link-title',
          undefined,
          undefined,
          'mona.oauth.link-desc'
        )
      );
      if (!confirmed) {
        return;
      }
      try {
        const linked = await firstValueFrom(
          this.oauth.linkWithPassword(
            result.sessionKey!,
            reform.value.password
          )
        );
        this.finishLogin(linked.token!);
        return;
      } catch (e: any) {
        this.showError(e);
        if (e?.error?.key !== UBSUsersErrorConsts.AUTHENTICATION_FAIL) {
          return;
        }
      }
    }
  }

  private finishLogin(token: string): void {
    this.authManager.loginWithToken(token, this.rememberMe).subscribe({
      next: () => {
        this.overlay.alert('mona.login-success', '', 'success');
        this.loginSuccess.emit(true);
      },
      error: (e) => this.showError(e),
    });
  }

  private showError(e: any): void {
    const key = e?.error?.key;
    this.overlay.alert(
      'mona.unable-to-login',
      key ? `users.errors.${key}` : 'mona.oauth.unknown-error',
      'error'
    );
  }
}
