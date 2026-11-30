import { traducir } from '../../../../theme/shared/i18n/traducir';
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @angular-eslint/use-lifecycle-interface */
/*
    CC-337: los campos que escribe quien reporta (aplicación, suite, módulo, asunto, descripción, clase, prioridad y captura) viven en
    la pieza común plataforma/tickets/campos-ticket, la misma del panel «Enviar ticket» del menú del perfil. Aquí queda lo propio de la
    administración: código, fecha de asignación, usuario asignado, estado y definición.
*/
import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Output, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { Subscription, tap, catchError, of, Observable } from 'rxjs';
import {
    NavigationService,
    LocalStorageService,
    PTLEstadosService,
    SwalAlertService,
    PtllogActividadesService
} from 'src/app/theme/shared/service';
import { PTLTicketsService } from 'src/app/theme/shared/service/ptltickets.service';
import { SharedModule } from 'src/app/theme/shared/shared.module';
import { NavBarComponent } from 'src/app/theme/layout/admin/nav-bar/nav-bar.component';
import { NavContentComponent } from 'src/app/theme/layout/admin/navigation/nav-content/nav-content.component';
import { PTLTicketAPModel } from 'src/app/theme/shared/_helpers/models/PTLTicketAP.model';
import { NgbDateStruct } from '@ng-bootstrap/ng-bootstrap';
import { TextEditorComponent } from 'src/app/theme/shared/components/text-editor/text-editor.component';
import { PTLUsuariosService } from 'src/app/theme/shared/service/ptlusuarios.service';
import { PTLUsuarioModel } from 'src/app/theme/shared/_helpers/models/PTLUsuario.model';
import { PTLEstadoModel } from 'src/app/theme/shared/_helpers/models/PTLEstado.model';
import { v4 as uuidv4 } from 'uuid';
import Swal from 'sweetalert2';
import { NavigationItem } from 'src/app/theme/shared/_helpers/models/Navigation.model';
import { SelectorFechaComponent } from 'src/app/theme/shared/components/selector-fecha/selector-fecha.component';
import { CamposTicketComponent } from '../../campos-ticket/campos-ticket.component';

@Component({
    selector: 'app-gestion-ticket',
    imports: [TranslateModule, CommonModule, SharedModule, NavBarComponent, NavContentComponent, TextEditorComponent, SelectorFechaComponent, CamposTicketComponent],
    templateUrl: './gestion-ticket.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './gestion-ticket.component.scss'
})
export class GestionTicketComponent {
    @Output() toggleSidebar = new EventEmitter<void>();
    FormRegistro: PTLTicketAPModel = new PTLTicketAPModel();
    menuItems!: Observable<NavigationItem[]>;
    registrosSub?: Subscription;
    form: undefined;
    lockScreenSubscription: Subscription | undefined;
    isLocked: boolean = false;
    lockMessage: string = '';

    estadosTicketSub?: Subscription;
    estadosTicket: PTLEstadoModel[] = [];
    usuariosSub?: Subscription;
    usuarios: PTLUsuarioModel[] = [];

    isSubmit: boolean = false;
    modoEdicion: boolean = false;
    tipoEditorTexto = 'basica';

    constructor(
        private router: Router,
        private translate: TranslateService,
        private _navigationService: NavigationService,
        private _usuariosService: PTLUsuariosService,
        private _registrosService: PTLTicketsService,
        private _estadosTicketService: PTLEstadosService,
        private _localStorageService: LocalStorageService,
        private _logActividadesService: PtllogActividadesService,
        private _swalAlertService: SwalAlertService
    ) {
        this.isSubmit = false;
        const registroId = this._localStorageService.getObject<string>('regId') || 'nuevo';
        if (registroId != 'nuevo') {
            this.modoEdicion = true;
            this._registrosService.getRegistroById(registroId).subscribe({
                next: (resp: any) => {
                    this.FormRegistro = resp.ticket;
                    const fechaString = this.FormRegistro.fechaAsignacion;
                    if (fechaString) {
                        const fechaAsig = new Date(fechaString);
                        this.FormRegistro.fecha = this.setFechaRiesgo(fechaAsig);
                    }
                },
                error: () => {
                    Swal.fire(traducir('COMMON.ERROR'), traducir('TICKETS.GESTION.COULD_NOT_GET_TICKET'), 'error');
                }
            });
        } else {
            this.modoEdicion = false;
        }
    }

    ngOnInit() {
        this._navigationService.getNavigationItems();
        this.menuItems = this._navigationService.menuItems$;
        this.consultarEstadosTicket();
        this.consultarUsuarios();
        this.lockScreenSubscription = this._navigationService.lockScreenEvent$.subscribe({
            next: (message: string) => {
                this._localStorageService.setFormRegistro(this.FormRegistro);
                this.isLocked = true;
                this.lockMessage = message;
            },
            error: (err) => console.error('Error al suscribirse al evento de bloqueo:', err)
        });
        const form = this._localStorageService.getFormRegistro();
        if (form != undefined) {
            this.FormRegistro = form;
            this._localStorageService.removeFormRegistro();
        }
        if (!this.modoEdicion) {
            this.FormRegistro.codigoAplicacion = '';
            this.FormRegistro.codigoSuite = '';
            this.FormRegistro.codigoModulo = '';
            this.FormRegistro.codigoUsuarioAsignado = '';
            this.FormRegistro.codigoClase = '';
            this.FormRegistro.estadoTicket = '';
            this.FormRegistro.prioridad = '';
            this.FormRegistro.capturaTicket = 'no-imagen.png';
            this.FormRegistro.codigoTicket = uuidv4();
            this.FormRegistro.fecha = this.setFechaRiesgo(new Date());
        }
    }

    ngOnDestroy() {
        this.lockScreenSubscription?.unsubscribe();
        this.estadosTicketSub?.unsubscribe();
        this.usuariosSub?.unsubscribe();
    }

    setFechaRiesgo(fecha: Date) {
        const dateStruct: NgbDateStruct = {
            year: fecha.getUTCFullYear(),
            month: fecha.getUTCMonth() + 1,
            day: fecha.getUTCDate()
        };
        return dateStruct;
    }

    consultarUsuarios() {
        this.usuariosSub = this._usuariosService
            .getUsuarios()
            .pipe(
                tap((resp: any) => {
                    if (resp.ok) this.usuarios = resp.usuarios;
                }),
                catchError((err) => {
                    console.log('Ha ocurrido un error', err);
                    return of(null);
                })
            )
            .subscribe();
    }

    consultarEstadosTicket() {
        this.estadosTicketSub = this._estadosTicketService
            .getRegistros()
            .pipe(
                tap((resp: any) => {
                    if (resp.ok) this.estadosTicket = resp.estados;
                }),
                catchError((err) => {
                    console.log('Ha ocurrido un error', err);
                    return of(null);
                })
            )
            .subscribe();
    }

    actualizarDefinicinRequerimiento(nuevoContenido: string): void {
        this.FormRegistro.definicionRequerimiento = nuevoContenido;
    }

    private registrarLog(codigoRespuesta: string, llave: string) {
        const logData = { codigoTipoLog: '', codigoRespuesta, descripcionLog: this.translate.instant(llave) };
        this._logActividadesService.postCrearRegistro(logData).subscribe(() => console.log('log creado exitosamente'));
    }

    btnGestionarRegistroClick(form: any) {
        this.isSubmit = true;
        if (!form.valid) {
            return;
        }
        const registroData = form.value as PTLTicketAPModel;
        registroData.codigoUsuarioSender = this._localStorageService.getUsuarioLocalStorage().codigoUsuario;
        if (registroData.fecha) {
            const { year, month, day } = registroData.fecha;
            registroData.fechaAsignacion = new Date(year, month - 1, day).toISOString();
        }
        // Prioridad (color) y captura las escribe app-campos-ticket en FormRegistro
        registroData.capturaTicket = this.FormRegistro.capturaTicket;
        registroData.colorPrioridad = this.FormRegistro.colorPrioridad;
        if (this.modoEdicion) {
            registroData.codigoUsuarioModificacion = this._localStorageService.getUsuarioLocalStorage().codigoUsuario;
            registroData.fechaModificacion = new Date().toISOString();
            this._registrosService.putModificarRegistro(registroData).subscribe({
                next: (resp: any) => {
                    if (resp.ok) {
                        this.registrarLog('201', 'COMMON.RECORD_UPDATED_SUCCESSFULLY');
                        this._swalAlertService.getAlertSuccess(this.translate.instant('COMMON.RECORD_UPDATED_SUCCESSFULLY'));
                        this.router.navigate(['/tickets/tickets/']);
                    } else {
                        this.registrarLog('501', 'COMMON.COULD_NOT_UPDATE_RECORD');
                        this._swalAlertService.getAlertError(this.translate.instant('COMMON.COULD_NOT_UPDATE_RECORD') + resp.message);
                    }
                },
                error: (err: any) => {
                    this.registrarLog('501', 'COMMON.COULD_NOT_UPDATE_RECORD');
                    this._swalAlertService.getAlertError(this.translate.instant('COMMON.COULD_NOT_UPDATE_RECORD') + (err?.error?.msg || ''));
                }
            });
        } else {
            registroData.codigoTicket = uuidv4();
            registroData.fechaTicket = new Date().toISOString();
            registroData.codigoUsuarioCreacion = this._localStorageService.getUsuarioLocalStorage().codigoUsuario;
            registroData.fechaCreacion = new Date().toISOString();
            registroData.codigoUsuarioModificacion = '';
            registroData.fechaModificacion = '';
            this._registrosService.postCrearRegistro(registroData).subscribe({
                next: (resp: any) => {
                    if (resp.ok) {
                        this.registrarLog('201', 'COMMON.RECORD_UPDATED_SUCCESSFULLY');
                        this._swalAlertService.getAlertSuccess(this.translate.instant('COMMON.RECORD_INSERTED_SUCCESSFULLY'));
                        form.resetForm();
                        this.isSubmit = false;
                        this.router.navigate(['/tickets/tickets/']);
                    }
                },
                error: (err: any) => {
                    this.registrarLog('501', 'COMMON.COULD_NOT_UPDATE_RECORD');
                    this._swalAlertService.getAlertError(this.translate.instant('COMMON.COULD_NOT_UPDATE_RECORD') + (err?.error?.msg || ''));
                }
            });
        }
    }

    btnRegresarClick() {
        this.router.navigate(['/tickets/tickets/']);
    }

    toggleNav(): void {
        this.toggleSidebar.emit();
    }
}
