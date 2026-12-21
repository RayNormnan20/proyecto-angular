import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Quotation, QuotationListResponse } from '../models/quotation.model';
import { ProductQuotationRequest } from '../../products/models/product.model';

@Injectable({
  providedIn: 'root'
})
export class QuotationsService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/quotations`;

  getAll(params: any = {}): Observable<QuotationListResponse> {
    let httpParams = new HttpParams();
    Object.keys(params).forEach(key => {
      const value = params[key];
      if (value !== undefined && value !== null && value !== '') {
        httpParams = httpParams.set(key, value);
      }
    });
    return this.http.get<QuotationListResponse>(this.apiUrl, { params: httpParams });
  }

  getById(id: number): Observable<Quotation> {
    return this.http.get<Quotation>(`${this.apiUrl}/${id}`);
  }

  create(payload: ProductQuotationRequest): Observable<Quotation> {
    return this.http.post<Quotation>(this.apiUrl, payload);
  }

  update(id: number, payload: ProductQuotationRequest): Observable<Quotation> {
    return this.http.put<Quotation>(`${this.apiUrl}/${id}`, payload);
  }

  downloadPDF(id: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${id}/pdf`, { responseType: 'blob' });
  }

  delete(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/${id}`);
  }
}
