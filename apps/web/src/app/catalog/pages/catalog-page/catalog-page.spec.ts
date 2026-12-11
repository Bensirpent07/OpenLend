import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Table } from 'primeng/table';
import { CatalogPage } from './catalog-page';
import { CatalogStore } from '../../store/catalog-store';
import { CatalogItem } from '../../models/catalog-item';
import { ODataQueryState } from '../../../shared/odata/odata-query';
import { CreateCatalogItemDialog } from '../../components/create-catalog-item-dialog/create-catalog-item-dialog';
import { UpdateCatalogItemDialog } from '../../components/update-catalog-item-dialog/update-catalog-item-dialog';
import { Mocked } from 'vitest';
import { MessageService, ToastMessageOptions } from 'primeng/api';

function createCatalogStoreStub() {
  const query = signal<ODataQueryState>({ first: 0, rows: 20 });

  return {
    items: signal<CatalogItem[]>([]),
    totalRecords: signal(0),
    loading: signal(false),
    errorMessage: signal<string | null>(null),
    query,
    loadCatalog: vi.fn((nextQuery: ODataQueryState) => {
      query.set(nextQuery);
    }),
    refreshCatalog: vi.fn<() => void>(),
  };
}

describe('CatalogPage', () => {
  let fixture: ComponentFixture<CatalogPage>;
  let catalogStoreStub: ReturnType<typeof createCatalogStoreStub>;
  let table: Table;
  let dialog: CreateCatalogItemDialog;
  let messageServiceStub: Mocked<Pick<MessageService, 'add'>>;

  beforeEach(async () => {
    catalogStoreStub = createCatalogStoreStub();
    messageServiceStub = {
      add: vi.fn<MessageService['add']>(),
    };

    await TestBed.configureTestingModule({
      imports: [CatalogPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: MessageService,
          useValue: messageServiceStub,
        },
      ],
    })
      .overrideComponent(CatalogPage, {
        set: {
          providers: [
            {
              provide: CatalogStore,
              useValue: catalogStoreStub,
            },
          ],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(CatalogPage);
    await fixture.whenStable();

    table = fixture.debugElement.query(By.directive(Table)).injector.get(Table);

    dialog = fixture.debugElement
      .query(By.directive(CreateCatalogItemDialog))
      .injector.get(CreateCatalogItemDialog);
  });

  it('requests the first page sorted by name when the table initializes', () => {
    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledOnce();
    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledWith(
      expect.objectContaining({
        first: 0,
        rows: 20,
        filter: [],
        sortFields: [{ field: 'name', order: 1 }],
      }),
    );
  });

  it('passes table paging and sorting changes to the store', () => {
    catalogStoreStub.loadCatalog.mockClear();
    const expectedState: ODataQueryState = {
      first: 20,
      rows: 20,
      filter: [],
      sortFields: [{ field: 'name', order: 1 }],
    };

    table.onLazyLoad.emit({
      first: 20,
      rows: 20,
      multiSortMeta: [{ field: 'name', order: 1 }],
    });

    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledOnce();
    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledWith(expectedState);
  });

  it('uses default paging and omits an unsupported sort order', () => {
    catalogStoreStub.loadCatalog.mockClear();
    const expectedState: ODataQueryState = {
      first: 0,
      rows: 20,
      filter: [],
      sortFields: [{ field: 'description', order: -1 }],
    };

    table.onLazyLoad.emit({
      multiSortMeta: [
        { field: 'name', order: 0 },
        { field: 'description', order: -1 },
      ],
    });

    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledOnce();
    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledWith(expectedState);
  });

  it('opens the creation dialog when Add Equipment is clicked', async () => {
    expect(dialog.visible()).toBe(false);

    fixture.debugElement.query(By.css('button')).triggerEventHandler('click');

    await fixture.whenStable();

    expect(dialog.visible()).toBe(true);
  });

  it('synchronizes dialog dismissal with the page visibility state', async () => {
    fixture.debugElement.query(By.css('button')).triggerEventHandler('click');

    await fixture.whenStable();

    dialog.visible.set(false);

    await fixture.whenStable();

    expect(fixture.componentInstance.createDialogVisible()).toBe(false);
  });

  it('returns focus to Add Equipment when the creation dialog is dismissed with Escape', async () => {
    const addButton = fixture.debugElement.query(By.css('app-page-header button'))
      .nativeElement as HTMLButtonElement;
    addButton.focus();
    addButton.click();
    await fixture.whenStable();

    const nameInput = fixture.debugElement.query(By.css('#item-name'))
      .nativeElement as HTMLInputElement;
    nameInput.focus();
    nameInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();

    expect(dialog.visible()).toBe(false);
    expect(document.activeElement).toBe(addButton);
    expect(catalogStoreStub.refreshCatalog).not.toHaveBeenCalled();
  });

  it('refreshes and returns focus to Add Equipment after creation succeeds', async () => {
    const addButton = fixture.debugElement.query(By.css('app-page-header button'))
      .nativeElement as HTMLButtonElement;
    addButton.focus();
    addButton.click();
    await fixture.whenStable();

    const nameInput = fixture.debugElement.query(By.css('#item-name'))
      .nativeElement as HTMLInputElement;
    nameInput.focus();
    dialog.form.controls.name.setValue('Drill');
    fixture.debugElement
      .query(By.css('app-create-catalog-item-dialog form'))
      .triggerEventHandler('ngSubmit');

    const httpTesting = TestBed.inject(HttpTestingController);
    const request = httpTesting.expectOne({ method: 'POST', url: '/api/catalog/items' });
    request.flush({
      id: 'drill',
      name: 'Drill',
      description: null,
      isActive: true,
      createdAtUtc: '2026-11-25T00:00:00Z',
    });

    expect(catalogStoreStub.refreshCatalog).toHaveBeenCalledOnce();
    httpTesting.verify();
    await fixture.whenStable();

    expect(dialog.visible()).toBe(false);
    expect(document.activeElement).toBe(addButton);
  });

  it('returns focus to the row actions button after choosing Edit and canceling', async () => {
    catalogStoreStub.items.set([
      {
        id: 'drill',
        name: 'Drill',
        description: null,
        isActive: true,
        createdAtUtc: '2026-11-25T00:00:00Z',
      },
    ]);
    await fixture.whenStable();

    const actionsButton = fixture.debugElement.query(
      By.css('button[aria-label="Actions for Drill"]'),
    ).nativeElement as HTMLButtonElement;
    actionsButton.focus();
    actionsButton.click();
    await fixture.whenStable();

    const menu = document.querySelector<HTMLElement>(
      '[role="menu"][aria-label="Actions for Drill"]',
    );
    expect(menu).toBeInstanceOf(HTMLElement);
    expect(actionsButton.getAttribute('aria-expanded')).toBe('true');
    expect(fixture.debugElement.query(By.directive(UpdateCatalogItemDialog))).toBeNull();
    menu?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', code: 'ArrowDown', bubbles: true }),
    );
    menu?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }),
    );
    await fixture.whenStable();

    const cancelButton = fixture.debugElement.query(
      By.css('app-update-catalog-item-dialog form button[type="button"]'),
    ).nativeElement as HTMLButtonElement;
    cancelButton.focus();
    cancelButton.click();
    await fixture.whenStable();

    expect(fixture.debugElement.query(By.directive(UpdateCatalogItemDialog))).toBeNull();
    expect(document.activeElement).toBe(actionsButton);
    expect(actionsButton.getAttribute('aria-expanded')).toBe('false');
    expect(catalogStoreStub.refreshCatalog).not.toHaveBeenCalled();
  });

  it('refreshes, restores focus, and requests a success toast after saving an edit', async () => {
    const drill: CatalogItem = {
      id: 'drill',
      name: 'Drill',
      description: null,
      isActive: true,
      createdAtUtc: '2026-11-25T00:00:00Z',
    };
    const saw = { ...drill, id: 'saw', name: 'Saw', isActive: false };
    catalogStoreStub.items.set([drill, saw]);
    catalogStoreStub.refreshCatalog.mockImplementationOnce(() => {
      catalogStoreStub.items.set([drill]);
    });
    await fixture.whenStable();

    const actionsButton = fixture.debugElement.query(By.css('button[aria-label="Actions for Saw"]'))
      .nativeElement as HTMLButtonElement;
    actionsButton.click();
    await fixture.whenStable();
    const editAction = document.querySelector<HTMLElement>(
      '[role="menu"][aria-label="Actions for Saw"] [role="menuitem"] a',
    );
    expect(editAction?.textContent.trim()).toBe('Edit');
    editAction?.click();
    await fixture.whenStable();

    const editDialog = fixture.debugElement
      .query(By.directive(UpdateCatalogItemDialog))
      .injector.get(UpdateCatalogItemDialog);
    expect(editDialog.visible()).toBe(true);
    expect(editDialog.catalogItem()).toEqual(saw);

    const nameInput = fixture.debugElement.query(By.css('#edit-item-name'))
      .nativeElement as HTMLInputElement;
    nameInput.focus();
    editDialog.form.controls.name.setValue('Updated Saw');
    fixture.debugElement
      .query(By.css('app-update-catalog-item-dialog form'))
      .triggerEventHandler('ngSubmit');

    const httpTesting = TestBed.inject(HttpTestingController);
    const request = httpTesting.expectOne({ method: 'PUT', url: '/api/catalog/items/saw' });
    expect(request.request.body).toEqual({
      name: 'Updated Saw',
      description: null,
      isActive: false,
    });
    expect(catalogStoreStub.refreshCatalog).not.toHaveBeenCalled();
    expect(messageServiceStub.add).not.toHaveBeenCalled();

    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(catalogStoreStub.refreshCatalog).toHaveBeenCalledOnce();
    httpTesting.verify();

    await fixture.whenStable();
    expect(fixture.debugElement.query(By.directive(UpdateCatalogItemDialog))).toBeNull();
    expect(fixture.debugElement.query(By.css('button[aria-label="Actions for Saw"]'))).toBeNull();
    const addButton = fixture.debugElement.query(By.css('app-page-header button'))
      .nativeElement as HTMLButtonElement;
    expect(document.activeElement).toBe(addButton);
    const expectedToast: ToastMessageOptions = {
      detail: 'Successfully updated catalog item',
      severity: 'success',
      summary: 'Catalog item updated',
    };
    expect(messageServiceStub.add).toHaveBeenCalledExactlyOnceWith(expectedToast);
  });

  it('requests catalog data with name filtering when table is filtered', () => {
    catalogStoreStub.loadCatalog.mockClear();
    const expectedState: ODataQueryState = {
      first: 20,
      rows: 20,
      filter: [
        {
          field: 'name',
          matchMode: 'contains',
          value: 'Drill',
        },
      ],
      sortFields: [],
    };

    table.onLazyLoad.emit({
      first: 20,
      rows: 20,
      filters: {
        name: [
          {
            matchMode: 'contains',
            value: 'Drill',
            operator: 'and',
          },
        ],
      },
    });

    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledOnce();
    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledWith(expectedState);
  });

  it('requests catalog data with description filtering', () => {
    catalogStoreStub.loadCatalog.mockClear();
    const expectedFilter: ODataQueryState = {
      first: 20,
      rows: 20,
      filter: [
        {
          field: 'description',
          matchMode: 'contains',
          value: '12V Cordless Drill',
        },
      ],
      sortFields: [],
    };

    table.onLazyLoad.emit({
      first: 20,
      rows: 20,
      filters: {
        description: [
          {
            matchMode: 'contains',
            value: '12V Cordless Drill',
            operator: 'and',
          },
        ],
      },
    });

    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledOnce();
    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledWith(expectedFilter);
  });

  it('should request catalog data with status filtering', () => {
    catalogStoreStub.loadCatalog.mockClear();
    const expectedFilter: ODataQueryState = {
      first: 20,
      rows: 20,
      filter: [
        {
          field: 'isActive',
          matchMode: 'equals',
          value: true,
        },
      ],
      sortFields: [],
    };

    table.onLazyLoad.emit({
      first: 20,
      rows: 20,
      filters: {
        isActive: [
          {
            matchMode: 'equals',
            value: true,
            operator: 'and',
          },
        ],
      },
    });

    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledOnce();
    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledWith(expectedFilter);
  });

  it('should send multiple filters in a data request', () => {
    catalogStoreStub.loadCatalog.mockClear();
    const expectedFilter: ODataQueryState = {
      first: 20,
      rows: 20,
      filter: [
        {
          field: 'name',
          matchMode: 'contains',
          value: 'Drill',
        },
        {
          field: 'description',
          matchMode: 'contains',
          value: '12V Cordless Drill',
        },
      ],
      sortFields: [],
    };

    table.onLazyLoad.emit({
      first: 20,
      rows: 20,
      filters: {
        name: [
          {
            matchMode: 'contains',
            value: 'Drill',
            operator: 'and',
          },
        ],
        description: [
          {
            matchMode: 'contains',
            value: '12V Cordless Drill',
            operator: 'and',
          },
        ],
      },
    });

    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledOnce();
    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledWith(expectedFilter);
  });

  it('clears filters and requests the first page without filters while preserving sorting', () => {
    table.filters['name'] = [{ matchMode: 'contains', value: 'Drill', operator: 'and' }];
    table.filters['description'] = [{ matchMode: 'contains', value: 'Cordless', operator: 'and' }];
    table.filters['isActive'] = [{ matchMode: 'equals', value: false, operator: 'and' }];
    table.multiSortMeta = [{ field: 'name', order: -1 }];
    table.onPageChange({ first: 20, rows: 20 });
    catalogStoreStub.loadCatalog.mockClear();

    const expectedState: ODataQueryState = {
      first: 0,
      rows: 20,
      sortFields: [{ field: 'name', order: -1 }],
      filter: [],
    };

    const button = fixture.debugElement.query(By.css('button[aria-label="Clear filters"]'));
    (button.nativeElement as HTMLButtonElement).click();

    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledOnce();
    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledWith(expectedState);
  });

  it('should send multi sort information in a data request', () => {
    catalogStoreStub.loadCatalog.mockClear();
    const expectedState: ODataQueryState = {
      first: 20,
      rows: 20,
      filter: [],
      sortFields: [
        { field: 'name', order: 1 },
        { field: 'description', order: -1 },
      ],
    };

    table.onLazyLoad.emit({
      first: 20,
      rows: 20,
      multiSortMeta: [
        { field: 'name', order: 1 },
        { field: 'description', order: -1 },
      ],
    });

    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledOnce();
    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledWith(expectedState);
  });

  it('keeps the table hidden through first load, failure, and retry', async () => {
    const page = fixture.nativeElement as HTMLElement;
    const tableWrapper = page.querySelector<HTMLElement>('app-table-wrapper');

    catalogStoreStub.loading.set(true);
    await fixture.whenStable();

    expect(page.querySelector('[role="status"]')?.textContent).toContain('Loading catalog items');
    expect(tableWrapper?.hidden).toBe(true);

    catalogStoreStub.loading.set(false);
    catalogStoreStub.errorMessage.set('Unable to load catalog items.');

    await fixture.whenStable();
    const alert = page.querySelector('[role="alert"]');
    const retryButton = Array.from(page.querySelectorAll('button')).find(
      (button) => button.textContent.trim() === 'Retry',
    );

    expect(alert?.textContent).toContain('Unable to load catalog items.');
    expect(tableWrapper?.hidden).toBe(true);
    expect(page.textContent).not.toContain('No catalog items found.');
    expect(retryButton).toBeDefined();

    retryButton?.click();
    expect(catalogStoreStub.refreshCatalog).toHaveBeenCalledOnce();

    catalogStoreStub.errorMessage.set(null);
    catalogStoreStub.loading.set(true);
    await fixture.whenStable();

    expect(page.querySelector('[role="status"]')?.textContent).toContain('Loading catalog items');
    expect(tableWrapper?.hidden).toBe(true);
    expect(page.querySelector('[role="alert"]')).toBeNull();
    expect(retryButton?.closest('[hidden]')).not.toBeNull();
    expect(alert?.isConnected).toBe(true);

    catalogStoreStub.loading.set(false);
    await fixture.whenStable();

    expect(tableWrapper?.hidden).toBe(false);
    expect(catalogStoreStub.loadCatalog).toHaveBeenCalledOnce();
  });

  it('shows a failed refresh in the toolbar and keeps the existing catalog rows', async () => {
    catalogStoreStub.items.set([
      {
        id: 'drill',
        name: 'Cordless Drill',
        description: null,
        isActive: true,
        createdAtUtc: '2026-11-25T00:00:00Z',
      },
    ]);
    catalogStoreStub.errorMessage.set('Unable to load catalog items.');

    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const tableWrapper = page.querySelector<HTMLElement>('app-table-wrapper');
    const toolbar = tableWrapper?.querySelector('[role="toolbar"]');
    const alert = toolbar?.querySelector('[role="alert"]');
    const retryButton = Array.from(toolbar?.querySelectorAll('button') ?? []).find(
      (button) => button.textContent.trim() === 'Retry',
    );

    expect(alert?.textContent).toContain('Unable to load catalog items.');
    expect(alert?.textContent).toContain('Showing the last loaded results.');
    expect(toolbar?.querySelector('button[aria-label="Refresh table"]')).toBeNull();
    expect(tableWrapper?.hidden).toBe(false);
    expect(tableWrapper?.querySelector('tbody')?.textContent).toContain('Cordless Drill');

    expect(retryButton?.textContent.trim()).toBe('Retry');
    retryButton?.click();
    expect(catalogStoreStub.refreshCatalog).toHaveBeenCalledOnce();
  });

  it('does not reload the catalog when there are no filters', () => {
    catalogStoreStub.loadCatalog.mockClear();
    table.filters = {};

    const button = fixture.debugElement.query(By.css('button[aria-label="Clear filters"]'));
    (button.nativeElement as HTMLButtonElement).click();

    expect(catalogStoreStub.loadCatalog).not.toHaveBeenCalled();
  });

  it('clears draft filter text without reloading the catalog', () => {
    expect(catalogStoreStub.loadCatalog).toHaveBeenLastCalledWith(
      expect.objectContaining({ first: 0, filter: [] }),
    );
    catalogStoreStub.loadCatalog.mockClear();

    const draftFilter = { value: 'Drill', matchMode: 'contains', operator: 'and' };
    table.filters['name'] = [draftFilter];

    const button = fixture.debugElement.query(By.css('button[aria-label="Clear filters"]'));
    (button.nativeElement as HTMLButtonElement).click();

    expect(draftFilter.value).toBeNull();
    expect(catalogStoreStub.loadCatalog).not.toHaveBeenCalled();
  });

  it('should display a success toast on succesful creation', () => {
    dialog.created.emit();
    const expectedRequest: ToastMessageOptions = {
      detail: 'Successfully created catalog item',
      severity: 'success',
      summary: 'Catalog item created',
    };
    expect(messageServiceStub.add).toHaveBeenCalledExactlyOnceWith(expectedRequest);
  });
});
