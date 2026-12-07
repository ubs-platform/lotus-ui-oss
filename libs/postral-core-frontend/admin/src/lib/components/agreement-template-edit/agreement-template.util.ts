import {
  AGREEMENT_TEMPLATE_PLACEHOLDERS,
  AgreementTemplateDTO,
} from '@tk-postral/payment-common';
import { marked } from 'marked';

export const AGREEMENT_TEMPLATE_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  PUBLISHED: 'Yayında',
  ARCHIVED: 'Arşivlendi',
};

/** Şablonun hangi satışlara uygulandığını kısa metin olarak gösterir. */
export function describeAgreementTemplateScope(
  template: Pick<AgreementTemplateDTO, 'entityGroup' | 'entityName' | 'sellerAccountId'>,
): string {
  const parts = [
    template.entityGroup ? [template.entityGroup, template.entityName].filter(Boolean).join(' / ') : '',
    template.sellerAccountId ? `Satıcı: ${template.sellerAccountId}` : '',
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Tüm satışlar';
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Önizlemede yer tutucuları vurgular; tanımsız olanları ayrıca işaretler. */
export function renderAgreementTemplatePreview(content: string): string {
  const known = new Set(AGREEMENT_TEMPLATE_PLACEHOLDERS.map((p) => p.key));
  const highlighted = (content ?? '').replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) =>
    `<mark class="${known.has(key) ? 'placeholder' : 'placeholder unknown'}">${escapeHtml(key)}</mark>`,
  );
  return marked.parse(highlighted) as string;
}
