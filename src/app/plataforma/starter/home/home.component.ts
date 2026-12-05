/*
    Author: German Valencia
    Pantalla de inicio de la consola de la Plataforma (/starter/home): tablero de administración con las pestañas «Principal» y «Sistema»
    (TAB_PLAT_*, migración 077) y los widgets de la consola (PLT_ADM_*, registro WIDGETS_CONSOLA).
    CC-351 (usuario, 2026-12-04: «construir el tablero de administración de la plataforma con los módulos… es muy importante»): antes la
    carga estaba apagada y la página salía vacía. La lógica del tablero vive en la pieza común app-tablero-administracion (la misma de la
    administración de Porttos, regla 10); respaldo de la versión anterior en _respaldos/2026-12-04_rapidez-tablero/home.
*/
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PestanaTablero, TableroAdministracionComponent } from '../tablero-administracion/tablero-administracion.component';
import { WIDGETS_CONSOLA } from '../widgets-consola/widgets-consola.registro';

@Component({
    selector: 'app-home',
    imports: [TableroAdministracionComponent],
    templateUrl: './home.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './home.component.scss'
})
export class HomeComponent {
    public readonly pestanas: PestanaTablero[] = [
        { codigo: 'TAB_PLAT_PRINCIPAL', llave: 'COMMON.MAIN', icono: 'feather icon-bar-chart-2' },
        { codigo: 'TAB_PLAT_SISTEMA', llave: 'COMMON.SYSTEM', icono: 'feather icon-settings' },
    ];
    public readonly registro = WIDGETS_CONSOLA;
}
