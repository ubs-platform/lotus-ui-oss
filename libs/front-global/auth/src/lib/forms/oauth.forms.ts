import { OAuthCompleteRegistrationDTO } from '@ubs-platform/users-common';
import {
  MaxLengthValidator,
  MinLength,
  MinLengthValidator,
  PasswordLowerLetter,
  PasswordNumbers,
  PasswordSpecialChars,
  PasswordUpperLetter,
  RegexValidator,
  RequiredValidator,
  Samety,
  minky,
  minkyRoot,
} from '@lotus/front-global/minky/core';

/**
 * Completes an OAuth sign-up. Mirrors `RegistrationForm` except for the
 * e-mail, which the provider supplies. The password is required so the account
 * survives losing the provider account.
 */
@minkyRoot()
export class OAuthRegistrationForm implements OAuthCompleteRegistrationDTO {
  @minky({
    validators: [new RequiredValidator()],
    widthRatio: '50%',
  })
  name!: string;

  @minky({
    validators: [new RequiredValidator()],
    widthRatio: '50%',
  })
  surname!: string;

  @minky({
    validators: [
      new RequiredValidator(),
      new RegexValidator(/^[a-zA-Z][a-zA-Z0-9._]*$/, 'username-regex'),
      new MaxLengthValidator(15),
      new MinLengthValidator(2),
    ],
  })
  username!: string;

  @minky({
    inputType: 'password',
    validators: [
      new RequiredValidator(),
      new PasswordLowerLetter(),
      new PasswordUpperLetter(),
      new PasswordSpecialChars(),
      new PasswordNumbers(),
      new MinLength(8),
    ],
    widthRatio: '50%',
  })
  password!: string;

  @minky({
    inputType: 'password',
    relatedWithPath: 'password',
    validators: [new RequiredValidator(), new Samety()],
    widthRatio: '50%',
  })
  passwordRepeat!: string;

  @minky({
    hide: true,
  })
  localeCode = '';
}

/** Confirms ownership of an existing account before linking a provider. */
@minkyRoot()
export class OAuthLinkPasswordForm {
  @minky({
    inputType: 'password',
    label: 'mona.password',
    validators: [new RequiredValidator()],
  })
  password!: string;
}
