/*
    Author: German Valencia
    Pattern: PLATAFORMA Component - Campos del ticket (CC-337)
    Description: Una sola pieza con los campos que escribe quien reporta: aplicación, suite y módulo, asunto, descripción, clase,
      prioridad y captura. La usan la gestión de tickets de la administración (modo 'admin') y el panel «Enviar ticket» del menú del
      perfil (modo 'usuario'), así el formulario no se duplica (regla 10).
      - Se mete en el ngForm del padre (viewProviders ControlContainer): el padre valida y lee form.value como siempre.
      - 'admin': elige aplicación, suite y módulo (en cascada).
      - 'usuario': la aplicación es la de la sesión (si no hay, la elige); elige el módulo y la suite sale del módulo.
      - Prioridad y captura se escriben en el registro (prioridad, colorPrioridad, capturaTicket).
*/
import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, Input, OnDestroy, OnInit } from '@angular/core';
import { ControlContainer, FormsModule, NgForm } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { PTLTicketAPModel } from 'src/app/theme/shared/_helpers/models/PTLTicketAP.model';
import { PTLAplicacionModel } from 'src/app/theme/shared/_helpers/models/PTLAplicacion.model';
import { PTLSuiteAPModel } from 'src/app/theme/shared/_helpers/models/PTLSuiteAP.model';
import { PTLModuloAP } from 'src/app/theme/shared/_helpers/models/PTLModuloAP.model';
import { PTLClaseTicketModel } from 'src/app/theme/shared/_helpers/models/PTLClaseTicket.model';
import {
    LocalStorageService,
    PtlAplicacionesService,
    PtlmodulosApService,
    PtlSuitesAPService,
    SwalAlertService,
    UploadFilesService
} from 'src/app/theme/shared/service';
import { PtlclasesticketService } from 'src/app/theme/shared/service/ptlclases-ticket.service';
import { TextEditorComponent } from 'src/app/theme/shared/components/text-editor/text-editor.component';
import { traducir } from 'src/app/theme/shared/i18n/traducir';

export type ModoCamposTicket = 'admin' | 'usuario';

/** Prioridades del ticket: el valor es el que guarda la administración desde siempre; la etiqueta, una llave. */
export const PRIORIDADES_TICKET = [
    { prioridad: 'Mejora', color: '#2738F5', llave: 'TICKETS.CAMPOS_TICKET.IMPROVEMENT' },
    { prioridad: 'Baja', color: '#009900', llave: 'TICKETS.CAMPOS_TICKET.LOW' },
    { prioridad: 'Media', color: '#e6e600', llave: 'TICKETS.CAMPOS_TICKET.MEDIUM' },
    { prioridad: 'Alta', color: '#ff9933', llave: 'TICKETS.CAMPOS_TICKET.HIGH' },
    { prioridad: 'Urgente', color: '#ff0000', llave: 'TICKETS.CAMPOS_TICKET.URGENT' }
];

@Component({
    selector: 'app-campos-ticket',
    imports: [CommonModule, FormsModule, TranslateModule, TextEditorComponent],
    templateUrl: './campos-ticket.component.html',
    styleUrl: './campos-ticket.component.scss',
    changeDetection: ChangeDetectionStrategy.Eager,
    viewProviders: [{ provide: ControlContainer, useExisting: NgForm }]
})
export class CamposTicketComponent implements OnInit, OnDestroy {
    /** El API guarda la prioridad en mayúsculas (MEDIA); la lista usa «Media»: se iguala al valor de la lista sin importar mayúsculas. */
    @Input() set registro(valor: PTLTicketAPModel) {
        this._registro = valor || new PTLTicketAPModel();
        const p = PRIORIDADES_TICKET.find((x) => x.prioridad.toUpperCase() === String(this._registro.prioridad || '').toUpperCase());
        if (p) this._registro.prioridad = p.prioridad;
    }
    get registro(): PTLTicketAPModel {
        return this._registro;
    }
    private _registro: PTLTicketAPModel = new PTLTicketAPModel();
    @Input() modo: ModoCamposTicket = 'admin';
    @Input() isSubmit = false;

    aplicaciones: PTLAplicacionModel[] = [];
    private todasSuites: PTLSuiteAPModel[] = [];
    private todosModulos: PTLModuloAP[] = [];
    clasesTicket: PTLClaseTicketModel[] = [];
    readonly prioridades = PRIORIDADES_TICKET;
    readonly tipoEditorTexto = 'basica';
    /** Vista previa local de la imagen elegida (antes de que el API devuelva el nombre). */
    vistaLocal: string | null = null;
    subiendo = false;
    private subs: Subscription[] = [];

    constructor(
        private _aplicacionesService: PtlAplicacionesService,
        private _suitesService: PtlSuitesAPService,
        private _modulosService: PtlmodulosApService,
        private _clasesTicketService: PtlclasesticketService,
        private _uploadService: UploadFilesService,
        private _localStorageService: LocalStorageService,
        private _swalAlertService: SwalAlertService
    ) {}

    ngOnInit(): void {
        this.aplicacionFija = this.modo === 'usuario' && !!this.registro?.codigoAplicacion;
        if (this.muestraAplicacion) {
            this.subs.push(this._aplicacionesService.getAplicaciones().subscribe({
                next: (resp: any) => (this.aplicaciones = resp?.ok ? resp.aplicaciones || [] : []),
                error: () => (this.aplicaciones = [])
            }));
        }
        this.subs.push(this._suitesService.geSuitesAP().subscribe({
            next: (resp: any) => (this.todasSuites = resp?.ok ? resp.suites || [] : []),
            error: () => (this.todasSuites = [])
        }));
        this.subs.push(this._modulosService.getRegistros().subscribe({
            next: (resp: any) => {
                this.todosModulos = resp?.ok ? (resp.modulos || []).filter((m: PTLModuloAP) => m.hijos == true) : [];
                this.ajustarModuloUsuario();
            },
            error: () => (this.todosModulos = [])
        }));
        this.subs.push(this._clasesTicketService.getRegistros().subscribe({
            next: (resp: any) => (this.clasesTicket = resp?.ok ? resp.clasesTicket || [] : []),
            error: () => (this.clasesTicket = [])
        }));
    }

    ngOnDestroy(): void {
        this.subs.forEach((s) => s.unsubscribe());
    }

    /** En 'usuario' la aplicación se elige solo si la sesión no trae una. */
    private aplicacionFija = false;
    get muestraAplicacion(): boolean {
        return this.modo === 'admin' || !this.aplicacionFija;
    }

    get suites(): PTLSuiteAPModel[] {
        const app = this.registro?.codigoAplicacion;
        return app ? this.todasSuites.filter((s) => s.codigoAplicacion == app) : this.todasSuites;
    }

    get modulos(): PTLModuloAP[] {
        const app = this.registro?.codigoAplicacion;
        const suite = this.registro?.codigoSuite;
        if (this.modo === 'admin') {
            return suite ? this.todosModulos.filter((m) => m.codigoSuite == suite) : this.todosModulos;
        }
        return app ? this.todosModulos.filter((m) => m.codigoAplicacion == app) : this.todosModulos;
    }

    onAplicacionChange(): void {
        this.registro.codigoSuite = '';
        this.registro.codigoModulo = '';
    }

    onSuiteChange(): void {
        this.registro.codigoModulo = '';
    }

    /** En 'usuario' la suite sale del módulo elegido. */
    onModuloChange(): void {
        if (this.modo !== 'usuario') return;
        const mod = this.todosModulos.find((m) => m.codigoModulo == this.registro.codigoModulo);
        this.registro.codigoSuite = mod?.codigoSuite || '';
    }

    /** Si el módulo de la sesión no es de la lista (p. ej. una pestaña), se deja vacío para que el usuario lo elija. */
    private ajustarModuloUsuario(): void {
        if (this.modo !== 'usuario' || !this.registro?.codigoModulo) return;
        if (!this.modulos.some((m) => m.codigoModulo == this.registro.codigoModulo)) this.registro.codigoModulo = '';
        this.onModuloChange();
    }

    onPrioridadChange(): void {
        const p = this.prioridades.find((x) => x.prioridad == this.registro.prioridad);
        this.registro.colorPrioridad = p?.color;
    }

    actualizarDescripcion(contenido: string): void {
        this.registro.descripcionTicket = contenido;
    }

    get vistaCaptura(): string | null {
        if (this.vistaLocal) return this.vistaLocal;
        const nombre = this.registro?.capturaTicket;
        if (!nombre || nombre === 'no-imagen.png') return null;
        return this._uploadService.getFilePath('0', 'tickets', nombre);
    }

    onArchivo(event: Event): void {
        const input = event.target as HTMLInputElement;
        const file = input?.files?.[0];
        if (!file) return;
        const lector = new FileReader();
        lector.onload = (e) => (this.vistaLocal = (e.target?.result as string) || null);
        lector.readAsDataURL(file);
        const objUpload = {
            // Cierre CC-337: en modo 'usuario' puede no haber aplicación en la sesión (se elige en el selector).
            susc: this._localStorageService.getAplicaicionLocalStorage()?.nombreAplicacion || '',
            aplicacion: '0',
            tipo: 'tickets'
        };
        this.subiendo = true;
        this.subs.push(this._uploadService.uploadUserPhoto(file, objUpload as any).subscribe({
            next: (path: any) => {
                this.registro.capturaTicket = path?.nombreArchivo || 'no-imagen.png';
                this.subiendo = false;
            },
            error: () => {
                this.subiendo = false;
                this.vistaLocal = null;
                this.registro.capturaTicket = 'no-imagen.png';
                this._swalAlertService.getAlertError(traducir('COMMON.ERROR_UPLOADING_IMAGE'));
            }
        }));
    }

    quitarCaptura(): void {
        this.vistaLocal = null;
        this.registro.capturaTicket = 'no-imagen.png';
    }
}
