import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AuthManagementService } from '@lotus/front-global/auth';
import { BasicOverlayService } from '@lotus/front-global/prompt-overlays';

@Component({
  selector: 'lotus-web-security-settings',
  templateUrl: './security-settings.component.html',
  styleUrls: ['./security-settings.component.scss'],
  standalone: false,
})
export class SecuritySettingsComponent {
  constructor(
    private authManagement: AuthManagementService,
    private basicOverlay: BasicOverlayService,
    private router: Router
  ) {}

  logoutAllSessions() {
    this.basicOverlay
      .confirm('mona.sessions.logout-all', 'mona.sessions.logout-all-confirm')
      .subscribe((approved) => {
        if (!approved) {
          return;
        }
        this.authManagement.logoutAllSessions().subscribe({
          next: () => {
            this.basicOverlay.alert(
              'mona.sessions.logout-all-success',
              '',
              'success'
            );
            this.router.navigateByUrl('/');
          },
          error: (e) =>
            this.basicOverlay.alert(
              'mona.sessions.logout-all',
              e?.error?.message ?? '',
              'error'
            ),
        });
      });
  }
}
