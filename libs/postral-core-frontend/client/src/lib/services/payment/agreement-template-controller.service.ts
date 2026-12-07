import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  AgreementRenderRequestDTO,
  AgreementTemplateDTO,
  AgreementTemplateResolveDTO,
  AgreementTemplateSearchDTO,
  RenderedAgreementDTO,
} from '@tk-postral/payment-common';
import { SearchResult } from '@ubs-platform/crud-base-common';
import { Observable } from 'rxjs';

/** Satış öncesi yasal metin şablonları (Ön Bilgilendirme Formu, Mesafeli Satış Sözleşmesi vb.) */
@Injectable({
  providedIn: 'root',
})
export class AgreementTemplateControllerService {
  private readonly http = inject(HttpClient);
  readonly basePath = '/service/payment/api/agreement-template';

  search(query: AgreementTemplateSearchDTO = {}): Observable<SearchResult<AgreementTemplateDTO>> {
    return this.http.get<SearchResult<AgreementTemplateDTO>>(`${this.basePath}/_search`, {
      params: query as Record<string, string | number>,
    });
  }

  /** Satış bağlamına en uygun yayımlanmış şablonu döndürür (public). */
  resolve(context: AgreementTemplateResolveDTO): Observable<AgreementTemplateDTO> {
    return this.http.get<AgreementTemplateDTO>(`${this.basePath}/resolve`, {
      params: context as unknown as Record<string, string>,
    });
  }

  /**
   * Satışa uyan yayımlanmış metinleri alıcı/satıcı/ürün bilgileriyle doldurulmuş olarak
   * döndürür. Dönen `templateId` + `contentHash`, onay olarak `PaymentInitDTO.agreements`
   * içinde gönderilir.
   */
  render(request: AgreementRenderRequestDTO): Observable<RenderedAgreementDTO[]> {
    return this.http.post<RenderedAgreementDTO[]>(`${this.basePath}/render`, request);
  }

  getById(id: string): Observable<AgreementTemplateDTO> {
    return this.http.get<AgreementTemplateDTO>(`${this.basePath}/${encodeURIComponent(id)}`);
  }

  create(dto: AgreementTemplateDTO): Observable<AgreementTemplateDTO> {
    return this.http.post<AgreementTemplateDTO>(this.basePath, dto);
  }

  update(id: string, dto: AgreementTemplateDTO): Observable<AgreementTemplateDTO> {
    return this.http.put<AgreementTemplateDTO>(`${this.basePath}/${encodeURIComponent(id)}`, dto);
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.basePath}/${encodeURIComponent(id)}`);
  }

  publish(id: string): Observable<AgreementTemplateDTO> {
    return this.http.post<AgreementTemplateDTO>(`${this.basePath}/${encodeURIComponent(id)}/publish`, {});
  }

  archive(id: string): Observable<AgreementTemplateDTO> {
    return this.http.post<AgreementTemplateDTO>(`${this.basePath}/${encodeURIComponent(id)}/archive`, {});
  }

  copyToDraft(id: string): Observable<AgreementTemplateDTO> {
    return this.http.post<AgreementTemplateDTO>(`${this.basePath}/${encodeURIComponent(id)}/copy`, {});
  }
}
