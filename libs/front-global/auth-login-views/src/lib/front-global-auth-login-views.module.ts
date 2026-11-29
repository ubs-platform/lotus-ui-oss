import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LoginDialogComponent } from './component/login-dialog/login-dialog.component';
import { MinkyReformNgxPrimeModule } from '@lotus/front-global/minky/reform-ngx-prime';
import { FrontGlobalButtonModule } from '@lotus/front-global/button';
import { UbsTranslatorNgxModule } from '@lotus/extra/ubs-translator-ngx';
import { RouterModule } from '@angular/router';
import { OAuthLoginButtonsComponent } from './oauth/oauth-login-buttons.component';
import { GoogleSignInButtonComponent } from './oauth/google-sign-in-button.component';

@NgModule({
  imports: [
    CommonModule,
    MinkyReformNgxPrimeModule,
    FrontGlobalButtonModule,
    UbsTranslatorNgxModule,
    RouterModule,
    GoogleSignInButtonComponent,
  ],
  declarations: [LoginDialogComponent, OAuthLoginButtonsComponent],
  exports: [
    LoginDialogComponent,
    OAuthLoginButtonsComponent,
    GoogleSignInButtonComponent,
  ],
  providers: [],
})
export class FrontGlobalAuthLoginViewsModule {}
