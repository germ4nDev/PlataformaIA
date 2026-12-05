/* eslint-disable @typescript-eslint/no-explicit-any */
/*
    Author: German Valencia
    Pattern: PLATAFORMA Smart Widget base - Tablero de administración de la consola (CC-351)
    Description: cada widget PLT_ADM_* se conecta a la vista compartida de su pestaña (TableroConsolaService: «Principal» cada 60 s,
      «Sistema» cada 30 s) y toma su parte con alRecibir(). Lo pinta app-tablero-administracion con el selector de widgets del núcleo, que
      entrega `data` y `widgetId`; el modo enfoque llega como data.enfoque (el widget lo pide al abrirlo).
*/
import { ChangeDetectorRef, Directive, Input, OnDestroy, OnInit } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { OrigenDato } from 'src/app/theme/shared/components/origen-dato/origen-dato.component';
import { traducir } from 'src/app/theme/shared/i18n/traducir';
import { EnfoqueWidgetService } from 'src/app/theme/shared/service/tableros/enfoque-widget.service';
import {
    EstadoVistaConsola, SemaforoConsola, TableroConsolaService, VistaPrincipalConsola, VistaSistemaConsola
} from 'src/app/theme/shared/service/tableros/tablero-consola.service';

export type VistaConsola = VistaPrincipalConsola | VistaSistemaConsola;

/** Título de cada widget (llaves completas: la prueba de llaves las encuentra). */
export const TITULO_WIDGET_CONSOLA: Readonly<Record<string, string>> = {
    PLT_ADM_KPI_SUSCRIPTORES: 'STARTER.WIDGETS_CONSOLA.ACTIVE_SUBSCRIBERS',
    PLT_ADM_KPI_USUARIOS: 'COMMON.ACTIVE_USERS',
    PLT_ADM_KPI_SESIONES: 'STARTER.WIDGETS_CONSOLA.ACTIVE_SESSIONS',
    PLT_ADM_KPI_LICENCIAS: 'STARTER.WIDGETS_CONSOLA.ACTIVE_LICENSES',
    PLT_ADM_KPI_TICKETS: 'COMMON.OPEN_TICKETS',
    PLT_ADM_KPI_APLICACIONES: 'STARTER.WIDGETS_CONSOLA.ACTIVE_APPLICATIONS',
    PLT_ADM_MODULOS: 'STARTER.WIDGETS_CONSOLA.CONSOLE_MODULES',
    PLT_ADM_CHRT_SESIONES: 'COMMON.SESSIONS_PER_DAY',
    PLT_ADM_CHRT_TICKETS: 'STARTER.WIDGETS_CONSOLA.TICKETS_BY_STATUS',
    PLT_ADM_CHRT_PAGOS: 'STARTER.WIDGETS_CONSOLA.PAYMENTS_PER_MONTH',
    PLT_ADM_TAB_SUSCRIPTORES: 'COMMON.SUBSCRIBERS',
    PLT_ADM_KPI_BD: 'COMMON.DATABASE',
    PLT_ADM_KPI_RAPIDEZ: 'STARTER.WIDGETS_CONSOLA.SLOW_ROUTES',
    PLT_ADM_KPI_MEMORIA: 'STARTER.WIDGETS_CONSOLA.API_MEMORY',
    PLT_ADM_KPI_LOGS: 'STARTER.WIDGETS_CONSOLA.RECORDS_IN_7_DAYS',
    PLT_ADM_TAB_TIEMPOS: 'STARTER.WIDGETS_CONSOLA.ROUTE_SPEED',
    PLT_ADM_CHRT_LOGS: 'STARTER.WIDGETS_CONSOLA.RECORDS_PER_DAY',
    PLT_ADM_TAB_VOLUMEN: 'COMMON.DATA_VOLUME',
};

/** Ícono de cada widget. */
export const ICONO_WIDGET_CONSOLA: Readonly<Record<string, string>> = {
    PLT_ADM_KPI_SUSCRIPTORES: 'feather icon-briefcase',
    PLT_ADM_KPI_USUARIOS: 'feather icon-users',
    PLT_ADM_KPI_SESIONES: 'feather icon-log-in',
    PLT_ADM_KPI_LICENCIAS: 'feather icon-award',
    PLT_ADM_KPI_TICKETS: 'feather icon-life-buoy',
    PLT_ADM_KPI_APLICACIONES: 'feather icon-grid',
    PLT_ADM_MODULOS: 'feather icon-layers',
    PLT_ADM_CHRT_SESIONES: 'feather icon-trending-up',
    PLT_ADM_CHRT_TICKETS: 'feather icon-pie-chart',
    PLT_ADM_CHRT_PAGOS: 'feather icon-credit-card',
    PLT_ADM_TAB_SUSCRIPTORES: 'feather icon-briefcase',
    PLT_ADM_KPI_BD: 'feather icon-server',
    PLT_ADM_KPI_RAPIDEZ: 'feather icon-zap',
    PLT_ADM_KPI_MEMORIA: 'feather icon-cpu',
    PLT_ADM_KPI_LOGS: 'feather icon-file-text',
    PLT_ADM_TAB_TIEMPOS: 'feather icon-clock',
    PLT_ADM_CHRT_LOGS: 'feather icon-bar-chart-2',
    PLT_ADM_TAB_VOLUMEN: 'feather icon-box',
};

/** Widgets de la pestaña «Sistema» (los demás leen «Principal»). */
export const CODIGOS_SISTEMA: ReadonlySet<string> = new Set([
    'PLT_ADM_KPI_BD', 'PLT_ADM_KPI_RAPIDEZ', 'PLT_ADM_KPI_MEMORIA', 'PLT_ADM_KPI_LOGS', 'PLT_ADM_TAB_TIEMPOS', 'PLT_ADM_CHRT_LOGS', 'PLT_ADM_TAB_VOLUMEN',
]);

/** Canal de una sesión. */
export const NOMBRE_CANAL_CONSOLA: Readonly<Record<string, string>> = {
    computador: 'COMMON.COMPUTER',
    tableta: 'COMMON.TABLET',
    telefono: 'COMMON.PHONE',
    otro: 'COMMON.OTHER_DEVICE',
};

/** Número con separador de miles del idioma, o «—» sin dato (regla 12). */
export function numeroConsola(v: number | null | undefined, decimales = 0): string {
    if (v === null || v === undefined || !Number.isFinite(v)) return '—';
    const idioma = (localStorage.getItem('lang') || 'es').startsWith('en') ? 'en-US' : 'es-CO';
    return v.toLocaleString(idioma, { maximumFractionDigits: decimales, minimumFractionDigits: decimales });
}

/** dd/mm/aaaa (UTC) de una fecha ISO, o «—». */
export function fechaConsola(iso: string | null | undefined): string {
    const t = Date.parse(iso || '');
    if (!Number.isFinite(t)) return '—';
    const d = new Date(t);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

@Directive()
export abstract class ConsolaWidgetBase implements OnInit, OnDestroy {
    @Input() data: any;
    @Input() widgetId = '';
    @Input() widgetConfig: any;
    @Input() isEnfoque = false;

    public vista: VistaConsola | null = null;
    public error: string | null = null;
    public cargando = true;
    private sub?: Subscription;

    constructor(protected tablero: TableroConsolaService, protected enfoqueService: EnfoqueWidgetService, protected cdr: ChangeDetectorRef) { }

    get codigo(): string {
        return String(this.widgetId || this.widgetConfig?.type || this.widgetConfig?.codigoWidget || this.data?.codigoWidget || '');
    }
    get enfoque(): boolean {
        return this.isEnfoque || !!this.data?.enfoque;
    }
    get titulo(): string {
        return TITULO_WIDGET_CONSOLA[this.codigo] || 'STARTER.PLATFORM_ADMINISTRATION';
    }
    get icono(): string {
        return ICONO_WIDGET_CONSOLA[this.codigo] || 'feather icon-activity';
    }
    get esSistema(): boolean {
        return CODIGOS_SISTEMA.has(this.codigo);
    }
    get origen(): OrigenDato | null {
        if (!this.vista) return null;
        const llave = this.esSistema ? 'STARTER.WIDGETS_CONSOLA.PLATFORM_API_UPDATED_EVERY_30_S' : 'STARTER.WIDGETS_CONSOLA.PLATFORM_DATABASE_UPDATED_EVERY_60_S';
        return { fuente: traducir(llave), simulado: false, generadoEn: this.vista.generado };
    }

    ngOnInit(): void {
        const fuente: Observable<EstadoVistaConsola<VistaConsola>> = this.esSistema ? this.tablero.sistema$ : this.tablero.principal$;
        this.sub = fuente.subscribe((e) => {
            this.error = e.datos ? null : e.error;
            this.vista = e.datos;
            this.cargando = false;
            if (e.datos) this.alRecibir(e.datos);
            this.cdr.detectChanges();
        });
    }

    ngOnDestroy(): void {
        this.sub?.unsubscribe();
    }

    /** Toma la parte de la vista que muestra el widget. */
    protected abstract alRecibir(vista: VistaConsola): void;

    protected get principal(): VistaPrincipalConsola | null {
        return this.vista && !this.esSistema ? (this.vista as VistaPrincipalConsola) : null;
    }
    protected get sistema(): VistaSistemaConsola | null {
        return this.vista && this.esSistema ? (this.vista as VistaSistemaConsola) : null;
    }

    public alternarEnfoque(): void {
        if (this.enfoque) this.enfoqueService.cerrarModoEnfoque();
        else this.enfoqueService.abrirModoEnfoque(this.codigo, { enfoque: true, codigoWidget: this.codigo });
    }

    /** Clase de color del semáforo (las del tema). */
    protected claseDe(s: SemaforoConsola): string {
        return s ? `sem-${s}` : '';
    }
}
