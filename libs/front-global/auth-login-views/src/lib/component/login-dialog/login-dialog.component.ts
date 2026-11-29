import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { UserAuth } from '@ubs-platform/users-common';
import { AuthManagementService } from '@lotus/front-global/auth';
import { BasicOverlayService } from '@lotus/front-global/prompt-overlays';
import {
  minky,
  minkyRoot,
  Reform,
  RequiredValidator,
} from '@lotus/front-global/minky/core';
import {
  LoadingIndicationService,
  LoadingIndicatorState,
} from '@lotus/front-global/user-service-wraps';
import { Observable } from 'rxjs';

@minkyRoot({
  fallbackConstruction: () => new LoginObject(),
})
class LoginObject implements UserAuth {
  @minky({
    validators: [new RequiredValidator()],
    label: 'mona.username',
  })
  login!: string;
  @minky({
    validators: [new RequiredValidator()],
    inputType: 'password',
    label: 'mona.password',
  })
  password!: string;

  @minky({
    validators: [],
    inputType: 'checkbox',
    label: 'mona.remember-me',
    defaultValueConstructor: () => true,
  })
  check?: boolean;
}

@Component({
  selector: 'lotus-web-login-dialog',
  templateUrl: './login-dialog.component.html',
  styleUrls: ['./login-dialog.component.scss'],
  standalone: false,
})
export class LoginDialogComponent implements OnInit {
  reform: Reform<LoginObject>;
  @Output() loginSuccess = new EventEmitter<boolean>();
  /** Where an OAuth sign-up continues after the registration page. */
  @Input() redirectTo = '/';
  loading: Observable<LoadingIndicatorState>;
  constructor(
    private authManager: AuthManagementService,
    private basicOverlay: BasicOverlayService,
    private loadingIndicationService: LoadingIndicationService
  ) {
    this.reform = new Reform(LoginObject);
    // this.loading = of({
    //   show: true,
    //   group: '',
    //   progressValue: 0,
    // });
    this.loading = loadingIndicationService.getObservable();
  }

  ngOnInit(): void {}

  get rememberMe(): boolean {
    return this.reform.value.check === true;
  }

  submit() {
    if (this.reform?.allValidationErrors().length) {
      this.basicOverlay.alert(
        'mona.unable-to-login',
        'mona.required-fields',
        'error'
      );
      // this.messageService.add({
      //   severity: 'error',
      //   summary: 'Giriş yapılamıyor',
      //   detail: 'Lütfen gerekli alanları doldurun',
      // });
      this.reform.revealAllErrors();
    } else {
      const { login, password, check } = this.reform.value;
      this.authManager.login({ login, password }, check === true).subscribe({
        next: (u) => {
          this.basicOverlay.alert('mona.login-success', '', 'success');
          this.loginSuccess.emit(true);
        },
        error: (e) => {
          this.basicOverlay.alert(
            'mona.unable-to-login',
            `users.errors.${e.error.key}`,
            'error'
          );
        },
      });
    }
  }
}
