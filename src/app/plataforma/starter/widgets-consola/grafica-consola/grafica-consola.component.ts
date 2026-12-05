/*
    Author: German Valencia
    Smart Widget PLT_ADM_CHRT_* · Gráficas del tablero de la consola (CC-351), según el código del widget:
      - PLT_ADM_CHRT_SESIONES: inicios de sesión por día (30 días), apilados por canal.
      - PLT_ADM_CHRT_TICKETS:  tickets por estado (dona).
      - PLT_ADM_CHRT_PAGOS:    pagos recibidos por mes (12 meses).
      - PLT_ADM_CHRT_LOGS:     registros de actividad por día (7 días).
    Dibuja con el ayudante de gráficas del núcleo (colores y tema de la aplicación).
*/
import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { Chart } from 'chart.js';
import { PorttosChartHelper } from 'src/app/theme/shared/_helpers/chart.helper';
import { WidgetShellComponent } from 'src/app/theme/shared/components/widget-shell/widget-shell.component';
import { traducir } from 'src/app/theme/shared/i18n/traducir';
import { EnfoqueWidgetService } from 'src/app/theme/shared/service/tableros/enfoque-widget.service';
import { CanalSesion, TableroConsolaService } from 'src/app/theme/shared/service/tableros/tablero-consola.service';
import { ConsolaWidgetBase, NOMBRE_CANAL_CONSOLA } from '../consola-widget.base';
import { EstadoConsolaComponent } from '../estado-consola/estado-consola.component';

type TipoGrafica = 'barras' | 'dona';

const SUBTITULO: Readonly<Record<string, string>> = {
    PLT_ADM_CHRT_SESIONES: 'COMMON.LAST_30_DAYS_BY_CHANNEL',
    PLT_ADM_CHRT_TICKETS: 'STARTER.WIDGETS_CONSOLA.GRAFICA_CONSOLA.ALL_SUPPORT_TICKETS',
    PLT_ADM_CHRT_PAGOS: 'STARTER.WIDGETS_CONSOLA.GRAFICA_CONSOLA.LAST_12_MONTHS',
    PLT_ADM_CHRT_LOGS: 'COMMON.LAST_7_DAYS',
};

/** dd/mm de un día AAAA-MM-DD. */
const diaCorto = (d: string): string => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
/** Mes corto del idioma (ago 2026) de un AAAA-MM. */
const mesCorto = (m: string): string => {
    const idioma = (localStorage.getItem('lang') || 'es').startsWith('en') ? 'en-US' : 'es-CO';
    const f = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1, 1));
    return f.toLocaleDateString(idioma, { month: 'short', year: 'numeric', timeZone: 'UTC' });
};

@Component({
    selector: 'app-grafica-consola',
    imports: [TranslateModule, WidgetShellComponent, EstadoConsolaComponent],
    templateUrl: './grafica-consola.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './grafica-consola.component.scss'
})
export class GraficaConsolaComponent extends ConsolaWidgetBase implements AfterViewInit, OnDestroy {
    @ViewChild('lienzo') lienzo?: ElementRef<HTMLCanvasElement>;

    public vacio = true;
    private tipo: TipoGrafica = 'barras';
    private labels: string[] = [];
    private datasets: Array<{ label: string; data: number[]; color?: string }> = [];
    private valores: number[] = [];
    private unidad = '';
    private chart?: Chart;
    private vistaLista = false;

    constructor(tablero: TableroConsolaService, enfoqueService: EnfoqueWidgetService, cdr: ChangeDetectorRef) {
        super(tablero, enfoqueService, cdr);
    }

    get subtitulo(): string {
        return SUBTITULO[this.codigo] || '';
    }

    ngAfterViewInit(): void {
        this.vistaLista = true;
        this.dibujar();
    }

    override ngOnDestroy(): void {
        super.ngOnDestroy();
        this.chart?.destroy();
    }

    protected alRecibir(): void {
        const p = this.principal;
        const s = this.sistema;
        this.tipo = 'barras';
        this.unidad = '';
        this.valores = [];
        switch (this.codigo) {
            case 'PLT_ADM_CHRT_SESIONES': {
                const v = p?.sesionesPorDia;
                this.labels = (v?.dias || []).map(diaCorto);
                const canales = Object.keys(NOMBRE_CANAL_CONSOLA) as CanalSesion[];
                this.datasets = v ? canales
                    .filter((c) => (v.series[c] || []).some((x) => x > 0))
                    .map((c) => ({ label: traducir(NOMBRE_CANAL_CONSOLA[c]), data: v.series[c] })) : [];
                this.vacio = !this.datasets.length;
                break;
            }
            case 'PLT_ADM_CHRT_TICKETS': {
                const t = p?.ticketsPorEstado || [];
                this.tipo = 'dona';
                this.labels = t.map((x) => x.estado || '—');
                this.valores = t.map((x) => x.n);
                this.vacio = !this.valores.some((x) => x > 0);
                break;
            }
            case 'PLT_ADM_CHRT_PAGOS': {
                const v = p?.pagosPorMes;
                this.labels = (v?.meses || []).map(mesCorto);
                this.datasets = v ? [{ label: traducir('STARTER.WIDGETS_CONSOLA.GRAFICA_CONSOLA.AMOUNT_PAID'), data: v.montos }] : [];
                this.vacio = !v || !v.montos.some((x) => x > 0);
                break;
            }
            case 'PLT_ADM_CHRT_LOGS': {
                const v = s?.logsPorDia;
                this.labels = (v?.dias || []).map(diaCorto);
                this.datasets = v ? [{ label: traducir('STARTER.WIDGETS_CONSOLA.GRAFICA_CONSOLA.ACTIVITY_RECORDS'), data: v.n }] : [];
                this.vacio = !v || !v.n.some((x) => x > 0);
                break;
            }
            default:
                this.vacio = true;
        }
        // El lienzo aparece cuando hay datos: se dibuja después de que Angular lo pinta
        setTimeout(() => this.dibujar());
    }

    private dibujar(): void {
        if (!this.vistaLista || this.vacio || !this.lienzo) return;
        // Si el lienzo se volvió a crear (pasó por «sin datos»), la gráfica vieja no sirve
        if (this.chart && this.chart.canvas !== this.lienzo.nativeElement) {
            this.chart.destroy();
            this.chart = undefined;
        }
        if (this.tipo === 'dona') {
            this.chart = PorttosChartHelper.renderizarDona(this.lienzo, this.chart, this.labels, this.valores, this.unidad);
        } else {
            this.chart = PorttosChartHelper.renderizarBarras(this.lienzo, this.chart, {
                labels: this.labels, datasets: this.datasets, unidad: this.unidad, apilado: this.datasets.length > 1,
                mostrarLeyenda: this.datasets.length > 1, isEnfoque: this.enfoque,
            });
        }
    }
}
