import { minky, minkyRoot, RequiredValidator } from '@lotus/front-global/minky/core';

/**
 * Yasal metin şablonunun kapsam ve başlık alanları. İçerik (Markdown) ayrı bir
 * editörde düzenlenir ve kayıt sırasında bu alanlarla birleştirilir.
 */
@minkyRoot()
export class AgreementTemplateMetaForm {
  @minky({
    label: 'Anahtar',
    description: 'Metin türü. Ör. PRE_INFORMATION (Ön Bilgilendirme Formu), DISTANCE_SALES (Mesafeli Satış Sözleşmesi)',
    widthRatio: '50%',
    validators: [new RequiredValidator()],
  })
  key = '';

  @minky({
    label: 'Başlık',
    description: 'Alıcıya gösterilen başlık',
    widthRatio: '50%',
    validators: [new RequiredValidator()],
  })
  title = '';

  @minky({
    label: 'Dil',
    widthRatio: '25%',
    inputType: 'select',
    selectItems: () => [
      { text: 'Türkçe (tr-tr)', value: 'tr-tr' },
      { text: 'English (en-us)', value: 'en-us' },
    ],
  })
  locale = 'tr-tr';

  @minky({
    label: 'Ürün grubu',
    description: 'Boş bırakılırsa tüm ürün gruplarında geçerlidir. Ör. LOTUS_QB',
    widthRatio: '25%',
  })
  entityGroup = '';

  @minky({
    label: 'Ürün türü',
    description: 'Boş bırakılırsa gruptaki tüm ürünlerde geçerlidir. Ör. QUESTION_BOOK',
    widthRatio: '25%',
  })
  entityName = '';

  @minky({
    label: 'Satıcı hesabı ID',
    description: 'Yalnızca bu satıcının satışları için özel metin. Boş bırakılırsa tüm satıcılar.',
    widthRatio: '25%',
  })
  sellerAccountId = '';
}
