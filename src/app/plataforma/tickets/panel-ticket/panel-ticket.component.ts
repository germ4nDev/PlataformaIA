/*
    Author: German Valencia
    Pattern: PLATAFORMA Component - Panel «Enviar ticket» (CC-337)
    Description: Panel lateral con el formulario de nuevo ticket (los mismos campos de la administración: app-campos-ticket en modo
      'usuario'). Lo pinta una sola vez app.component y se abre con ContextoAyudaService.abrirTicket() desde el menú del perfil, en la
      web, la tableta y el teléfono embebido. Sin recargar la página (regla 28).
      Datos que se llenan solos: aplicación, suite y módulo de la sesión (el usuario cambia el módulo), canal (web | tableta | telefono)
      y el contexto de la pantalla (ruta, pestaña y puerto si la app lo cuenta, idioma, navegador). El remitente, el suscriptor y la
      empresa los pone el API desde la sesión. POST /api/tickets-ap/soporte (ACT_SOPORTE_TICKET_CREAR).
*/
import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { PTLTicketAPModel } from 'src/app/theme/shared/_helpers/models/PTLTicketAP.model';
import { LocalStorageService, PtllogActividadesService, SwalAlertService } from 'src/app/theme/shared/service';
import { PTLTicketsService } from 'src/app/theme/shared/service/ptltickets.service';
import { ContextoAyudaService } from 'src/app/theme/shared/service/contexto-ayuda.service';
import { traducir } from 'src/app/theme/shared/i18n/traducir';
import { CamposTicketComponent } from '../campos-ticket/campos-ticket.component';

@Component({
    selector: 'app-panel-ticket',
    imports: [CommonModule, FormsModule, TranslateModule, CamposTicketComponent],
    templateUrl: './panel-ticket.component.html',
    styleUrl: './panel-ticket.component.scss',
    changeDetection: ChangeDetectionStrategy.Eager
})
export class PanelTicketComponent implements OnInit, OnDestroy {
    abierto = false;
    enviando = false;
    isSubmit = false;
    registro: PTLTicketAPModel = new PTLTicketAPModel();
    private sub?: Subscription;

    constructor(
        private _contextoAyuda: ContextoAyudaService,
        private _ticketsService: PTLTicketsService,
        private _localStorageService: LocalStorageService,
        private _logActividadesService: PtllogActividadesService,
        private _swalAlertService: SwalAlertService
    ) {}

    ngOnInit(): void {
        this.sub = this._contextoAyuda.abrir$.subscribe(() => this.abrir());
    }

    ngOnDestroy(): void {
        this.sub?.unsubscribe();
        this.marcarBody(false);
    }

    @HostListener('document:keydown.escape')
    alEscape(): void {
        if (this.abierto && !this.enviando) this.cerrar();
    }

    abrir(): void {
        const app = this._localStorageService.getAplicaicionLocalStorage();
        const suite = this._localStorageService.getSuiteLocalStorage();
        const modulo = this._localStorageService.getModuloLocalStorage();
        this.registro = new PTLTicketAPModel();
        this.registro.codigoAplicacion = app?.codigoAplicacion || '';
        this.registro.codigoSuite = suite?.codigoSuite || '';
        this.registro.codigoModulo = modulo?.codigoModulo || '';
        this.registro.codigoClase = '';
        this.registro.prioridad = 'Media';
        this.registro.nombreTicket = '';
        this.registro.descripcionTicket = '';
        this.registro.capturaTicket = 'no-imagen.png';
        this.isSubmit = false;
        this.enviando = false;
        this.abierto = true;
        this.marcarBody(true);
    }

    cerrar(): void {
        this.abierto = false;
        this.isSubmit = false;
        this.marcarBody(false);
    }

    /** Con el panel abierto, los avisos de SweetAlert suben por encima de él (styles.scss: body.panel-ticket-abierto). */
    private marcarBody(abierto: boolean): void {
        if (typeof document !== 'undefined') document.body.classList.toggle('panel-ticket-abierto', abierto);
    }

    enviar(form: NgForm): void {
        this.isSubmit = true;
        if (form.invalid || this.enviando) return;
        const r = this.registro;
        const datos = {
            codigoAplicacion: r.codigoAplicacion,
            codigoSuite: r.codigoSuite,
            codigoModulo: r.codigoModulo,
            codigoClase: r.codigoClase,
            nombreTicket: r.nombreTicket,
            descripcionTicket: r.descripcionTicket,
            prioridad: r.prioridad,
            capturaTicket: r.capturaTicket,
            canal: this._contextoAyuda.canal(),
            contexto: this._contextoAyuda.contexto()
        };
        this.enviando = true;
        this._ticketsService.postCrearTicketSoporte(datos).subscribe({
            next: (resp) => {
                this.enviando = false;
                if (!resp.ok) return;
                this.registrarLog('201', 'TICKETS.PANEL_TICKET.TICKET_SENT_SUPPORT_WILL_REVIEW');
                form.resetForm();
                this.cerrar();
                this._swalAlertService.getAlertSuccess(traducir('TICKETS.PANEL_TICKET.TICKET_SENT_SUPPORT_WILL_REVIEW'));
            },
            error: (err) => {
                this.enviando = false;
                this.registrarLog('500', 'TICKETS.PANEL_TICKET.COULD_NOT_SEND_TICKET');
                const detalle = err?.error?.msg ? ` ${err.error.msg}` : '';
                this._swalAlertService.getAlertError(traducir('TICKETS.PANEL_TICKET.COULD_NOT_SEND_TICKET') + detalle);
            }
        });
    }

    private registrarLog(codigoRespuesta: string, llave: string): void {
        this._logActividadesService
            .postCrearRegistro({ codigoTipoLog: '', codigoRespuesta, descripcionLog: traducir(llave) })
            .subscribe({ error: () => undefined });
    }
}
