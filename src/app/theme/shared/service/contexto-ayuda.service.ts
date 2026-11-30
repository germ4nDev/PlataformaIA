/*
    Author: German Valencia
    Pattern: PLATAFORMA Service - Pedir ayuda desde cualquier pantalla (CC-337)
    Description: Puente común entre quien ofrece «Enviar ticket» (el menú del perfil, de identidad) y el panel del ticket de soporte
      (plataforma/tickets/panel-ticket, de soporte), sin que uno importe al otro (regla 27: identidad no declara soporte).
      - abrirTicket() / abrir$: pide abrir el panel; lo escucha el panel que pinta app.component (uno solo para web, tableta y teléfono).
      - registrarContexto(dueno, fn) / quitarContexto(dueno): una aplicación cuenta qué muestra su pantalla (p. ej. Porttos: pestaña y
        puerto) sin que el núcleo la importe (regla 26). El último registro de un dueño gana.
      - canal(): 'web' fuera del marco de la app; dentro, 'tableta' o 'telefono' (EmbebidoService).
      - contexto(): ruta, idioma, navegador, tamaño de pantalla y lo que registraron las apps. El API lo recorta y lo guarda en el ticket.
*/
import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { EmbebidoService } from './embebido.service';

export type CanalTicket = 'web' | 'tableta' | 'telefono';

/** Lo que una aplicación puede contar de su pantalla. */
export interface ContextoPantallaApp {
    pestana?: string;
    puerto?: string;
    modulo?: string;
}

export interface ContextoPantalla extends ContextoPantallaApp {
    ruta: string;
    idioma: string;
    navegador: string;
    pantalla: string;
}

@Injectable({ providedIn: 'root' })
export class ContextoAyudaService {
    private readonly _abrir = new Subject<void>();
    readonly abrir$ = this._abrir.asObservable();
    private readonly proveedores = new Map<string, () => ContextoPantallaApp>();

    constructor(
        private router: Router,
        private translate: TranslateService,
        private embebido: EmbebidoService
    ) {}

    abrirTicket(): void {
        this._abrir.next();
    }

    registrarContexto(dueno: string, fn: () => ContextoPantallaApp): void {
        this.proveedores.set(dueno, fn);
    }

    quitarContexto(dueno: string): void {
        this.proveedores.delete(dueno);
    }

    canal(): CanalTicket {
        if (!this.embebido.activo) return 'web';
        return this.embebido.esTelefono ? 'telefono' : 'tableta';
    }

    contexto(): ContextoPantalla {
        let deApps: ContextoPantallaApp = {};
        for (const fn of this.proveedores.values()) {
            try {
                deApps = { ...deApps, ...(fn() || {}) };
            } catch (_) {
                /* un proveedor roto no impide enviar el ticket */
            }
        }
        const ancho = typeof window !== 'undefined' ? window.innerWidth : 0;
        const alto = typeof window !== 'undefined' ? window.innerHeight : 0;
        return {
            ...deApps,
            ruta: this.router.url || '',
            idioma: this.translate.currentLang || this.translate.getDefaultLang() || '',
            navegador: typeof navigator !== 'undefined' ? navigator.userAgent : '',
            pantalla: `${ancho}x${alto}`
        };
    }
}
