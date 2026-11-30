/* eslint-disable @typescript-eslint/no-explicit-any */
import { Injectable } from '@angular/core';
import { HttpRequest, HttpHandler, HttpEvent, HttpInterceptor } from '@angular/common/http';
import { Observable } from 'rxjs';
import { LocalStorageService } from '../service';

@Injectable()
export class JwtInterceptor implements HttpInterceptor {

  private publicUrls = [
    '/api/public/websites',
    '/api/public/data',
    '/assets/'
  ];

  constructor(private _localStorageService: LocalStorageService) {}

  intercept(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {

    const isPublic = this.publicUrls.some(url => request.url.includes(url));

    if (isPublic) {
      return next.handle(request);
    }
    // Traducciones fase 4: el idioma del usuario para los textos que arma el API (el API devuelve español si no lo conoce)
    const idioma = this.idioma();
    const conIdioma = idioma ? request.clone({ headers: request.headers.set('x-idioma', idioma) }) : request;
    const token = this._localStorageService.getTokenLocalStorage();
    if (token) {
      const cloned = conIdioma.clone({
        headers: conIdioma.headers.set('x-token', token)
      });

      return next.handle(cloned);
    }
    return next.handle(conIdioma);
  }

  /** Idioma elegido (lo guarda el selector de idioma en `lang`); sin él no se manda y el API responde en español. */
  private idioma(): string | null {
    try {
      const v = String(localStorage.getItem('lang') || '').replace(/"/g, '').trim().toLowerCase().slice(0, 2);
      return /^[a-z]{2}$/.test(v) ? v : null;
    } catch {
      return null;
    }
  }
}
