import {
  AfterViewInit,
  Component,
  computed,
  contentChildren,
  Input,
  input,
  output,
  signal,
} from '@angular/core';
import { ColumnComponent } from '../column/column.component';
import { HttpClient } from '@angular/common/http';
import { objectToQueryParameters } from '@lotus/front-global/object-to-query-parameters';
import { map, Observable } from 'rxjs';
import { Reform } from '@lotus/front-global/minky/core';
import { BasicOverlayService } from '@lotus/front-global/prompt-overlays';
import { SearchResult } from '@ubs-platform/crud-base-common';
import { EmptyDataDirective } from '../../directives/empty-data.directive';
@Component({
  selector: 'searchable-data-table',
  standalone: false,
  templateUrl: './searchable-data-table.component.html',
  styleUrl: './searchable-data-table.component.scss',
})
export class SearchableDataTableComponent implements AfterViewInit {
  columnsContent = contentChildren(ColumnComponent);
  page = signal(0);
  maxPage = signal(0);
  pageHumanReadable = computed(() => this.page() + 1);
  cover = input(false);
  forceDesktopMode = input(false);

  url = input('');
  // sortBy = input('');
  // sortRotation = input('');
  size = input(10);
  firstPage = signal(true);
  lastPage = signal(true);
  reformFilter = input<Reform>();
  otherFilter = input<{ [key: string]: number | string | boolean }>({});
  itemsFromResponse = signal<any[]>([]);
  itemsInternal = computed(() =>
    this.itemsFromResponse().length > 0
      ? this.itemsFromResponse()
      : this.items()
  );
  items = input<any[]>([]);
  pageFilterChange = output<{}>();
  loading = signal(false);
  noDataTemplateDirective = contentChildren(EmptyDataDirective);
  fetched = output<SearchResult<any>>();
  constructor(
    private http: HttpClient,
    private basicOverlay: BasicOverlayService
  ) { }

  decidedFilter() {
    if (this.reformFilter() != null) {
      return { ...this.otherFilter(), ...(this.reformFilter()?.value || {}) };
    } else {
      return this.otherFilter();
    }
  }

  clearFilter() {
    this.reformFilter()?.reset();
    this.page.set(0);
    this.loadData();
  }

  showFilter() {
    const reform = this.reformFilter();
    if (reform) {
      this.basicOverlay.reformDialog(reform, 'general.filter.title').subscribe((a) => {
        if (a) {
          this.page.set(0);
          this.loadData();
        }
      });
    }
  }

  ngOnInit(): void {
    //Called after the constructor, initializing input properties, and the first call to ngOnChanges.
    //Add 'implements OnInit' to the class.
    this.loadData();
  }

  loadData() {
    this.loading.set(true);
    const o2qp = objectToQueryParameters({
      ...this.decidedFilter(),
      page: this.page(),
      size: this.size(),
      // sortBy: this.sortBy(),
      // sortRotation: this.sortRotation()
    });

    this.http
      .get(`${this.url()}?${o2qp}`)
      .pipe(map((a) => a as SearchResult<any>))
      .subscribe({
        next: (a) => {
          this.itemsFromResponse.set(a.content);
          this.fetched.emit(a);
          this.lastPage.set(a.lastPage);
          this.firstPage.set(a.firstPage);
          this.maxPage.set(a.maxPagesIndex + 1);
          // this.page.set(a.page);
          this.loading.set(false);
        },
        error: (err) => {
          console.error(err);
          this.loading.set(false);
        },
      });
  }

  // block-button disabled iken de click yayınladığı ve firstPage/lastPage yanıt
  // gelene kadar eski kaldığı için, hızlı tıklamalarda sayfa sınır dışına çıkmasın.
  next() {
    if (this.loading() || this.lastPage()) return;
    this.page.update((a) => a + 1);
    this.loadData();
  }

  back() {
    if (this.loading() || this.firstPage() || this.page() <= 0) return;
    this.page.update((a) => a - 1);
    this.loadData();
  }

  ngAfterViewInit(): void {
  }
}
