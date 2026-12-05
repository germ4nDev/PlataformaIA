/*
    Author: German Valencia
    Estado de un widget del tablero de la consola mientras carga, si falló o si no hay datos (CC-351). Regla 12: sin dato se dice.
*/
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';

@Component({
    selector: 'app-estado-consola',
    imports: [CommonModule, TranslateModule],
    templateUrl: './estado-consola.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './estado-consola.component.scss'
})
export class EstadoConsolaComponent {
    @Input() cargando = false;
    @Input() error: string | null = null;
    @Input() vacio = false;
    @Input() mensajeVacio = 'COMMON.NO_DATA';
    @Input() icono = 'feather icon-inbox';
}
