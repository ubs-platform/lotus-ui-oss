import { describeAgreementTemplateScope, renderAgreementTemplatePreview } from './agreement-template.util';

describe('agreement template admin helpers', () => {
  it('highlights known placeholders and flags unknown ones in the preview', () => {
    const html = renderAgreementTemplatePreview('Satıcı: {{saticiUnvan}}, kitap: {{ kitapAdi }}');
    expect(html).toContain('<mark class="placeholder">saticiUnvan</mark>');
    expect(html).toContain('<mark class="placeholder unknown">kitapAdi</mark>');
  });

  it('describes template scope', () => {
    expect(describeAgreementTemplateScope({})).toBe('Tüm satışlar');
    expect(describeAgreementTemplateScope({ entityGroup: 'LOTUS_QB', entityName: 'QUESTION_BOOK', sellerAccountId: 's1' }))
      .toBe('LOTUS_QB / QUESTION_BOOK · Satıcı: s1');
  });
});
