/*
    Author: German Valencia
    Pattern: PLATAFORMA Tableros - Pantalla de inicio de una administración (motor de tableros, núcleo; CC-351)
    Description: la página de inicio con pestañas y widgets que usan la consola de la Plataforma (/starter/home) y la administración de
      cada aplicación (Porttos: dashboard-panel). Antes eran dos copias de ~600 líneas (regla 10: lo repetido sube a una pieza común).
      Quien la usa da sus pestañas (prefijo y lista), el título y el registro de sus widgets ([registro] del selector; el núcleo no importa
      las apps, regla 26). Layout por usuario en PTL_UsuarioWidgets (guardado con 1,5 s de espera), catálogo filtrado por los widgets que
      permite la sesión, widgets nuevos de estas pestañas sumados al layout guardado, cambios en vivo por socket y modo enfoque del núcleo.
*/
/* eslint-disable @typescript-eslint/no-explicit-any */
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { Gridster, GridsterConfig, GridsterItem, GridsterItemConfig, GridType } from 'angular-gridster2';
import { Observable, Subject, Subscription, debounceTime, firstValueFrom } from 'rxjs';
import { traducir } from 'src/app/theme/shared/i18n/traducir';
import { NavBarComponent } from 'src/app/theme/layout/admin/nav-bar/nav-bar.component';
import { NavContentComponent } from 'src/app/theme/layout/admin/navigation/nav-content/nav-content.component';
import { NavigationItem } from 'src/app/theme/shared/_helpers/models/Navigation.model';
import { PTLWidgetMaestroModel } from 'src/app/theme/shared/_helpers/models/PTLWidgetMaestro.model';
import { LocalStorageService, NavigationService, SocketManagerService, SwalAlertService } from 'src/app/theme/shared/service';
import { PtlUsuariosWidgetsService } from 'src/app/theme/shared/service/ptlusuarios-widgets.service';
import { PTLWidgetsMaestroService } from 'src/app/theme/shared/service/ptlwidgets-maestro.service';
import { EnfoqueWidgetService } from 'src/app/theme/shared/service/tableros/enfoque-widget.service';
import { WidgetLobbyComponent } from '../home/widget-lobby/widget-lobby.component';
import { WidgetSelectorComponent } from '../home/widget-selector/widget-selector.component';
import { IWidgetRegistryDef } from '../home/widget-registry';

/** Una pestaña de la pantalla: su código en PTL_Pestanas, la llave de su nombre y su ícono. */
export interface PestanaTablero {
    codigo: string;
    llave: string;
    icono: string;
}

type ItemTablero = GridsterItemConfig & { type: string; data: any };

const esVisible = (w: any): boolean => w.visible === true || w.visible === 'true' || w.visible === 1;

@Component({
    selector: 'app-tablero-administracion',
    imports: [CommonModule, TranslateModule, NavBarComponent, NavContentComponent, WidgetSelectorComponent, Gridster, GridsterItem, WidgetLobbyComponent],
    templateUrl: './tablero-administracion.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './tablero-administracion.component.scss'
})
export class TableroAdministracionComponent implements OnInit, OnDestroy {
    /** Pestañas de esta pantalla, en orden; la primera es la de entrada. Todas empiezan con prefijoPestanas. */
    @Input({ required: true }) pestanas: PestanaTablero[] = [];
    @Input({ required: true }) prefijoPestanas = '';
    /** Llave del título de la página. */
    @Input() llaveTitulo = 'COMMON.HOME';
    /** Widgets propios de quien usa la pantalla (los de la app); lo demás lo busca el selector en el registro del núcleo. */
    @Input() registro: { [codigo: string]: IWidgetRegistryDef } | null = null;
    @Output() toggleSidebar = new EventEmitter<void>();

    usuario: any = {};
    menuItems$!: Observable<NavigationItem[]>;
    activeTab: 'menu' = 'menu';

    public options!: GridsterConfig;
    public dashboard: ItemTablero[] = [];
    public mostrarLobby = false;
    public cargando = true;
    public tableroBloqueado = true;
    public widgetEnfoque: { type: string; data: any } | null = null;
    public lsWidgets: PTLWidgetMaestroModel[] = [];
    public lsLayout: any[] = [];
    public pestanaActiva = '';

    private lsWidgetsMaestro: PTLWidgetMaestroModel[] = [];
    private readonly layoutPorDefecto: any[] = [];
    private readonly guardarLayout$ = new Subject<any[]>();
    private readonly subs = new Subscription();

    constructor(
        private readonly cdr: ChangeDetectorRef,
        private readonly _localStorage: LocalStorageService,
        private readonly _navigationService: NavigationService,
        private readonly _widgetsMaestroService: PTLWidgetsMaestroService,
        private readonly _usuariosWidgetsService: PtlUsuariosWidgetsService,
        private readonly _socketManager: SocketManagerService,
        private readonly _swalAlertService: SwalAlertService,
        private readonly _enfoque: EnfoqueWidgetService
    ) {
        this.usuario = _localStorage.getCurrentUserLocalStorage()?.usuario || {};
    }

    private get pestanaInicial(): string {
        return this.pestanas[0]?.codigo || '';
    }

    private esDeEstaPantalla(codigoPestana: unknown): boolean {
        return !!this.prefijoPestanas && String(codigoPestana || '').startsWith(this.prefijoPestanas);
    }

    /** Gridster 22 ya no tiene optionsChanged(): un objeto de opciones nuevo hace que vuelva a calcular la cuadrícula (OT-035). */
    refrescarOpciones(): void {
        if (this.options) this.options = { ...this.options };
    }

    async ngOnInit(): Promise<void> {
        this.pestanaActiva = this.pestanaInicial;
        this.iniciarConfiguracionGridster();
        this.escucharDatosTiempoReal();
        this.subs.add(this.guardarLayout$.pipe(debounceTime(1500)).subscribe((layout) => this.persistirLayoutEnServidor(layout)));

        this._navigationService.getNavigationItems();
        this.menuItems$ = this._navigationService.menuItems$;
        this.lsWidgetsMaestro = this._widgetsMaestroService.getWidgetsActuales();

        try {
            this.cargando = true;
            await this.cargarCatalogoWidgets();
            await this.cargarLayoutInicial();
            this.validarActualizacionesDeWidgetsMaestro();
            const estado = (await this._localStorage.getTableroLocalStorage()) || {};
            this.cambiarPestana(this.esDeEstaPantalla(estado.pestana) ? String(estado.pestana) : this.pestanaInicial);
        } catch (error) {
            console.error('❌ Error al iniciar el tablero:', error);
            this.cargando = false;
        }

        this.subs.add(this._enfoque.widgetFocus$.subscribe((widget) => {
            this.widgetEnfoque = widget;
            this.cdr.detectChanges();
        }));
        this.escucharCambiosWidgets();
    }

    ngOnDestroy(): void {
        this.subs.unsubscribe();
    }

    // ------------------------------------------------------------------ carga

    async cargarCatalogoWidgets(): Promise<void> {
        const resp = await firstValueFrom(this._widgetsMaestroService.getWidgetsActivos());
        const permitidos = new Set((this.usuario?.widgets || []).map((w: any) => w.codigoWidget));
        this.lsWidgets = (resp.widgets || []).filter((w: any) => permitidos.has(w.codigoWidget));
    }

    /** Datos que llegan por socket para un widget en pantalla: se suman a los suyos y se repinta. */
    escucharDatosTiempoReal(): void {
        this.subs.add(this._socketManager.datosTablero$.subscribe((evento: any) => {
            if (!evento?.codigoWidget) return;
            const enPantalla = this.dashboard.find((w) => w.type === evento.codigoWidget);
            if (!enPantalla) return;
            enPantalla.data = { ...enPantalla.data, ...evento.payload };
            this.refrescarOpciones();
            this.cdr.detectChanges();
        }));
    }

    async cargarLayoutInicial(): Promise<void> {
        this.lsWidgetsMaestro.filter((x) => x.estadoWidget == true && x.inicial == true).forEach((w: any) => {
            this.layoutPorDefecto.push({
                type: w.codigoWidget, cols: w.defaultCols, rows: w.defaultRows, x: w.pos_x, y: w.pos_y,
                // el catálogo trae la pestaña en codigoPestana (fase 3 del tablero del sistema)
                pestana: w.pestana || w.codigoPestana, visible: true, data: { tipo: w.tipo }
            });
        });

        try {
            const guardado = await firstValueFrom(this._usuariosWidgetsService.getLayoutUsuario(this.usuario.codigoUsuario));
            if (guardado?.length) {
                this.lsLayout = guardado.map((item: any) => ({ ...item, type: item.codigoWidget }));
            } else {
                const estado = (await this._localStorage.getTableroLocalStorage()) || {};
                this.lsLayout = estado.layout?.length ? estado.layout : this.layoutPorDefecto;
                this.guardarLayout$.next(this.lsLayout);
            }
        } catch (error) {
            console.error('⚠️ No se pudo leer el layout guardado; se usa el de por defecto.', error);
            this.lsLayout = this.layoutPorDefecto;
        }
        this.sumarWidgetsNuevosDeLaPantalla();
    }

    /**
     * El layout guardado no trae los widgets que llegan después (una migración nueva). Se suman los iniciales de estas pestañas que el
     * usuario puede ver y aún no tiene, en su posición por defecto; uno que el usuario quitó queda con visible = false y no vuelve.
     * La pestaña la manda el catálogo: layouts viejos guardaron todos los widgets en la primera pestaña.
     */
    private sumarWidgetsNuevosDeLaPantalla(): void {
        const deLaPantalla = (this.lsWidgets as any[]).filter((w) => this.esDeEstaPantalla(w.codigoPestana));
        const pestanaDe = new Map(deLaPantalla.map((w) => [w.codigoWidget, w.codigoPestana]));
        let corregidos = 0;
        this.lsLayout = this.lsLayout.map((l: any) => {
            const correcta = pestanaDe.get(l.type || l.codigoWidget);
            if (!correcta || l.pestana === correcta) return l;
            corregidos++;
            return { ...l, pestana: correcta };
        });
        const tiene = new Set(this.lsLayout.map((l: any) => l.type || l.codigoWidget));
        const nuevos = deLaPantalla
            .filter((w) => (w.inicial === true || w.inicial === 1) && !tiene.has(w.codigoWidget))
            .map((w) => ({
                type: w.codigoWidget, codigoWidget: w.codigoWidget, cols: w.defaultCols, rows: w.defaultRows, x: w.pos_x, y: w.pos_y,
                pestana: w.codigoPestana, visible: true, data: { tipo: w.tipo }, version: w.layoutVersion || 1
            }));
        if (!nuevos.length && !corregidos) return;
        this.lsLayout = [...this.lsLayout, ...nuevos];
        this.guardarLayout$.next(this.lsLayout);
    }

    resetearLayout(): void {
        this._swalAlertService
            .getAlertQuestionRequest(
                traducir('COMMON.ARE_YOU_SURE_YOU_WANT_RESET'),
                traducir('COMMON.RESET_DASHBOARD'),
                traducir('COMMON.YES_RESET'),
                traducir('COMMON.CANCEL')
            )
            .subscribe((confirmado: boolean) => {
                if (!confirmado) return;
                this.cargando = true;
                this.dashboard = [];   // que la sincronización no reviva lo que hay en pantalla
                this.lsLayout = this.layoutPorDefecto.map((item) => ({ ...item }));
                this.guardarLayout$.next(this.lsLayout);
                this.sincronizarLayoutEnSesion();
                this.cambiarPestana(this.pestanaActiva);
            });
    }

    escucharCambiosWidgets(): void {
        this.subs.add(this._socketManager.widgetsActualizados$.subscribe(async (data: any) => {
            if (data.action === 'inactivado') {
                this.lsWidgets = this.lsWidgets.filter((w) => w.codigoWidget !== data.codigoWidget);
                this.lsLayout = this.lsLayout.filter((l) => l.type !== data.codigoWidget && l.codigoWidget !== data.codigoWidget);
                this.dashboard = this.dashboard.filter((w) => w.type !== data.codigoWidget && w['codigoWidget'] !== data.codigoWidget);
                this.refrescarOpciones();
                this.cdr.detectChanges();
                this.sincronizarLayoutEnSesion();
                this.guardarLayout$.next(this.lsLayout);
            }
            if (data.action === 'update') {
                await this.cargarCatalogoWidgets();
                this.validarActualizacionesDeWidgetsMaestro();
                this.cambiarPestana(this.pestanaActiva);
            }
        }));

        this.subs.add(this._socketManager.layoutActualizado$.subscribe((data: any) => {
            if (data.action !== 'layout-limpiado') return;
            this.lsLayout = data.nuevoLayout.map((item: any) => ({ ...item, type: item.codigoWidget || item.type }));
            if (this.usuario) this.sincronizarLayoutEnSesion();
            this.cambiarPestana(this.pestanaActiva);
        }));
    }

    iniciarConfiguracionGridster(): void {
        const alCambiar = () => {
            this.sincronizarDashboardALayout();
            this.guardarLayout$.next(this.lsLayout);
        };
        this.options = {
            gridType: GridType.ScrollVertical,
            margin: 16,
            outerMargin: false,
            minCols: 12, maxCols: 12,
            minRows: 1, maxRows: 100,
            fixedRowHeight: 120,
            pushItems: true,
            swap: true,
            compactType: 'compactUp&Left',
            defaultItemCols: 4, defaultItemRows: 3,
            displayGrid: 'onDrag&Resize',
            draggable: { enabled: !this.tableroBloqueado },
            resizable: { enabled: !this.tableroBloqueado },
            mobileBreakpoint: 960, keepFixedHeightInMobile: true,
            itemResizeCallback: alCambiar,
            itemChangeCallback: alCambiar
        };
    }

    validarActualizacionesDeWidgetsMaestro(): void {
        // Si la lista de widgets permitidos llega vacía (se entró antes de que cargaran los roles), no se expulsa nada ni se guarda:
        // si no, el layout del usuario se borraba en la base (fase 3 del tablero del sistema).
        if (!this.lsWidgets.length) {
            console.warn('⚠️ Sin widgets permitidos en la sesión: el layout guardado no se toca.');
            return;
        }
        let huboCambios = false;
        const filtrado: any[] = [];
        this.lsLayout.forEach((item) => {
            const maestro = this.lsWidgets.find((w: any) => w.codigoWidget === item.type);
            if (!maestro) {
                huboCambios = true;   // sin permiso o inactivo
                return;
            }
            if ((item.version || 1) < (maestro.layoutVersion || 1)) {
                item.cols = maestro.defaultCols;
                item.rows = maestro.defaultRows;
                item.version = maestro.layoutVersion || 1;
                huboCambios = true;
            }
            filtrado.push(item);
        });
        this.lsLayout = filtrado;
        if (huboCambios) this.guardarLayout$.next(this.lsLayout);
    }

    persistirLayoutEnServidor(layout: any[]): void {
        const codigoUsuario = this.usuario?.codigoUsuario;
        if (!codigoUsuario) return;
        const limpio = layout.map((item) => ({
            codigoUsuario,
            codigoWidget: item.codigoWidget || item.type,
            pestana: item.pestana || this.pestanaInicial,
            cols: item.cols, rows: item.rows, x: item.x, y: item.y,
            visible: item.visible,
            codigoUsuarioCreacion: codigoUsuario,
            fechaCreacion: new Date().toISOString()
        }));
        this._usuariosWidgetsService.guardarLayoutUsuario(codigoUsuario, limpio).subscribe({
            error: (err) => console.error('❌ No se pudo guardar el layout:', err)
        });
    }

    async cambiarPestana(nueva: string): Promise<void> {
        this.sincronizarDashboardALayout();
        this.cargando = true;
        this.pestanaActiva = nueva;
        this.dashboard = [];
        this._localStorage.setPestanaLocalStorage(nueva, this.usuario.codigoUsuario);

        const layoutPestana = this.armarDashboardPorPestana(nueva);
        const estado = (await this._localStorage.getTableroLocalStorage()) || {};
        estado.layout = layoutPestana;
        estado.pestana = nueva;
        if (typeof (this._localStorage as any).setTableroLocalStorage === 'function') {
            (this._localStorage as any).setTableroLocalStorage(estado);
        } else {
            localStorage.setItem('tableroState', JSON.stringify(estado));
        }
        this.renderizarLayout(layoutPestana);
    }

    armarDashboardPorPestana(pestana: string): any[] {
        return this.lsLayout
            .map((item) => ({ ...this.lsWidgets.find((w) => w.codigoWidget === item.type), ...item }))
            .filter((item: any) => item.codigoWidget && item.pestana === pestana);
    }

    /** Solo los widgets de la suite abierta, visibles y en orden de lectura (fila y luego columna). */
    renderizarLayout(layoutCrudo: any[]): void {
        this.cargando = true;
        this.dashboard = [];
        this.options.gridType = GridType.ScrollVertical;
        this.refrescarOpciones();
        this.cdr.detectChanges();

        const suite = this._localStorage.getNavSettingsLocalStorage()?.suite || null;
        const base = layoutCrudo
            .filter((x) => x.codigoSuite == suite?.codigoSuite)
            .filter(esVisible)
            .sort((a, b) => (a.y === b.y ? a.x - b.x : a.y - b.y));

        setTimeout(() => {
            this.dashboard = base.map((item) => ({ ...item }));
            this.cargando = false;
            this.refrescarOpciones();
            this.cdr.detectChanges();
        }, 100);
    }

    sincronizarDashboardALayout(): void {
        this.dashboard.forEach((enPantalla) => {
            const i = this.lsLayout.findIndex((l) => l.type === enPantalla.type);
            if (i !== -1) this.lsLayout[i] = { ...this.lsLayout[i], ...enPantalla };
            else this.lsLayout.push({ ...enPantalla });
        });
    }

    abrirLobby(): void {
        this.mostrarLobby = true;
        this.cdr.detectChanges();
    }

    actualizarWidgetDesdeLobby(evento: { codigoWidget: string; seleccionado: boolean }): void {
        const { codigoWidget, seleccionado } = evento;
        const i = this.lsLayout.findIndex((l) => l.type === codigoWidget || l.codigoWidget === codigoWidget);
        if (i !== -1) {
            this.lsLayout[i].visible = seleccionado;
            if (seleccionado) {
                this.lsLayout[i].x = 0;
                this.lsLayout[i].y = 0;
            }
        } else if (seleccionado) {
            const maestro = this.lsWidgets.find((w) => w.codigoWidget === codigoWidget);
            if (maestro) {
                this.lsLayout.push({
                    type: maestro.codigoWidget, cols: maestro.defaultCols, rows: maestro.defaultRows, x: 0, y: 0,
                    pestana: this.pestanaActiva, visible: true, data: { tipo: maestro.tipo }, version: maestro.layoutVersion
                });
            }
        }
        // Lo mismo que pinta renderizarLayout: la suite abierta y solo los visibles (CC-353)
        const suite = this._localStorage.getNavSettingsLocalStorage()?.suite || null;
        this.dashboard = this.armarDashboardPorPestana(this.pestanaActiva)
            .filter((x) => x.codigoSuite == suite?.codigoSuite)
            .filter(esVisible);
        this.refrescarOpciones();
        this.cdr.detectChanges();
        this.sincronizarLayoutEnSesion();
        this.guardarLayout$.next(this.lsLayout);
    }

    /** El layout también vive en la sesión del navegador (currentUser): se mantiene igual al de la base. */
    private sincronizarLayoutEnSesion(): void {
        try {
            const crudo = sessionStorage.getItem('currentUser') || localStorage.getItem('currentUser');
            if (!crudo) return;
            const sesion = JSON.parse(crudo);
            const destino = sesion?.usuario || (sesion?.codigoUsuario ? sesion : null);
            if (!destino) return;
            destino.layout = this.lsLayout;
            if (sessionStorage.getItem('currentUser')) sessionStorage.setItem('currentUser', JSON.stringify(sesion));
            else localStorage.setItem('currentUser', JSON.stringify(sesion));
        } catch (e) {
            console.warn('⚠️ No se pudo actualizar el layout en la sesión:', e);
        }
    }

    toggleBloqueoGridster(): void {
        this.tableroBloqueado = !this.tableroBloqueado;
        if (this.options.draggable && this.options.resizable) {
            this.options.draggable.enabled = !this.tableroBloqueado;
            this.options.resizable.enabled = !this.tableroBloqueado;
        }
        this.refrescarOpciones();
    }

    cerrarModalEnfoque(): void {
        this.widgetEnfoque = null;
        this._enfoque.cerrarModoEnfoque();
    }

    toggleNav(): void {
        this.toggleSidebar.emit();
    }

    trackByWidget(_: number, widget: any): string {
        return widget.codigoWidget || widget.type;
    }
}
