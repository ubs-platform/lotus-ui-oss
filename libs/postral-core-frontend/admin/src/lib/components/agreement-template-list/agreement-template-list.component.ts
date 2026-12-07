import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { UbsTranslatorNgxModule } from '@lotus/extra/ubs-translator-ngx';
import { FrontGlobalButtonModule } from '@lotus/front-global/button';
import { FrontGlobalTableModule } from '@lotus/front-global/table';
import { DataListLayoutModule } from '@lotus/front-global/ui/data-list-layout';
import { AgreementTemplateDTO } from '@tk-postral/payment-common';
import {
  AGREEMENT_TEMPLATE_STATUS_LABELS,
  describeAgreementTemplateScope,
} from '../agreement-template-edit/agreement-template.util';

@Component({
  selector: 'lib-agreement-template-list',
  standalone: true,
  imports: [DatePipe, DataListLayoutModule, FrontGlobalButtonModule, FrontGlobalTableModule, UbsTranslatorNgxModule],
  templateUrl: './agreement-template-list.component.html',
  styleUrls: ['./agreement-template-list.component.scss'],
})
export class AgreementTemplateListComponent {
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);

  readonly statusLabels = AGREEMENT_TEMPLATE_STATUS_LABELS;
  readonly describeScope = describeAgreementTemplateScope;

  create(): void {
    this.router.navigate(['create'], { relativeTo: this.activatedRoute });
  }

  open(item: AgreementTemplateDTO): void {
    this.router.navigate([item.id], { relativeTo: this.activatedRoute });
  }
}
