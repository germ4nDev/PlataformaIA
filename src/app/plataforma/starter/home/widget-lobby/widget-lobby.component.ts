/*
    Author: German Valencia
    Pattern: PLATAFORMA Tableros - Catálogo de widgets, pieza única del núcleo (CC-353, unificado en CC-354)
    Description: los widgets de la pestaña abierta agrupados por tipo (KPI, GRAFICO, TABLA…); cada tarjeta lleva una casilla marcada si el
      widget está en el tablero del usuario en esa pestaña y desmarcada si no; «Todos» marca o desmarca los del tipo activo. Cada cambio sale
      por (toggleWidget) y, al final de cada cambio, (guardar) con los activos; quien lo usa pone o quita el widget y guarda su layout.
      Lo usan la consola (/starter/home) y la administración de Porttos (dashboard-panel) por app-tablero-administracion, como panel flotante,
      y la Torre de Control de Porttos dentro de su panel de configuración ([incrustado]); antes la Torre tenía su copia (widget-lobby-tcl).
      La app que traduce los nombres de sus widgets pasa [textoWidget] (el núcleo no importa las apps, regla 26).
*/
/* eslint-disable @typescript-eslint/no-explicit-any */
import { ChangeDetectionStrategy, Component, DestroyRef, EventEmitter, Input, OnChanges, Output, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { LocalStorageService, ThemeService, UploadFilesService } from 'src/app/theme/shared/service';

/** Un widget del catálogo con su estado en el tablero; `original` es la fila del maestro tal como llegó. */
interface WidgetCatalogo {
    codigoWidget: string;
    nombreWidget: string;
    descripcionWidget: string;
    categoria: string;
    imagen: string;
    activo: boolean;
    original: any;
}

/** Traduce el nombre o la descripción de un widget; devuelve el texto de la base si no hay traducción. */
export type TextoWidgetFn = (tipo: 'WIDGET' | 'WIDGET_DESCRIPCION', codigoWidget: string, texto: string) => string;

const esVerdadero = (v: unknown): boolean => v === true || v === 'true' || v === 1;
/** Sin el campo cuenta como sí: el tablero de la Torre pasa lo que está en pantalla, sin visible ni pestaña. */
const siNoViene = (v: unknown, cumple: boolean): boolean => v === undefined || v === null || cumple;

@Component({
    selector: 'app-widget-lobby',
    imports: [CommonModule, TranslateModule],
    templateUrl: './widget-lobby.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './widget-lobby.component.scss'
})
export class WidgetLobbyComponent implements OnChanges {
    @Input() visible = false;
    /** Catálogo de widgets que la sesión puede ver (PTL_WidgetsMaestro filtrado por rol). */
    @Input() widgetsMaster: any[] = [];
    /** Lo que hay en el tablero: { type | codigoWidget, pestana?, visible? }. */
    @Input() layoutActual: any[] = [];
    @Input() pestanaActual = '';
    /** true: va dentro de un panel de quien lo usa (Torre de Control); false: panel flotante a la derecha. */
    @Input() incrustado = false;
    @Input() textoWidget: TextoWidgetFn | null = null;

    @Output() cerrar = new EventEmitter<void>();
    @Output() toggleWidget = new EventEmitter<{ codigoWidget: string; seleccionado: boolean }>();
    /** Después de cada cambio: las filas del maestro que quedaron activas en la pestaña. */
    @Output() guardar = new EventEmitter<any[]>();

    public widgets: WidgetCatalogo[] = [];
    public categorias: string[] = [];
    public tabActiva = '';
    private readonly suscriptor: string;
    /** Tema vigente: escoge la imagen clara u oscura de cada widget. */
    private oscuro = false;

    constructor(
        private readonly _localStorageService: LocalStorageService,
        private readonly _uploadService: UploadFilesService,
        private readonly _themeService: ThemeService
    ) {
        this.suscriptor = this._localStorageService.getSuscriptorPlataformaLocalStorage();
        this.oscuro = this._themeService.isDarkThemeEnabled();
        // Al cambiar de tema con el catálogo abierto cambian solo las imágenes; las casillas quedan como están (CC-370)
        this._themeService.isDarkTheme$.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe((oscuro) => {
            if (oscuro === this.oscuro) return;
            this.oscuro = oscuro;
            this.widgets.forEach((w) => (w.imagen = this.imagenDe(w.original)));
        });
    }

    /** Imagen del widget en el tema vigente; si falta la de ese tema, la del otro; si no hay ninguna, la de por defecto. */
    private imagenDe(w: any): string {
        const archivo = this.oscuro ? w.imagenWidget_dark || w.imagenWidget_light : w.imagenWidget_light || w.imagenWidget_dark;
        return (archivo && this._uploadService.getFilePath(this.suscriptor, 'widgets', archivo)) || 'assets/images/widget-default.png';
    }

    ngOnChanges(): void {
        if (this.visible) this.procesarWidgets();
    }

    /** Widgets activos de la pestaña abierta (la pestaña viene en codigoPestana) con su casilla según el tablero. */
    procesarWidgets(): void {
        const enTablero = new Set(
            (this.layoutActual || [])
                .filter((l) => siNoViene(l.pestana, l.pestana === this.pestanaActual) && siNoViene(l.visible, esVerdadero(l.visible)))
                .map((l) => l.type || l.codigoWidget)
        );
        this.widgets = (this.widgetsMaster || [])
            .filter((w) => (w.codigoPestana || w.pestana) === this.pestanaActual && (esVerdadero(w.estadoWidget) || w.estado === 1))
            .map((w) => ({
                codigoWidget: w.codigoWidget,
                nombreWidget: w.nombreWidget || w.codigoWidget,
                descripcionWidget: w.descripcionWidget || '',
                categoria: String(w.nombreTipo || w.codigoTipo || 'WIDGETS').toUpperCase().trim(),
                imagen: this.imagenDe(w),
                activo: enTablero.has(w.codigoWidget),
                original: w
            }));
        this.categorias = [...new Set(this.widgets.map((w) => w.categoria))];
        if (!this.categorias.includes(this.tabActiva)) this.tabActiva = this.categorias[0] || '';
    }

    get widgetsFiltrados(): WidgetCatalogo[] {
        return this.widgets.filter((w) => w.categoria === this.tabActiva);
    }

    get activosEnCategoria(): number {
        return this.widgetsFiltrados.filter((w) => w.activo).length;
    }

    get todosCategoriaSeleccionados(): boolean {
        const lista = this.widgetsFiltrados;
        return lista.length > 0 && lista.every((w) => w.activo);
    }

    /** Algunos sí y otros no: la casilla «Todos» se muestra en estado intermedio. */
    get algunosCategoriaSeleccionados(): boolean {
        const n = this.activosEnCategoria;
        return n > 0 && n < this.widgetsFiltrados.length;
    }

    nombre(widget: WidgetCatalogo): string {
        return this.textoWidget ? this.textoWidget('WIDGET', widget.codigoWidget, widget.nombreWidget) : widget.nombreWidget;
    }

    descripcion(widget: WidgetCatalogo): string {
        return this.textoWidget ? this.textoWidget('WIDGET_DESCRIPCION', widget.codigoWidget, widget.descripcionWidget) : widget.descripcionWidget;
    }

    cambiarTab(categoria: string): void {
        this.tabActiva = categoria;
    }

    /** Toda la tarjeta prende o apaga el widget. */
    alternar(widget: WidgetCatalogo): void {
        this.fijar(widget, !widget.activo);
    }

    fijar(widget: WidgetCatalogo, seleccionado: boolean): void {
        if (this.aplicar(widget, seleccionado)) this.avisarGuardar();
    }

    /** Marca o desmarca todos los widgets del tipo activo; solo emite los que cambian y guarda una vez. */
    seleccionarCategoria(marcar: boolean): void {
        const cambiados = this.widgetsFiltrados.filter((w) => this.aplicar(w, marcar));
        if (cambiados.length) this.avisarGuardar();
    }

    private aplicar(widget: WidgetCatalogo, seleccionado: boolean): boolean {
        if (widget.activo === seleccionado) return false;
        widget.activo = seleccionado;
        this.toggleWidget.emit({ codigoWidget: widget.codigoWidget, seleccionado });
        return true;
    }

    private avisarGuardar(): void {
        this.guardar.emit(this.widgets.filter((w) => w.activo).map((w) => w.original));
    }

    /** Ícono por tipo de widget (KPI, GRAFICO, TABLA, MAPA, PANEL…). */
    iconoCategoria(categoria: string): string {
        const c = String(categoria || '').toUpperCase();
        if (c.includes('KPI')) return 'icon-hash';
        if (c.includes('GRAF')) return 'icon-bar-chart-2';
        if (c.includes('TABLA')) return 'icon-list';
        if (c.includes('MAPA')) return 'icon-map';
        if (c.includes('PANEL')) return 'icon-layout';
        return 'icon-grid';
    }

    cerrarPanel(): void {
        this.cerrar.emit();
    }
}
