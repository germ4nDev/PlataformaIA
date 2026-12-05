/*
    Author: German Valencia
    Smart Widget PLT_ADM_TAB_* · Tablas del tablero de la consola (CC-351), según el código del widget:
      - PLT_ADM_TAB_SUSCRIPTORES: cada suscriptor con usuarios, licencias activas y próximo pago (lo más cercano primero, con semáforo).
      - PLT_ADM_TAB_TIEMPOS:      cada ruta del API con llamadas, p50, p95 y máximo (lo más lento primero; regla 31).
      - PLT_ADM_TAB_VOLUMEN:      filas de las tablas de la Plataforma.
    Ampliada: búsqueda.
*/
import { ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { WidgetShellComponent } from 'src/app/theme/shared/components/widget-shell/widget-shell.component';
import { traducir } from 'src/app/theme/shared/i18n/traducir';
import { EnfoqueWidgetService } from 'src/app/theme/shared/service/tableros/enfoque-widget.service';
import { SemaforoConsola, TableroConsolaService } from 'src/app/theme/shared/service/tableros/tablero-consola.service';
import { ConsolaWidgetBase, fechaConsola, numeroConsola } from '../consola-widget.base';
import { EstadoConsolaComponent } from '../estado-consola/estado-consola.component';

interface ColumnaConsola { campo: string; titulo: string; numero?: boolean }
type FilaConsola = Record<string, string> & { _semaforo?: string };

const COLUMNAS: Readonly<Record<string, ColumnaConsola[]>> = {
    PLT_ADM_TAB_SUSCRIPTORES: [
        { campo: 'nombre', titulo: 'COMMON.SUBSCRIBER' },
        { campo: 'usuarios', titulo: 'COMMON.USERS', numero: true },
        { campo: 'licencias', titulo: 'STARTER.WIDGETS_CONSOLA.TABLA_CONSOLA.LICENSES', numero: true },
        { campo: 'proximoPago', titulo: 'STARTER.WIDGETS_CONSOLA.TABLA_CONSOLA.NEXT_PAYMENT' },
        { campo: 'estado', titulo: 'COMMON.STATUS' },
    ],
    PLT_ADM_TAB_TIEMPOS: [
        { campo: 'ruta', titulo: 'COMMON.ROUTE' },
        { campo: 'n', titulo: 'COMMON.CALLS', numero: true },
        { campo: 'p50', titulo: 'STARTER.WIDGETS_CONSOLA.TABLA_CONSOLA.P50_MS', numero: true },
        { campo: 'p95', titulo: 'STARTER.WIDGETS_CONSOLA.TABLA_CONSOLA.P95_MS', numero: true },
        { campo: 'max', titulo: 'STARTER.WIDGETS_CONSOLA.TABLA_CONSOLA.MAXIMUM_MS', numero: true },
        { campo: 'estado', titulo: 'COMMON.STATUS' },
    ],
    PLT_ADM_TAB_VOLUMEN: [
        { campo: 'tabla', titulo: 'COMMON.TABLE' },
        { campo: 'filas', titulo: 'COMMON.ROWS', numero: true },
    ],
};

const ESTADO_PAGO: Readonly<Record<string, string>> = {
    verde: 'COMMON.UP_TO_DATE',
    amarillo: 'STARTER.WIDGETS_CONSOLA.TABLA_CONSOLA.PAYMENT_DUE_SOON',
    rojo: 'STARTER.WIDGETS_CONSOLA.TABLA_CONSOLA.PAYMENT_OVERDUE',
    gris: 'COMMON.INACTIVE',
};
const ESTADO_RUTA: Readonly<Record<string, string>> = {
    verde: 'STARTER.WIDGETS_CONSOLA.TABLA_CONSOLA.FAST',
    amarillo: 'COMMON.WATCH',
    rojo: 'STARTER.WIDGETS_CONSOLA.TABLA_CONSOLA.SLOW',
};
const textoEstado = (mapa: Readonly<Record<string, string>>, s: SemaforoConsola): string => traducir(s && mapa[s] ? mapa[s] : 'COMMON.NO_DATA');

@Component({
    selector: 'app-tabla-consola',
    imports: [CommonModule, FormsModule, TranslateModule, WidgetShellComponent, EstadoConsolaComponent],
    templateUrl: './tabla-consola.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './tabla-consola.component.scss'
})
export class TablaConsolaComponent extends ConsolaWidgetBase {
    public filas: FilaConsola[] = [];
    public busqueda = '';

    constructor(tablero: TableroConsolaService, enfoqueService: EnfoqueWidgetService, cdr: ChangeDetectorRef) {
        super(tablero, enfoqueService, cdr);
    }

    get columnas(): ColumnaConsola[] {
        return COLUMNAS[this.codigo] || [];
    }
    get mensajeVacio(): string {
        return this.codigo === 'PLT_ADM_TAB_TIEMPOS' ? 'STARTER.WIDGETS_CONSOLA.TABLA_CONSOLA.NO_ROUTES_MEASURED_YET' : 'COMMON.NO_DATA';
    }
    get filasVisibles(): FilaConsola[] {
        const q = this.busqueda.trim().toLowerCase();
        if (!q) return this.filas;
        return this.filas.filter((f) => this.columnas.some((c) => String(f[c.campo] ?? '').toLowerCase().includes(q)));
    }

    protected alRecibir(): void {
        const n = numeroConsola;
        switch (this.codigo) {
            case 'PLT_ADM_TAB_SUSCRIPTORES':
                this.filas = (this.principal?.suscriptores || []).map((s) => ({
                    nombre: s.nombre, usuarios: n(s.usuarios), licencias: n(s.licencias), proximoPago: fechaConsola(s.proximoPago),
                    estado: textoEstado(ESTADO_PAGO, s.semaforo), _semaforo: s.semaforo || '',
                }));
                break;
            case 'PLT_ADM_TAB_TIEMPOS':
                this.filas = (this.sistema?.tiempos || []).map((t) => ({
                    ruta: t.ruta, n: n(t.n), p50: n(t.p50), p95: n(t.p95), max: n(t.max),
                    estado: textoEstado(ESTADO_RUTA, t.semaforo), _semaforo: t.semaforo || '',
                }));
                break;
            case 'PLT_ADM_TAB_VOLUMEN':
                this.filas = (this.sistema?.tablas || []).map((t) => ({ tabla: t.tabla, filas: n(t.filas) }));
                break;
            default:
                this.filas = [];
        }
    }
}
