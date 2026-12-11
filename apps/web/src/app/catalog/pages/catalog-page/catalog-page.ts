import { Component, inject, signal } from '@angular/core';
import { TableLazyLoadEvent } from 'primeng/types/table';
import {
  ODataQueryFilter,
  ODataQueryState,
  ODataSortField,
} from '../../../shared/odata/odata-query';
import { Table, TableModule } from 'primeng/table';
import { CreateCatalogItemDialog } from '../../components/create-catalog-item-dialog/create-catalog-item-dialog';
import { UpdateCatalogItemDialog } from '../../components/update-catalog-item-dialog/update-catalog-item-dialog';
import { CatalogItem } from '../../models/catalog-item';
import { ButtonDirective } from 'primeng/button';
import { CatalogStore } from '../../store/catalog-store';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { TableWrapper } from '../../../shared/components/table-wrapper/table-wrapper';
import {
  LucideCircleAlert,
  LucideEllipsisVertical,
  LucideLoaderCircle,
  LucidePlus,
} from '@lucide/angular';
import { Menu } from 'primeng/menu';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';

@Component({
  imports: [
    TableModule,
    CreateCatalogItemDialog,
    UpdateCatalogItemDialog,
    ButtonDirective,
    Menu,
    PageHeader,
    TableWrapper,
    LucideCircleAlert,
    LucideEllipsisVertical,
    LucideLoaderCircle,
    LucidePlus,
    MessageModule,
  ],
  selector: 'app-catalog-page',
  styleUrl: './catalog-page.scss',
  templateUrl: './catalog-page.html',
  providers: [CatalogStore],
})
export class CatalogPage {
  private readonly catalogStore = inject(CatalogStore);
  private editTrigger: HTMLButtonElement | null = null;
  private messageService = inject(MessageService);

  public readonly items = this.catalogStore.items;
  public readonly totalRecords = this.catalogStore.totalRecords;
  public readonly loading = this.catalogStore.loading;
  public readonly errorMessage = this.catalogStore.errorMessage;

  public readonly createDialogVisible = signal(false);
  protected readonly itemBeingEdited = signal<CatalogItem | null>(null);

  protected editItem(item: CatalogItem, trigger: HTMLButtonElement): void {
    this.editTrigger = trigger;
    this.itemBeingEdited.set(item);
  }

  protected handleSuccessfulEdit(): void {
    this.messageService.add({
      detail: 'Successfully updated catalog item',
      severity: 'success',
      summary: 'Catalog item updated',
    });
    this.editTrigger = null;
    this.refreshCatalog();
  }

  protected closeEditDialog(fallback: HTMLButtonElement): void {
    this.itemBeingEdited.set(null);
    const focusTarget = this.editTrigger?.isConnected ? this.editTrigger : fallback;
    this.editTrigger = null;
    focusTarget.focus();
  }

  public loadCatalog(event: TableLazyLoadEvent): void {
    this.catalogStore.loadCatalog(this.toODataQueryState(event));
  }

  public handleSuccessfulCreation(): void {
    this.messageService.add({
      severity: 'success',
      summary: 'Catalog item created',
      detail: 'Successfully created catalog item',
    });
    this.refreshCatalog();
  }
  public refreshCatalog(): void {
    this.catalogStore.refreshCatalog();
  }

  public clearFilters(table: Table): void {
    const hasAppliedFilters = (this.catalogStore.query().filter?.length ?? 0) > 0;
    table.clearFilterValues();

    if (hasAppliedFilters) {
      table.onPageChange({ first: 0, rows: table.rows() });
    }
  }

  private toODataQueryState(event: TableLazyLoadEvent): ODataQueryState {
    const filter: ODataQueryFilter[] = [];
    const sortFields: ODataSortField[] = [];

    for (const { field, order } of event.multiSortMeta ?? []) {
      if (order === 1 || order === -1) {
        sortFields.push({ field, order });
      }
    }

    for (const field of ['name', 'description']) {
      const metadata = event.filters?.[field];
      const rule = Array.isArray(metadata) ? metadata[0] : metadata;

      if (rule && typeof rule.value === 'string') {
        filter.push({ field, matchMode: 'contains', value: rule.value });
      }
    }

    const statusFilters = event.filters?.['isActive'];
    const statusFilter = Array.isArray(statusFilters) ? statusFilters[0] : statusFilters;

    if (statusFilter && typeof statusFilter.value === 'boolean') {
      filter.push({
        field: 'isActive',
        matchMode: 'equals',
        value: statusFilter.value,
      });
    }

    return {
      first: event.first ?? 0,
      rows: event.rows ?? 20,
      filter,
      sortFields,
    };
  }
}
