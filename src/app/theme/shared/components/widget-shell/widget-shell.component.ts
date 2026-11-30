import { TranslateModule } from '@ngx-translate/core';
import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EmbebidoService } from '../../service/embebido.service';
import { OrigenDato, OrigenDatoTclComponent } from '../origen-dato/origen-dato.component';

@Component({
    selector: 'app-widget-shell',
    imports: [TranslateModule, CommonModule, OrigenDatoTclComponent],
    templateUrl: './widget-shell.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./widget-shell.component.scss']
})
export class WidgetShellComponent {
    // Textos principales
    @Input() titulo: string = '';
    @Input() subtitulo: string = '';
    @Input() icono: string = '';
    @Input() tituloFooter?: string = '';
    @Input() isEnfoque: boolean = false;
    @Input() lienzo: boolean = false;
    @Input() lienzoAuto: boolean = false;
    @Input() origen: OrigenDato | null | undefined = null;

    @Output() clickEnfoque = new EventEmitter<void>();

    private readonly embebido = inject(EmbebidoService);

    /** CC-334 (usuario 2026-11-29): en el teléfono el pie de origen va dentro del scroll de la vista ampliada (no le quita alto al contenido). */
    get pieEnScroll(): boolean {
        return this.isEnfoque && this.embebido.esTelefono;
    }

    maximizarWidget() {
        this.clickEnfoque.emit();
    }
}
