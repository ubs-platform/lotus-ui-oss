import {
  Component,
  ElementRef,
  NgZone,
  OnInit,
  ViewChild,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  isGoogleIdentityLoaded,
  renderGoogleButton,
} from '@lotus/front-global/auth';
import { FrontGlobalButtonModule } from '@lotus/front-global/button';
import { ThemeManager } from '@lotus/front-global/theme-management';
import { UbsTranslatorNgxModule } from '@lotus/extra/ubs-translator-ngx';

type ButtonState = 'consent' | 'loading' | 'ready' | 'failed';

/**
 * Google sign-in that contacts Google only after the user asks for it: our own
 * button and a privacy notice come first, and clicking it loads Google's
 * script and renders Google's branded button, which needs one more click.
 */
@Component({
  selector: 'lotus-web-google-sign-in-button',
  templateUrl: './google-sign-in-button.component.html',
  styleUrls: ['./google-sign-in-button.component.scss'],
  imports: [FrontGlobalButtonModule, UbsTranslatorNgxModule],
})
export class GoogleSignInButtonComponent implements OnInit {
  readonly clientId = input.required<string>();
  readonly credential = output<string>();

  @ViewChild('googleButton', { static: true })
  googleButton!: ElementRef<HTMLElement>;

  readonly state = signal<ButtonState>('consent');

  private readonly zone = inject(NgZone);
  private readonly themeManager = inject(ThemeManager);

  ngOnInit(): void {
    // The user already chose to contact Google on this page.
    if (isGoogleIdentityLoaded()) {
      void this.load();
    }
  }

  async load(): Promise<void> {
    if (this.state() === 'loading' || this.state() === 'ready') {
      return;
    }
    this.state.set('loading');
    try {
      await renderGoogleButton({
        clientId: this.clientId(),
        host: this.googleButton.nativeElement,
        theme: this.themeManager.theme,
        onCredential: (credential) =>
          this.zone.run(() => this.credential.emit(credential)),
      });
      this.state.set('ready');
    } catch (error) {
      // Blocked by the browser or an extension; other sign-in methods still work.
      console.warn(error);
      this.state.set('failed');
    }
  }
}
