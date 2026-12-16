import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { Greeting, ProblemDetail } from '../models/greeting';

@Injectable({ providedIn: 'root' })
export class GreetingApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/greetings';

  /**
   * List all greetings, optionally filtered by language (exact match, case-insensitive).
   * An unknown language returns an empty array — never an error.
   */
  list(language?: string): Observable<Greeting[]> {
    let params = new HttpParams();
    if (language) {
      params = params.set('language', language);
    }
    return this.http.get<Greeting[]>(this.baseUrl, { params }).pipe(
      catchError((err) => {
        const body = err.error as ProblemDetail | null;
        const problem = body
          ? {
              type: body.type ?? 'about:blank',
              title: body.title ?? 'Error',
              status: err.status,
              detail: body.detail ?? 'An unexpected error occurred',
              instance: body.instance ?? this.baseUrl,
            }
          : {
              type: 'about:blank',
              title: 'Error',
              status: err.status,
              detail: err.message ?? 'Network error',
              instance: this.baseUrl,
            };
        return throwError(() => problem);
      })
    );
  }

  /**
   * Get a single greeting by ID.
   * Non-numeric ID → 400; missing ID → 404.
   */
  getById(id: number): Observable<Greeting> {
    return this.http.get<Greeting>(`${this.baseUrl}/${id}`).pipe(
      catchError((err) => {
        const body = err.error as ProblemDetail | null;
        const problem = body
          ? {
              type: body.type ?? 'about:blank',
              title: body.title ?? 'Error',
              status: err.status,
              detail: body.detail ?? 'An unexpected error occurred',
              instance: body.instance ?? `${this.baseUrl}/${id}`,
            }
          : {
              type: 'about:blank',
              title: 'Error',
              status: err.status,
              detail: err.message ?? 'Network error',
              instance: `${this.baseUrl}/${id}`,
            };
        return throwError(() => problem);
      })
    );
  }
}
