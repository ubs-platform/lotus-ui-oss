import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { OAuthLoginService } from '@lotus/front-global/auth';
import { BasicOverlayService } from '@lotus/front-global/prompt-overlays';
import { OAuthLinkDTO } from '@ubs-platform/users-common';
import { Observable } from 'rxjs';

const PROVIDER_LABELS: Record<string, string> = { google: 'Google' };

/** Lists the signed-in user's provider links and lets them add or remove one. */
@Component({
  selector: 'lotus-web-linked-accounts',
  templateUrl: './linked-accounts.component.html',
  styleUrls: ['./linked-accounts.component.scss'],
  standalone: false,
})
export class LinkedAccountsComponent implements OnInit {
  readonly links = signal<OAuthLinkDTO[] | null>(null);
  /** Set when the backend has Google configured. */
  readonly googleClientId = signal<string | null>(null);
  private busy = false;

  private readonly oauth = inject(OAuthLoginService);
  private readonly overlay = inject(BasicOverlayService);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    this.oauth
      .links()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (links) => this.links.set(links),
        error: (e) => {
          this.links.set([]);
          this.showError(e);
        },
      });

    this.oauth
      .providers()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((providers) => {
        const google = providers.find((p) => p.name === 'google');
        this.googleClientId.set(google?.clientId || null);
      });
  }

  providerLabel(provider: string): string {
    return PROVIDER_LABELS[provider] ?? provider;
  }

  unlink(link: OAuthLinkDTO): void {
    this.overlay
      .confirm('mona.oauth.unlink-confirm-title', 'mona.oauth.unlink-confirm')
      .subscribe((confirmed) => {
        if (confirmed) {
          this.run(
            this.oauth.removeLink(link.id),
            'mona.oauth.unlink-success'
          );
        }
      });
  }

  linkGoogle(credential: string): void {
    this.run(
      this.oauth.addLink('google', credential),
      'mona.oauth.link-success'
    );
  }

  private run(request: Observable<OAuthLinkDTO[]>, successText: string): void {
    if (this.busy) {
      return;
    }
    this.busy = true;
    request.subscribe({
      next: (links) => {
        this.busy = false;
        this.links.set(links);
        this.overlay.alert(successText, '', 'success');
      },
      error: (e) => {
        this.busy = false;
        this.showError(e);
      },
    });
  }

  private showError(e: { error?: { key?: string } }): void {
    const key = e?.error?.key;
    this.overlay.alert(
      'mona.oauth.linked-accounts',
      key ? `users.errors.${key}` : 'mona.oauth.unknown-error',
      'error'
    );
  }
}
