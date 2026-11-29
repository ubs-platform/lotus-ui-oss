import { Route } from '@angular/router';
import { LoginPageComponent } from './login-page/login-page.component';
import { OAuthRegistrationPageComponent } from './oauth-registration-page/oauth-registration-page.component';

export const frontGlobalLoginPagesRoutes: Route[] = [
  { path: '', component: LoginPageComponent },
  { path: 'oauth/:key', component: OAuthRegistrationPageComponent },
];
