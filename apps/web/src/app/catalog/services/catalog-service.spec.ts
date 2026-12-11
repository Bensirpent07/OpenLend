import { TestBed } from '@angular/core/testing';
import { CatalogService } from './catalog-service';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { CreateCatalogItemRequest } from '../dto/create-catalog-item-request';
import { buildODataQuery } from '../../shared/odata/odata-query';

describe('CatalogService', () => {
  let service: CatalogService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [CatalogService, provideHttpClientTesting()],
    });

    service = TestBed.inject(CatalogService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('requests catalog items with the supplied OData query', async () => {
    const query = '$orderby=name&$top=20&$count=true';
    const responsePromise = firstValueFrom(service.getCatalogItems(query));

    const request = httpTesting.expectOne(`/odata/CatalogItems?${query}`);

    expect(request.request.method).toBe('GET');

    request.flush({
      '@odata.count': 1,
      value: [
        {
          id: '0199a123-4567-7000-8000-000000000001',
          name: 'Cordless Drill',
          description: '18v drill',
          isActive: true,
          createdAtUtc: '2026-09-29T12:00:00Z',
        },
      ],
    });

    const response = await responsePromise;

    expect(response['@odata.count']).toBe(1);
    expect(response.value).toHaveLength(1);
    expect(response.value[0].name).toBe('Cordless Drill');
  });

  it('sends filter text containing an ampersand as one query parameter', async () => {
    const query = buildODataQuery({
      first: 0,
      rows: 20,
      filter: [{ field: 'description', matchMode: 'contains', value: 'Tools & Parts' }],
    });
    const response = firstValueFrom(service.getCatalogItems(query));
    const request = httpTesting.expectOne(
      (request) => request.method === 'GET' && request.url.startsWith('/odata/CatalogItems?'),
    );
    const { searchParams } = new URL(request.request.urlWithParams, 'http://localhost');

    request.flush({ '@odata.count': 0, value: [] });
    await response;

    expect([...searchParams]).toEqual([
      ['$skip', '0'],
      ['$top', '20'],
      ['$count', 'true'],
      ['$filter', "contains(description,'Tools & Parts')"],
    ]);
  });

  it('creates catalog item with supplied request data', async () => {
    const requestData: CreateCatalogItemRequest = {
      name: 'Cordless Drill',
      description: '18V Cordless Drill',
    };

    const createdItem = {
      id: '0199a123-4567-7000-8000-000000000001',
      name: 'Cordless Drill',
      description: '18V Cordless Drill',
      isActive: true,
      createdAtUtc: '2026-10-24T12:00:00Z',
    };

    const responsePromise = firstValueFrom(service.createCatalogItem(requestData));
    const request = httpTesting.expectOne({
      method: 'POST',
      url: '/api/catalog/items',
    });
    expect(request.request.body).toEqual(requestData);

    request.flush(createdItem, {
      status: 201,
      statusText: 'Created',
    });

    expect(await responsePromise).toEqual(createdItem);
  });

  it('updates a catalog item with all editable values', async () => {
    const id = '0199a123-4567-7000-8000-000000000001';
    const response = firstValueFrom(
      service.updateCatalogItem(id, {
        name: 'Updated Item',
        description: null,
        isActive: false,
      }),
    );

    const request = httpTesting.expectOne({
      method: 'PUT',
      url: `/api/catalog/items/${id}`,
    });

    expect(request.request.body).toEqual({
      name: 'Updated Item',
      description: null,
      isActive: false,
    });

    request.flush(null, { status: 204, statusText: 'No Content' });
    await response;
  });
});
