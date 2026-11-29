import { Component } from '@angular/core';
import { Reform } from '@lotus/front-global/minky/core';
import { PasswordChangeForm } from '../../../forms/password-change.form';
import { AuthManagementService, UserService } from '@lotus/front-global/auth';
import { BasicOverlayService } from '@lotus/front-global/prompt-overlays';

@Component({
  selector: 'lotus-web-change-password',
  templateUrl: './change-password.component.html',
  styleUrls: ['./change-password.component.scss'],
  standalone: false,
})
export class ChangePasswordComponent {
  reform!: Reform<PasswordChangeForm>;

  constructor(
    private authManagement: AuthManagementService,
    private userService: UserService,
    private basicOverlay: BasicOverlayService
  ) {
    this.initReform();
  }

  private initReform() {
    const initial: PasswordChangeForm = {
      newPassword: '',
      newPasswordRepeat: '',
      currentPassword: '',
      logoutOtherSessions: true,
    };
    this.reform = new Reform(PasswordChangeForm, initial);
  }

  sendRequest() {
    if (this.reform.allValidationErrors().length) {
      this.basicOverlay.alert(
        'Devam edilemiyor',
        'Lütfen gerekli alanları doldurunuz.',
        'error'
      );
    } else if (
      this.reform.value.newPassword != this.reform.value.newPasswordRepeat
    ) {
      this.basicOverlay.alert(
        'Devam edilemiyor',
        'Lütfen yeni parolalarınızın eşitliğinden emin olun.',
        'error'
      );
    } else {
      this.userService.changePassword(this.reform.value).subscribe(
        (a) => {
          if (a?.token) {
            this.authManagement.replaceToken(a.token);
          }
          this.initReform();
          this.basicOverlay.alert(
            'Parolanız başarıyla değiştirildi',
            '',
            'success'
          );
        },
        (e) => {
          this.basicOverlay.alert('Devam edilemiyor', e.error.message, 'error');
        }
      );
    }
  }
}
