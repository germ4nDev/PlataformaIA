/*
    Author: German Valencia
    Smart Widget PLT_ADM_MODULOS · Módulos de la consola (CC-351; usuario: «el tablero de administración de la plataforma con los módulos
    que ves en la captura»). Una tarjeta por módulo del menú de la suite abierta (el mismo menú que ve el usuario, con sus permisos), con
    su cifra clave (GET /api/tablero-consola/principal → modulos, por translateKey) y el acceso a cada una de sus pantallas.
*/
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { WidgetShellComponent } from 'src/app/theme/shared/components/widget-shell/widget-shell.component';
import { NavigationItem } from 'src/app/theme/shared/_helpers/models/Navigation.model';
import { ID_INICIO_MENU, LocalStorageService, NavigationService } from 'src/app/theme/shared/service';
import { EnfoqueWidgetService } from 'src/app/theme/shared/service/tableros/enfoque-widget.service';
import { TableroConsolaService } from 'src/app/theme/shared/service/tableros/tablero-consola.service';
import { ConsolaWidgetBase, numeroConsola } from '../consola-widget.base';
import { EstadoConsolaComponent } from '../estado-consola/estado-consola.component';

/** Qué cuenta la cifra de cada módulo raíz (translateKey del módulo → llave de la leyenda). */
const LEYENDA_MODULO: Readonly<Record<string, string>> = {
    ACTIVIDADES: 'STARTER.WIDGETS_CONSOLA.MODULOS_CONSOLA.ACTIVE_ACTIVITIES',
    APLICACIONES: 'STARTER.WIDGETS_CONSOLA.ACTIVE_APPLICATIONS',
    AUTENTICACION: 'STARTER.WIDGETS_CONSOLA.ACTIVE_SESSIONS',
    BIBLIOTECA: 'STARTER.WIDGETS_CONSOLA.MODULOS_CONSOLA.ACTIVE_LIBRARIES',
    LOGS: 'STARTER.WIDGETS_CONSOLA.RECORDS_IN_7_DAYS',
    PAQUETES: 'STARTER.WIDGETS_CONSOLA.MODULOS_CONSOLA.ACTIVE_PACKAGES',
    SERVIDORES: 'STARTER.WIDGETS_CONSOLA.MODULOS_CONSOLA.ACTIVE_SERVERS',
    SITIOS: 'STARTER.WIDGETS_CONSOLA.MODULOS_CONSOLA.ACTIVE_SITES',
    SUSCRIPTORES: 'STARTER.WIDGETS_CONSOLA.ACTIVE_SUBSCRIBERS',
    SISTEMA: 'STARTER.WIDGETS_CONSOLA.MODULOS_CONSOLA.ACTIVE_PARAMETERS',
    TICKETS: 'COMMON.OPEN_TICKETS',
    USUARIOS: 'COMMON.ACTIVE_USERS',
    UTILIDADES: 'STARTER.WIDGETS_CONSOLA.MODULOS_CONSOLA.ACTIVE_WIDGETS',
};

const MAX_ENLACES = 4;

interface TarjetaModulo {
    id: string;
    titulo: string;
    icono: string;
    url?: string;
    cifra: string;
    leyenda: string;
    enlaces: NavigationItem[];
    mas: number;
}

@Component({
    selector: 'app-modulos-consola',
    imports: [CommonModule, TranslateModule, WidgetShellComponent, EstadoConsolaComponent],
    templateUrl: './modulos-consola.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './modulos-consola.component.scss'
})
export class ModulosConsolaComponent extends ConsolaWidgetBase implements OnInit, OnDestroy {
    public tarjetas: TarjetaModulo[] = [];
    private menu: NavigationItem[] = [];
    private conteos: Record<string, number | null> = {};
    private subMenu?: Subscription;

    constructor(tablero: TableroConsolaService, enfoqueService: EnfoqueWidgetService, cdr: ChangeDetectorRef,
        private readonly _navigation: NavigationService, private readonly _localStorage: LocalStorageService) {
        super(tablero, enfoqueService, cdr);
    }

    override ngOnInit(): void {
        super.ngOnInit();
        this.subMenu = this._navigation.menuItems$.subscribe((menu) => {
            // El menú es [suite] con sus módulos; «Inicio» (sin módulo) no lleva tarjeta
            this.menu = (menu[0]?.children || []).filter((m) => m.id !== ID_INICIO_MENU);
            this.armar();
            this.cdr.detectChanges();
        });
    }

    override ngOnDestroy(): void {
        super.ngOnDestroy();
        this.subMenu?.unsubscribe();
    }

    protected alRecibir(): void {
        this.conteos = this.principal?.modulos || {};
        this.armar();
    }

    /** translateKey del módulo por su código (la sesión trae los módulos de la aplicación). */
    private llaveDe(codigoModulo: string): string {
        const modulos: Array<{ codigoModulo: string; translateKey: string }> = (this._localStorage.getNavSettingsLocalStorage() as any)?.aplicacion?.modulos || [];
        return modulos.find((m) => m.codigoModulo === codigoModulo)?.translateKey || '';
    }

    private armar(): void {
        this.tarjetas = this.menu.map((m) => {
            const llave = this.llaveDe(m.id);
            const hijos = (m.children || []).filter((h) => !h.hidden && h.url);
            const tieneCifra = Object.prototype.hasOwnProperty.call(this.conteos, llave);
            return {
                id: m.id,
                titulo: m.title,
                icono: m.icon || 'feather icon-folder',
                url: m.url,
                cifra: tieneCifra ? numeroConsola(this.conteos[llave]) : '',
                leyenda: tieneCifra ? LEYENDA_MODULO[llave] || '' : '',
                enlaces: hijos.slice(0, MAX_ENLACES),
                mas: Math.max(0, hijos.length - MAX_ENLACES),
            };
        });
    }

    abrir(item: { id: string; url?: string }): void {
        if (item.url) this._navigation.navigateNodoMenu(item);
    }

    /** Sin pantalla propia: abre la primera de sus pantallas. */
    abrirTarjeta(t: TarjetaModulo): void {
        this.abrir(t.url ? t : t.enlaces[0] || t);
    }
}
