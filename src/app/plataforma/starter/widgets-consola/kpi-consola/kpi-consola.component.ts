/*
    Author: German Valencia
    Smart Widget PLT_ADM_KPI_* · KPIs del tablero de la consola (CC-351), según el código del widget:
      «Principal»: suscriptores, usuarios, sesiones, licencias, tickets y aplicaciones activos.
      «Sistema»:   base de datos (latido), rutas lentas (regla 31), memoria del API y registros de 7 días.
    Ampliado: qué mide, umbrales y desglose. Sin dato = «—» (regla 12).
*/
import { ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { KpiShellComponent } from 'src/app/theme/shared/components/kpi-shell/kpi-shell.component';
import { WidgetShellComponent } from 'src/app/theme/shared/components/widget-shell/widget-shell.component';
import { traducir } from 'src/app/theme/shared/i18n/traducir';
import { EnfoqueWidgetService } from 'src/app/theme/shared/service/tableros/enfoque-widget.service';
import { SemaforoConsola, TableroConsolaService } from 'src/app/theme/shared/service/tableros/tablero-consola.service';
import { ConsolaWidgetBase, numeroConsola } from '../consola-widget.base';
import { EstadoConsolaComponent } from '../estado-consola/estado-consola.component';

interface LineaDesglose { etiqueta: string; valor: string; semaforo?: SemaforoConsola }

const DEFINICION: Readonly<Record<string, string>> = {
    PLT_ADM_KPI_SUSCRIPTORES: 'STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.SUBSCRIBERS_WITH_ACTIVE_ACCOUNT',
    PLT_ADM_KPI_USUARIOS: 'STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.ACTIVE_PLATFORM_USERS_AND_ONLINE',
    PLT_ADM_KPI_SESIONES: 'STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.SESSIONS_OPEN_RIGHT_NOW',
    PLT_ADM_KPI_LICENCIAS: 'STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.ACTIVE_LICENSES_PACKAGES_PER_SUBSCRIBER',
    PLT_ADM_KPI_TICKETS: 'STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.SUPPORT_TICKETS_NOT_YET_CLOSED',
    PLT_ADM_KPI_APLICACIONES: 'STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.ACTIVE_APPLICATIONS_IN_ECOSYSTEM',
    PLT_ADM_KPI_BD: 'STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.DATABASE_HEARTBEAT_MINIMAL_QUERY',
    PLT_ADM_KPI_RAPIDEZ: 'STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.API_ROUTES_WHOSE_P95_IS',
    PLT_ADM_KPI_MEMORIA: 'STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.MEMORY_USED_BY_API_PROCESS',
    PLT_ADM_KPI_LOGS: 'STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.ACTIVITY_RECORDS_WRITTEN_BY_APPLICATIONS',
};

const UMBRALES: Readonly<Record<string, string>> = {
    PLT_ADM_KPI_LICENCIAS: 'STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.GREEN_NO_PAYMENT_OVERDUE_OR',
    PLT_ADM_KPI_TICKETS: 'STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.GREEN_NONE_OPEN_AMBER_1',
    PLT_ADM_KPI_BD: 'STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.GREEN_UNDER_200_MS_AMBER',
    PLT_ADM_KPI_RAPIDEZ: 'STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.GREEN_NO_SLOW_ROUTE_RED',
};

@Component({
    selector: 'app-kpi-consola',
    imports: [CommonModule, TranslateModule, KpiShellComponent, WidgetShellComponent, EstadoConsolaComponent],
    templateUrl: './kpi-consola.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './kpi-consola.component.scss'
})
export class KpiConsolaComponent extends ConsolaWidgetBase {
    public valor = '—';
    public unidad = '';
    public lectura = '';
    public semaforo: SemaforoConsola = null;
    public desglose: LineaDesglose[] = [];

    constructor(tablero: TableroConsolaService, enfoqueService: EnfoqueWidgetService, cdr: ChangeDetectorRef) {
        super(tablero, enfoqueService, cdr);
    }

    get llaveDefinicion(): string {
        return DEFINICION[this.codigo] || 'COMMON.NO_DATA';
    }
    get llaveUmbrales(): string {
        return UMBRALES[this.codigo] || 'STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.INFORMATIONAL_NO_THRESHOLD';
    }
    get claseSemaforo(): string {
        return this.claseDe(this.semaforo);
    }
    get borde(): string {
        return this.semaforo === 'rojo' ? 'danger' : this.semaforo === 'amarillo' ? 'warning' : this.semaforo === 'verde' ? 'success' : 'info';
    }

    protected alRecibir(): void {
        this.unidad = '';
        this.semaforo = null;
        this.desglose = [];
        const p = this.principal?.kpis;
        const s = this.sistema;
        const n = numeroConsola;
        switch (this.codigo) {
            case 'PLT_ADM_KPI_SUSCRIPTORES':
                this.valor = n(p?.suscriptoresActivos);
                this.lectura = traducir('STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.OF_TOTAL', { total: n(p?.suscriptoresTotal) });
                break;
            case 'PLT_ADM_KPI_USUARIOS':
                this.valor = n(p?.usuariosActivos);
                this.lectura = traducir('STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.ONLINE_NOW', { n: n(p?.usuariosEnLinea) });
                break;
            case 'PLT_ADM_KPI_SESIONES':
                this.valor = n(p?.sesionesActivas);
                this.lectura = traducir('STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.SIGN_INS_TODAY', { n: n(p?.sesionesHoy) });
                break;
            case 'PLT_ADM_KPI_LICENCIAS': {
                this.valor = n(p?.licenciasActivas);
                const porVencer = p?.licenciasPorVencer ?? null;
                this.lectura = traducir('STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.WITH_PAYMENT_DUE_OR_OVERDUE', { n: n(porVencer) });
                const lista = (this.principal?.suscriptores || []).filter((x) => x.activo && (x.semaforo === 'rojo' || x.semaforo === 'amarillo'));
                this.semaforo = porVencer === null ? null : lista.some((x) => x.semaforo === 'rojo') ? 'rojo' : porVencer > 0 ? 'amarillo' : 'verde';
                this.desglose = lista.map((x) => ({
                    etiqueta: x.nombre,
                    valor: traducir('STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.DAYS_TO_PAYMENT', { n: n(x.diasParaPago) }),
                    semaforo: x.semaforo,
                }));
                break;
            }
            case 'PLT_ADM_KPI_TICKETS': {
                const abiertos = p?.ticketsAbiertos ?? null;
                this.valor = n(abiertos);
                this.lectura = traducir('STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.OF_TOTAL', { total: n(p?.ticketsTotal) });
                this.semaforo = abiertos === null ? null : abiertos === 0 ? 'verde' : abiertos < 10 ? 'amarillo' : 'rojo';
                this.desglose = (this.principal?.ticketsPorEstado || []).map((t) => ({ etiqueta: t.estado || '—', valor: n(t.n) }));
                break;
            }
            case 'PLT_ADM_KPI_APLICACIONES':
                this.valor = n(p?.aplicacionesActivas);
                this.lectura = traducir('STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.ACTIVE_MODULES', { n: n(p?.modulosActivos) });
                break;
            case 'PLT_ADM_KPI_BD': {
                const bd = s?.kpis.baseDatos ?? null;
                const ms = bd?.ms ?? null;
                this.valor = !bd ? '—' : bd.ok ? n(ms) : traducir('STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.NO_RESPONSE');
                this.unidad = bd?.ok ? 'ms' : '';
                this.lectura = traducir('STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.HEARTBEAT_EVERY_20_S');
                this.semaforo = !bd ? null : !bd.ok || (ms ?? 0) >= 1000 ? 'rojo' : (ms ?? 0) >= 200 ? 'amarillo' : 'verde';
                break;
            }
            case 'PLT_ADM_KPI_RAPIDEZ': {
                const lentas = s?.kpis.rutasLentas ?? null;
                this.valor = n(lentas);
                this.lectura = traducir('STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.ROUTES_MEASURED_WORST_P95', { n: n(s?.kpis.rutasMedidas), ms: n(s?.kpis.peorP95) });
                this.semaforo = lentas === null ? null : lentas > 0 ? 'rojo' : 'verde';
                this.desglose = (s?.tiempos || []).slice(0, 5).map((t) => ({ etiqueta: t.ruta, valor: `${n(t.p95)} ms`, semaforo: t.semaforo }));
                break;
            }
            case 'PLT_ADM_KPI_MEMORIA':
                this.valor = n(s?.kpis.memoriaMb);
                this.unidad = 'MB';
                this.lectura = traducir('STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.UP_FOR_HOURS', { h: n(s?.kpis.activoHoras, 1) });
                break;
            case 'PLT_ADM_KPI_LOGS':
                this.valor = n(s?.kpis.logs7d);
                this.lectura = traducir('STARTER.WIDGETS_CONSOLA.KPI_CONSOLA.LAST_7_DAYS_UTC');
                break;
            default:
                this.valor = '—';
                this.lectura = '';
        }
    }
}
