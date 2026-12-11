import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ODataResponse } from '../models/odata-response';
import { CatalogItem } from '../models/catalog-item';
import { CreateCatalogItemRequest } from '../dto/create-catalog-item-request';
import { UpdateCatalogItemRequest } from '../dto/update-catalog-item-request';

@Service()
export class CatalogService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/catalog/items';

  public getCatalogItems(query: string): Observable<ODataResponse<CatalogItem>> {
    return this.http.get<ODataResponse<CatalogItem>>(`/odata/CatalogItems?${query}`);
  }

  public createCatalogItem(request: CreateCatalogItemRequest): Observable<CatalogItem> {
    return this.http.post<CatalogItem>(this.baseUrl, request);
  }

  public updateCatalogItem(id: string, request: UpdateCatalogItemRequest): Observable<null> {
    return this.http.put<null>(`${this.baseUrl}/${id}`, request);
  }
}
