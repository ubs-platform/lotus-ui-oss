import {
  Component,
  DestroyRef,
  OnInit,
  WritableSignal,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import {
  AuthManagementService,
  OAuthLoginService,
  OAuthRegistrationForm,
} from '@lotus/front-global/auth';
import { Reform } from '@lotus/front-global/minky/core';
import { BasicOverlayService } from '@lotus/front-global/prompt-overlays';
import { combineLatest, switchMap } from 'rxjs';

type PageState = 'loading' | 'form' | 'expired' | 'done';

const TERMS_URL = '/assets/texts/terms-of-usage/tr-tr.html';
const PRIVACY_URL = '/assets/texts/privacy/tr-tr.html';

/** Completes an OAuth sign-up: the provider verified the e-mail, so only account details remain. */
@Component({
  selector: 'lotus-web-oauth-registration-page',
  templateUrl: './oauth-registration-page.component.html',
  styleUrls: ['./oauth-registration-page.component.scss'],
  standalone: false,
})
export class OAuthRegistrationPageComponent implements OnInit {
  readonly state = signal<PageState>('loading');
  readonly email = signal('');
  readonly saving = signal(false);
  readonly termsAccepted = signal(false);
  readonly privacyAccepted = signal(false);
  reform?: Reform<OAuthRegistrationForm>;

  private sessionKey = '';
  private redirectTo = '/';
  private rememberMe = true;

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly oauth = inject(OAuthLoginService);
  private readonly authManager = inject(AuthManagementService);
  private readonly overlay = inject(BasicOverlayService);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.route.queryParamMap])
      .pipe(
        switchMap(([params, query]) => {
          this.sessionKey = params.get('key') ?? '';
          this.redirectTo = safeRedirect(query.get('redirectTo'));
          this.rememberMe = query.get('rememberMe') !== 'false';
          this.state.set('loading');
          return this.oauth.session(this.sessionKey);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (session) => {
          if (session.status !== 'REGISTER_REQUIRED' || !session.prefill) {
            this.state.set('expired');
            return;
          }
          this.email.set(session.prefill.email);
          this.reform = new Reform(OAuthRegistrationForm, {
            name: session.prefill.name ?? '',
            surname: session.prefill.surname ?? '',
            username: session.prefill.usernameSuggestion ?? '',
          } as OAuthRegistrationForm);
          this.state.set('form');
        },
        error: () => this.state.set('expired'),
      });
  }

  /** Unchecking is immediate; checking requires accepting the text in a modal, as in normal registration. */
  toggleTerms(): void {
    this.toggleConsent(this.termsAccepted, TERMS_URL);
  }

  togglePrivacy(): void {
    this.toggleConsent(this.privacyAccepted, PRIVACY_URL);
  }

  continue(): void {
    this.router.navigateByUrl(this.redirectTo);
  }

  submit(): void {
    const reform = this.reform;
    if (!reform || this.saving()) {
      return;
    }
    if (!this.termsAccepted() || !this.privacyAccepted()) {
      this.overlay.alert(
        'mona.oauth.register-failed',
        'mona.oauth.consent-required',
        'error'
      );
      return;
    }
    const value = reform.value;
    if (value.password !== value.passwordRepeat) {
      reform.revealAllErrors();
      this.overlay.alert(
        'mona.oauth.register-failed',
        'mona.oauth.password-mismatch',
        'error'
      );
      return;
    }
    if (reform.allValidationErrors().length) {
      reform.revealAllErrors();
      this.overlay.alert(
        'mona.oauth.register-failed',
        'mona.required-fields',
        'error'
      );
      return;
    }

    this.saving.set(true);
    this.oauth
      .register(this.sessionKey, {
        username: value.username,
        password: value.password,
        name: value.name,
        surname: value.surname,
        localeCode: value.localeCode,
      })
      .pipe(
        switchMap((result) =>
          this.authManager.loginWithToken(result.token!, this.rememberMe)
        )
      )
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.state.set('done');
        },
        error: (e) => {
          this.saving.set(false);
          const key = e?.error?.key;
          if (key === 'notfound-oauth-session') {
            this.state.set('expired');
          }
          this.overlay.alert(
            'mona.oauth.register-failed',
            key ? `users.errors.${key}` : 'mona.oauth.unknown-error',
            'error'
          );
        },
      });
  }

  private toggleConsent(
    accepted: WritableSignal<boolean>,
    htmlContentUrl: string
  ): void {
    if (accepted()) {
      accepted.set(false);
      return;
    }
    this.overlay
      .showInstantModal({
        htmlContentUrl,
        yesButtonText: 'mona.oauth.accept',
        noButtonText: 'mona.oauth.cancel',
      })
      .onClose()
      .subscribe((ok) => {
        if (ok) {
          accepted.set(true);
        }
      });
  }
}

/** Only allow in-app paths so the query parameter cannot redirect off-site. */
function safeRedirect(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//')
    ? value
    : '/';
}
