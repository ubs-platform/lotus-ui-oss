import { DatePipe } from '@angular/common';
import {
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { FrontGlobalButtonModule } from '@lotus/front-global/button';
import { Reform } from '@lotus/front-global/minky/core';
import { BasicOverlayService } from '@lotus/front-global/prompt-overlays';
import {
  FormEditInstruction,
  ReformDataEditComponent,
} from '@lotus/front-global/reform-data-edit';
import { AgreementTemplateControllerService } from '@lotus/postral-core-frontend/client';
import { AgreementTemplateMetaForm } from '@lotus/postral-core-frontend/forms';
import {
  AGREEMENT_TEMPLATE_PLACEHOLDERS,
  AgreementTemplateDTO,
  findUnknownAgreementTemplatePlaceholders,
} from '@tk-postral/payment-common';
import { Observable } from 'rxjs';
import {
  AGREEMENT_TEMPLATE_STATUS_LABELS,
  describeAgreementTemplateScope,
  renderAgreementTemplatePreview,
} from './agreement-template.util';

function describeError(err: unknown): string {
  const body = (err as { error?: unknown })?.error;
  const message = (body as { message?: unknown } | null)?.message ?? (err as { message?: unknown })?.message;
  if (Array.isArray(message)) return message.join('\n');
  return typeof message === 'string' && message ? message : 'Beklenmeyen bir hata oluştu';
}

const META_FIELDS = ['key', 'title', 'locale', 'entityGroup', 'entityName', 'sellerAccountId'] as const;

@Component({
  selector: 'lib-agreement-template-edit',
  standalone: true,
  imports: [DatePipe, FormsModule, FrontGlobalButtonModule, ReformDataEditComponent],
  templateUrl: './agreement-template-edit.component.html',
  styleUrls: ['./agreement-template-edit.component.scss'],
})
export class AgreementTemplateEditComponent implements OnInit {
  private readonly service = inject(AgreementTemplateControllerService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly overlay = inject(BasicOverlayService);
  private readonly editor = viewChild<ElementRef<HTMLTextAreaElement>>('editor');
  private readonly reformEdit = viewChild(ReformDataEditComponent);

  readonly placeholders = AGREEMENT_TEMPLATE_PLACEHOLDERS;
  readonly statusLabels = AGREEMENT_TEMPLATE_STATUS_LABELS;
  readonly describeScope = describeAgreementTemplateScope;
  readonly editorHint = '# MESAFELİ SATIŞ SÖZLEŞMESİ\n\nSatıcı: {{saticiUnvan}}';

  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly template = signal<AgreementTemplateDTO | undefined>(undefined);
  readonly content = signal('');
  readonly formEdit = signal<FormEditInstruction<AgreementTemplateMetaForm> | null>(null);

  readonly isDraft = computed(() => (this.template()?.status ?? 'DRAFT') === 'DRAFT');
  readonly unknownPlaceholders = computed(() => findUnknownAgreementTemplatePlaceholders(this.content()));
  readonly previewHtml = computed(() => renderAgreementTemplatePreview(this.content()));

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      this.loading.set(true);
      if (id && id !== 'create') {
        this.service.getById(id).subscribe({
          next: (template) => this.load(template),
          error: (err) => {
            this.loading.set(false);
            this.overlay.alert('Şablon yüklenemedi', describeError(err), 'error');
          },
        });
      } else {
        this.load(undefined);
      }
    });
  }

  private load(template?: AgreementTemplateDTO): void {
    this.template.set(template);
    this.content.set(template?.content ?? '');
    const form = new Reform<AgreementTemplateMetaForm>(AgreementTemplateMetaForm, {
      key: template?.key ?? '',
      title: template?.title ?? '',
      locale: template?.locale ?? 'tr-tr',
      entityGroup: template?.entityGroup ?? '',
      entityName: template?.entityName ?? '',
      sellerAccountId: template?.sellerAccountId ?? '',
    });
    this.formEdit.set({
      form,
      onValidationError: () => {
        this.overlay.alert('Doğrulama hatası', 'Lütfen formdaki hataları düzeltiniz.', 'error');
      },
      saveMethod: (data: AgreementTemplateMetaForm) => {
        const payload = { ...data, content: this.content() } as AgreementTemplateDTO;
        const id = this.template()?.id;
        return id ? this.service.update(id, payload) : this.service.create(payload);
      },
      afterSaveSuccess: (out: AgreementTemplateDTO) => {
        this.overlay.alert('Kaydedildi', 'Taslak kaydedildi.', 'success');
        if (!this.template()?.id) {
          this.router.navigate(['..', out.id], { relativeTo: this.route });
        } else {
          this.load(out);
        }
      },
      afterSaveError: (err: unknown) => {
        this.overlay.alert('Kaydedilemedi', describeError(err), 'error');
      },
    });
    this.loading.set(false);
  }

  /** Kaydedilmemiş içerik veya kapsam değişikliği var mı? */
  hasUnsavedChanges(): boolean {
    const template = this.template();
    if (!template) {
      return true;
    }
    if (this.content() !== template.content) {
      return true;
    }
    const value = this.formEdit()?.form.value as AgreementTemplateMetaForm | undefined;
    return META_FIELDS.some((field) => (value?.[field] || '') !== (template[field] || ''));
  }

  save(): void {
    if (this.isDraft()) {
      this.reformEdit()?.saveForm();
    }
  }

  publish(): void {
    const id = this.template()?.id;
    if (!id || this.busy()) {
      return;
    }
    if (this.hasUnsavedChanges()) {
      this.overlay.alert('Kaydedilmemiş değişiklikler', 'Yayımlamadan önce taslağı kaydediniz.', 'warn');
      return;
    }
    if (this.unknownPlaceholders().length) {
      this.overlay.alert(
        'Tanımsız yer tutucular',
        `Şu yer tutucular tanımlı değil: ${this.unknownPlaceholders().join(', ')}`,
        'error',
      );
      return;
    }
    this.confirmAndRun(
      'Şablon yayımlansın mı?',
      'Yayımlanan sürüm değiştirilemez ve aynı kapsamda yayında olan sürüm arşivlenir. Yeni satışlarda bu metin gösterilecektir.',
      () => this.service.publish(id),
      (out) => {
        this.overlay.alert('Yayımlandı', `Sürüm ${out.version} yayında.`, 'success');
        this.load(out);
      },
    );
  }

  archive(): void {
    const id = this.template()?.id;
    if (!id) {
      return;
    }
    this.confirmAndRun(
      'Yayından kaldırılsın mı?',
      'Bu kapsam için yayında başka sürüm kalmazsa daha genel kapsamdaki şablon kullanılır; o da yoksa satış onayı gösterilemez.',
      () => this.service.archive(id),
      (out) => {
        this.overlay.alert('Arşivlendi', 'Şablon yayından kaldırıldı.', 'success');
        this.load(out);
      },
    );
  }

  copyToDraft(): void {
    const template = this.template();
    if (!template?.id || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.service.copyToDraft(template.id).subscribe({
      next: (draft) => {
        this.busy.set(false);
        this.router.navigate(['..', draft.id], { relativeTo: this.route });
      },
      error: (err) => {
        this.busy.set(false);
        this.overlay.alert('Taslak oluşturulamadı', describeError(err), 'error');
      },
    });
  }

  remove(): void {
    const id = this.template()?.id;
    if (!id) {
      return;
    }
    this.confirmAndRun(
      'Taslak silinsin mi?',
      'Bu işlem geri alınamaz.',
      () => this.service.remove(id),
      () => this.router.navigate(['..'], { relativeTo: this.route }),
    );
  }

  insertPlaceholder(key: string): void {
    if (!this.isDraft()) {
      return;
    }
    const textarea = this.editor()?.nativeElement;
    const token = `{{${key}}}`;
    const current = this.content();
    const start = textarea?.selectionStart ?? current.length;
    const end = textarea?.selectionEnd ?? current.length;
    this.content.set(current.slice(0, start) + token + current.slice(end));
    queueMicrotask(() => {
      textarea?.focus();
      textarea?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  private confirmAndRun<T>(
    title: string,
    message: string,
    action: () => Observable<T>,
    onSuccess: (out: T) => void,
  ): void {
    this.overlay.confirm(title, message).subscribe((confirmed) => {
      if (!confirmed) {
        return;
      }
      this.busy.set(true);
      action().subscribe({
        next: (out) => {
          this.busy.set(false);
          onSuccess(out);
        },
        error: (err) => {
          this.busy.set(false);
          this.overlay.alert('İşlem başarısız', describeError(err), 'error');
        },
      });
    });
  }
}
