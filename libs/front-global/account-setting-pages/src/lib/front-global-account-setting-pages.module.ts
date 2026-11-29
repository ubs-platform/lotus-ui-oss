import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Route } from '@angular/router';
import { frontGlobalAccountSettingPagesRoutes } from './lib.routes';
import { MainViewComponent } from './components/main-view/main-view.component';
import { AccountInformationComponent } from './components/account-information/account-information.component';
import { FrontGlobalSidebarModule } from '@lotus/front-global/sidebar';
import { FrontGlobalMessageModule } from '@lotus/front-global/message';
import { MinkyReformNgxPrimeModule } from '@lotus/front-global/minky/reform-ngx-prime';
import { FrontGlobalButtonModule } from '@lotus/front-global/button';
import { ProfilePhotoComponent } from './components/profile-photo/profile-photo.component';
import { FrontGlobalImagesModule } from '@lotus/front-global/images';
import { SecuritySettingsComponent } from './components/security-settings/security-settings.component';
import { EmailChangeStepOneComponent } from './components/security-settings/email-change-step-one/email-change-step-one.component';
import { EmailChangeStepTwoComponent } from './components/security-settings/email-change-step-two/email-change-step-two.component';
import {
  CircularTimerComponent,
  FrontGlobalCircularTimerModule,
} from '@lotus/front-global/circular-timer';
import { ChangePasswordComponent } from './components/security-settings/change-password/change-password.component';
import { LinkedAccountsComponent } from './components/security-settings/linked-accounts/linked-accounts.component';
import { PredefinedDataManager } from '@lotus/front-global/predefined-data';
import { UbsTranslatorNgxModule } from '@lotus/extra/ubs-translator-ngx';
import { GoogleSignInButtonComponent } from '@lotus/front-global/auth-login-views';
@NgModule({
  imports: [
    CommonModule,
    RouterModule.forChild(frontGlobalAccountSettingPagesRoutes),
    RouterModule,
    FrontGlobalSidebarModule,
    FrontGlobalMessageModule,
    MinkyReformNgxPrimeModule,
    FrontGlobalButtonModule,
    FrontGlobalImagesModule,
    FrontGlobalCircularTimerModule,
    UbsTranslatorNgxModule,
    GoogleSignInButtonComponent,
  ],
  declarations: [
    MainViewComponent,
    AccountInformationComponent,
    ProfilePhotoComponent,
    SecuritySettingsComponent,
    EmailChangeStepOneComponent,
    EmailChangeStepTwoComponent,
    ChangePasswordComponent,
    LinkedAccountsComponent,
  ],
  exports: [
    MainViewComponent,
    AccountInformationComponent,
    ChangePasswordComponent,
  ],
  providers: [PredefinedDataManager],
})
export class FrontGlobalAccountSettingPagesModule {}
