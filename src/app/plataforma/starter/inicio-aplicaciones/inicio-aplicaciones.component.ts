import { TranslateModule } from '@ngx-translate/core';
/* eslint-disable @typescript-eslint/no-explicit-any */
// angular import
import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { SharedModule } from 'src/app/theme/shared/shared.module';
import { RouterModule } from '@angular/router';
import { Router, ActivatedRoute } from '@angular/router';
import { NgbDropdownModule } from '@ng-bootstrap/ng-bootstrap';
import {
  AuthenticationService,
  PtlAplicacionesService,
  PTLRolesAPService,
  PtlusuariosRolesApService,
  PtlusuariosScService,
  UploadFilesService
} from 'src/app/theme/shared/service';
import { PTLAplicacionModel } from 'src/app/theme/shared/_helpers/models/PTLAplicacion.model';
import { LocalStorageService } from 'src/app/theme/shared/service/local-storage.service';
import { LanguageSelectorComponent } from 'src/app/theme/shared/components/language-selector/language-selector.component';
import { environment } from 'src/environments/environment';
import { FullScreenSliderComponent } from 'src/app/theme/shared/components/fullscreen-slider/fullscreen-slider.component';
import { PTLUsuarioSCModel } from 'src/app/theme/shared/_helpers/models/PTLUsuarioSC.model';
import { PTLRoleAPModel } from 'src/app/theme/shared/_helpers/models/PTLRoleAP.model';
import { PTLUsuarioRoleAPModel } from 'src/app/theme/shared/_helpers/models/PTLUsuarioRole.model';
import { PTLActividadModel } from 'src/app/theme/shared/_helpers/models/PTLActividades.model';
import { PTLActividadRoleModel } from 'src/app/theme/shared/_helpers/models/PTLActividadesRoles.model';
import { PTLModuloAP } from 'src/app/theme/shared/_helpers/models/PTLModuloAP.model';
import { PTLModuloPQModel } from 'src/app/theme/shared/_helpers/models/PTLModuloPQ.model';
import { PtlmodulosApService } from '../../../theme/shared/service/ptlmodulos-ap.service';
import { Subscription } from 'rxjs';
import { PtlPermisosService } from 'src/app/theme/shared/service/ptlpermisos.service';
import { PTLWidgetsMaestroService } from 'src/app/theme/shared/service/ptlwidgets-maestro.service';
import { PtlWidgetsRolesService } from 'src/app/theme/shared/service/ptlwidgets-roles.service';
import { ContextoDominioService } from 'src/app/theme/shared/service/contexto-dominio.service';
import { SwalAlertService } from 'src/app/theme/shared/service/swal-alert.service';
import { aplicacionesDelDominio } from 'src/app/plataforma/dominios/nucleo';
import { contextoDeUsuario, rolesYWidgetsDeAplicacion } from 'src/app/plataforma/sesion/nucleo';

@Component({
  selector: 'app-inicio-aplicaciones',
  imports: [
    TranslateModule,
    NgbDropdownModule,
    RouterModule,
    SharedModule,
    LanguageSelectorComponent,
    FullScreenSliderComponent
  ],
  templateUrl: './inicio-aplicaciones.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './inicio-aplicaciones.component.scss'
})
export class InicioAplicacionesComponent implements OnInit, OnDestroy {
  subscriptions = new Subscription();
  aplicacionesSub?: Subscription;
  aplicaciones: PTLAplicacionModel[] = [];
  roles: PTLRoleAPModel[] = [];
  usuariosRoles: PTLUsuarioRoleAPModel[] = [];
  usuariosSC: PTLUsuarioSCModel[] = [];
  usuarioSC: PTLUsuarioSCModel = {} as PTLUsuarioSCModel;
  actividades: PTLActividadModel[] = [];
  actividadesRoles: PTLActividadRoleModel[] = [];
  ModulosPQ: PTLModuloPQModel[] = [];
  modulos: PTLModuloAP[] = [];
  public appCode: string = '';
  retorno: number = 0;
  suscriptor: any;
  suscImagenes: string = '';
  logoUrl: string = '';

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private _authenticationService: AuthenticationService,
    private _aplicacionesService: PtlAplicacionesService,
    private _modulosService: PtlmodulosApService,
    private _rolesService: PTLRolesAPService,
    private _usuariosRolesService: PtlusuariosRolesApService,
    private _usuariosSCRolesService: PtlusuariosScService,
    private _widgetsMaestroService: PTLWidgetsMaestroService,
    private _widgetsRolesService: PtlWidgetsRolesService,
    private _permisosService: PtlPermisosService,
    private _localStorageService: LocalStorageService,
    private _uploadService: UploadFilesService,
    private _contextoDominio: ContextoDominioService,
    private _swalService: SwalAlertService
  ) {
    console.log('no hay suscriptor suscriptor');
    this.suscImagenes = this._localStorageService.getSuscriptorPlataformaLocalStorage();
  }

  ngOnInit(): void {
    const navSettings = this._localStorageService.getNavSettingsLocalStorage();
    // Roles y vínculos del usuario en los dos caminos: al volver aquí con la sesión abierta (navsettings con suscriptor) se quedaban
    // vacíos y la aplicación elegida entraba sin roles ni widgets (catálogo de widgets vacío; CC-353)
    this.roles = this._rolesService.getRolesActuales();
    this.usuariosRoles = this._usuariosRolesService.getUsuairosRolesActuales();
    this.usuariosSC = this._usuariosSCRolesService.getUsuariosSCActuales();

    // Sesión abierta con sus aplicaciones: se muestran las guardadas (y con una sola se entra directo)
    const guardadas = (navSettings?.aplicaciones || []) as PTLAplicacionModel[];
    if (navSettings?.suscriptor && guardadas.length) {
      this._localStorageService.setNavSettingsLocalStorage(navSettings);
      this.aplicaciones = guardadas;
      if (this.aplicaciones.length === 1) {
        this.ingresarPlataforma(this.aplicaciones[0]);
      }
      return;
    }

    // Sin aplicaciones guardadas se arman desde el suscriptor: el recién elegido o el de la sesión abierta (CC-355: antes la página
    // quedaba vacía al volver con navsettings sin aplicaciones, y la recarga directa sin suscriptor rompía en paquetesActivos)
    const suscriptor = this._localStorageService.getObject<any>('suscriptor') || navSettings?.suscriptor;
    if (!suscriptor) {
      this.router.navigate(['/starter/inicio-suscriptores']);
      return;
    }
    {
      let paqsSuscriptor: any[] = [];
      let modulosPaquete: any[] = [];
      this._localStorageService.removeObject('navsettings');
      this.suscriptor = suscriptor;
      this._localStorageService.setObject('suscriptor', suscriptor);
      const susPlataforma = this._localStorageService.getSuscriptorPlataformaLocalStorage();
      paqsSuscriptor = this.suscriptor.paquetesActivos || [];

      paqsSuscriptor.forEach((paq) => {
        const mods = paq.modulosPaquete || [];
        modulosPaquete.push(...mods);
      });

      let aplicaciones = this._aplicacionesService.getBAplicacionesActuales() || [];
      this.ModulosPQ = modulosPaquete;
      this.modulos = this._modulosService.getModulosActuales() || [];
      let apps: any[] = [];

      modulosPaquete.forEach((item: any) => {
        if (item.codigoAplicacion) {
          const idx = apps.findIndex((x) => x.codigoAplicacion == item.codigoAplicacion);
          if (idx == -1) {
            const aplicacion = aplicaciones.find((x) => x.codigoAplicacion == item.codigoAplicacion) || {};
            const imagen = aplicacion.imagenInicio || 'no-imagen.png';
            const imagenLogo = aplicacion.imagenLogoB || 'no-imagen.png';
            aplicacion.imagenLogo = this._uploadService.getFilePath(susPlataforma, 'aplicaciones', imagenLogo) || 'no-image.png';
            aplicacion.imagenInicio = this._uploadService.getFilePath(this.suscImagenes, 'aplicaciones', imagen);
            const modsApp = modulosPaquete.filter((x) => x.codigoAplicacion == item.codigoAplicacion);

            modsApp.forEach((mod) => {
              const modData = this.modulos.find((x) => x.codigoModulo == mod.codigoModulo);
              const modSubs = this.modulos.filter((x) => x.codigoPadre == mod.codigoModulo);
              mod.modulo = modData;
              mod.submodulos = modSubs;
            });

            // Un módulo del paquete que ya no está en el maestro (borrado en Aplicaciones › Módulos) no entra al menú: sin sus datos
            // el menú lateral rompía al leer codigoPadre (CC-366)
            aplicacion.modulos = modsApp.filter((mod) => !!mod.modulo);
            apps.push(aplicacion);
          }
        }
      });

      // Multidominio (OT-012): en el dominio de una aplicación solo se ofrece esa, y se entra directo
      const ctx = this._contextoDominio.contexto;
      apps = aplicacionesDelDominio(ctx, apps);

      this._localStorageService.setObject('aplicaciones', apps);
      this.aplicaciones = apps;

      if (ctx.tipo === 'aplicacion') {
        if (apps.length === 1) {
          this.ingresarPlataforma(apps[0]);
        } else {
          this._swalService.getAlertError(`Este suscriptor no tiene ${ctx.marca.nombre || 'esta aplicación'} en sus paquetes.`);
          this.router.navigate(['/starter/inicio-suscriptores']);
        }
      }
    }
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  ingresarPlataforma(app: PTLAplicacionModel) {
    const current = this._localStorageService.getCurrentUserLocalStorage();
    // Tras la primera entrada 'suscriptor' y 'aplicaciones' ya no están en el almacenamiento: se toman de lo que tiene la pantalla
    // (antes se guardaba navsettings con aplicaciones null y la siguiente vuelta quedaba vacía; CC-355)
    const suscriptor = this._localStorageService.getObject<any>('suscriptor') || this.suscriptor
      || this._localStorageService.getNavSettingsLocalStorage()?.suscriptor;
    const aplicaciones = this._localStorageService.getObject<any>('aplicaciones') || this.aplicaciones;

    // Roles del usuario en la aplicación y sus widgets: pieza común (plataforma/sesion/nucleo, CC-109)
    const { roles, widgets } = rolesYWidgetsDeAplicacion({
      codigoUsuario: current.usuario.codigoUsuario,
      codigoAplicacion: app.codigoAplicacion,
      usuariosSC: this.usuariosSC,
      roles: this.roles,
      usuariosRoles: this.usuariosRoles,
      widgetsMaestro: this._widgetsMaestroService.getWidgetsActuales() || [],
      widgetsRoles: this._widgetsRolesService.getWidgetRolesActuales() || []
    });

    current.usuario.roles = roles;
    current.usuario.widgets = widgets;

    if (current.usuario.layout && typeof current.usuario.layout === 'string') {
      try {
        current.usuario.layout = JSON.parse(current.usuario.layout);
      } catch (e) {
        console.warn('⚠️ No se pudo parsear el layout antiguo. Se asignó un arreglo vacío.');
        current.usuario.layout = [];
      }
    }

    this._localStorageService.setCurrentUserLocalStorage(current);
    const contexto = contextoDeUsuario(current);

    const navsettings = {
      aplicacion: app,
      suite: {},
      modulo: {},
      contexto: contexto,
      suscriptor: suscriptor,
      aplicaciones: aplicaciones
    };
    this._localStorageService.setNavSettingsLocalStorage(navsettings);

    this._permisosService.inicializarPermisosPorDefecto().subscribe({
      next: (permisos) => {
        this._localStorageService.removeObject('suscriptor');
        this._localStorageService.removeObject('contexto');
        this._localStorageService.removeObject('aplicaciones');

        this.router.navigate([`/starter/inicio-suites`]);
      },
      error: (err) => {
        console.error('❌ Error inicializando permisos', err);
      }
    });
  }

  regresar() {
    this._localStorageService.removeObject('suscriptor');
    this._localStorageService.removeObject('aplicaciones');
    this._authenticationService.logout();
    this.router.navigate(['autenticacion/login']);
  }
}
