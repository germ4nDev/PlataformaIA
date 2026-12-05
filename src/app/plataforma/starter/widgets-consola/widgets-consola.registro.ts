/*
    Author: German Valencia
    Registro de los widgets del tablero de administración de la consola (CC-351). Se lo pasa la página de inicio (/starter/home) al
    selector de widgets ([registro]). Tamaños por defecto = migración 077.
*/
import { IWidgetRegistryDef } from '../home/widget-registry';
import { KpiConsolaComponent } from './kpi-consola/kpi-consola.component';
import { GraficaConsolaComponent } from './grafica-consola/grafica-consola.component';
import { TablaConsolaComponent } from './tabla-consola/tabla-consola.component';
import { ModulosConsolaComponent } from './modulos-consola/modulos-consola.component';

export const WIDGETS_CONSOLA: { [key: string]: IWidgetRegistryDef } = {
    // «Principal»
    PLT_ADM_KPI_SUSCRIPTORES: { componente: KpiConsolaComponent, defaultCols: 2, defaultRows: 2 },
    PLT_ADM_KPI_USUARIOS: { componente: KpiConsolaComponent, defaultCols: 2, defaultRows: 2 },
    PLT_ADM_KPI_SESIONES: { componente: KpiConsolaComponent, defaultCols: 2, defaultRows: 2 },
    PLT_ADM_KPI_LICENCIAS: { componente: KpiConsolaComponent, defaultCols: 2, defaultRows: 2 },
    PLT_ADM_KPI_TICKETS: { componente: KpiConsolaComponent, defaultCols: 2, defaultRows: 2 },
    PLT_ADM_KPI_APLICACIONES: { componente: KpiConsolaComponent, defaultCols: 2, defaultRows: 2 },
    PLT_ADM_MODULOS: { componente: ModulosConsolaComponent, defaultCols: 12, defaultRows: 4 },
    PLT_ADM_CHRT_SESIONES: { componente: GraficaConsolaComponent, defaultCols: 7, defaultRows: 3 },
    PLT_ADM_CHRT_TICKETS: { componente: GraficaConsolaComponent, defaultCols: 5, defaultRows: 3 },
    PLT_ADM_CHRT_PAGOS: { componente: GraficaConsolaComponent, defaultCols: 6, defaultRows: 3 },
    PLT_ADM_TAB_SUSCRIPTORES: { componente: TablaConsolaComponent, defaultCols: 6, defaultRows: 3 },
    // «Sistema»
    PLT_ADM_KPI_BD: { componente: KpiConsolaComponent, defaultCols: 3, defaultRows: 2 },
    PLT_ADM_KPI_RAPIDEZ: { componente: KpiConsolaComponent, defaultCols: 3, defaultRows: 2 },
    PLT_ADM_KPI_MEMORIA: { componente: KpiConsolaComponent, defaultCols: 3, defaultRows: 2 },
    PLT_ADM_KPI_LOGS: { componente: KpiConsolaComponent, defaultCols: 3, defaultRows: 2 },
    PLT_ADM_TAB_TIEMPOS: { componente: TablaConsolaComponent, defaultCols: 12, defaultRows: 4 },
    PLT_ADM_CHRT_LOGS: { componente: GraficaConsolaComponent, defaultCols: 6, defaultRows: 3 },
    PLT_ADM_TAB_VOLUMEN: { componente: TablaConsolaComponent, defaultCols: 6, defaultRows: 3 },
};
