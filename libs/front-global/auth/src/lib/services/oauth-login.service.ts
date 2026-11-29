import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@lotus-web/environment';
import {
  OAuthCompleteRegistrationDTO,
  OAuthLinkDTO,
  OAuthLoginResultDTO,
  OAuthProviderInfoDTO,
} from '@ubs-platform/users-common';
import { catchError, Observable, of, shareReplay } from 'rxjs';

/** Client for `users-mona-mr` external sign-in (`/api/users/auth/oauth`). */
@Injectable({
  providedIn: 'root',
})
export class OAuthLoginService {
  readonly RESOURCE_URL = `${environment.authUrl}auth/oauth`;
  private providers$?: Observable<OAuthProviderInfoDTO[]>;
  private readonly http = inject(HttpClient);

  /** Configured providers; an unreachable backend shows no provider buttons. */
  providers(): Observable<OAuthProviderInfoDTO[]> {
    this.providers$ ??= this.http
      .get<OAuthProviderInfoDTO[]>(`${this.RESOURCE_URL}/providers`)
      .pipe(
        catchError(() => of([])),
        shareReplay(1)
      );
    return this.providers$;
  }

  login(provider: string, credential: string): Observable<OAuthLoginResultDTO> {
    return this.http.post<OAuthLoginResultDTO>(
      `${this.RESOURCE_URL}/login/${encodeURIComponent(provider)}`,
      { credential }
    );
  }

  session(key: string): Observable<OAuthLoginResultDTO> {
    return this.http.get<OAuthLoginResultDTO>(
      `${this.RESOURCE_URL}/session/${encodeURIComponent(key)}`
    );
  }

  register(
    key: string,
    dto: OAuthCompleteRegistrationDTO
  ): Observable<OAuthLoginResultDTO> {
    return this.http.post<OAuthLoginResultDTO>(
      `${this.RESOURCE_URL}/session/${encodeURIComponent(key)}/register`,
      dto
    );
  }

  linkWithPassword(
    key: string,
    password: string
  ): Observable<OAuthLoginResultDTO> {
    return this.http.post<OAuthLoginResultDTO>(
      `${this.RESOURCE_URL}/session/${encodeURIComponent(key)}/link`,
      { password }
    );
  }

  links(): Observable<OAuthLinkDTO[]> {
    return this.http.get<OAuthLinkDTO[]>(`${this.RESOURCE_URL}/links`);
  }

  addLink(provider: string, credential: string): Observable<OAuthLinkDTO[]> {
    return this.http.post<OAuthLinkDTO[]>(
      `${this.RESOURCE_URL}/links/${encodeURIComponent(provider)}`,
      { credential }
    );
  }

  removeLink(id: string): Observable<OAuthLinkDTO[]> {
    return this.http.delete<OAuthLinkDTO[]>(
      `${this.RESOURCE_URL}/links/${encodeURIComponent(id)}`
    );
  }
}
