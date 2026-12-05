import { TranslateModule } from '@ngx-translate/core';
import { Component, EventEmitter, OnInit, Output, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { GradientConfig } from 'src/app/app-config';
import { NavRightComponent } from './nav-right/nav-right.component';
import { ThemeService } from 'src/app/theme/shared/service/theme.service';
import { LocalStorageService, UploadFilesService } from 'src/app/theme/shared/service';
import { NavSettings } from 'src/app/theme/shared/_helpers/models/navSettings.model';

@Component({
    selector: 'app-nav-bar',
    imports: [TranslateModule, CommonModule, RouterModule, NavRightComponent],
    templateUrl: './nav-bar.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./nav-bar.component.scss']
})
export class NavBarComponent implements OnInit {
    gradientConfig = GradientConfig;
    navbarColor: string = '#346BA6';
    menuClass = false;
    collapseStyle = 'none';
    windowWidth = window.innerWidth;
    @Output() NavCollapse = new EventEmitter<void>();
    @Output() NavCollapsedMob = new EventEmitter<void>();
    logoEmpresa: string = 'assets/images/logo.png';
    suscriptor: string = '';

    constructor(
        private themeService: ThemeService,
        private _localStorage: LocalStorageService,
        private _uploadService: UploadFilesService,
        private _themeService: ThemeService
    ) {
        console.log('abriendo navbar');
        this.suscriptor = this._localStorage.getSuscriptorPlataformaLocalStorage();
    }

    ngOnInit(): void {
        const navSettings: any = this._localStorage.getObject('navsettings');
        console.log('navsettings en el navbar', navSettings);
        // const dark = 'assets/tablero-control/logoUIPorttosDK.png'
        // const soft = 'assets/tablero-control/logoUIPorttosWT.png'
        // CC-351: sin aplicación o sin imagen se ve el logo de la Plataforma (antes la imagen salía rota)
        const aplicacion = navSettings?.aplicacion;
        const dark = aplicacion?.imagenUIB ? this._uploadService.getFilePath(this.suscriptor, 'aplicaciones', aplicacion.imagenUIB) : '';
        this.logoEmpresa = dark || NavBarComponent.LOGO_RESPALDO;

        this.themeService.navbarColor$.subscribe((color) => {
            this.navbarColor = color;
        });
    }

    static readonly LOGO_RESPALDO = 'assets/images/logo.png';

    /** La imagen de la aplicación no cargó (archivo que no está en el servidor): logo de la Plataforma, una sola vez. */
    usarLogoDeRespaldo(): void {
        if (this.logoEmpresa !== NavBarComponent.LOGO_RESPALDO) this.logoEmpresa = NavBarComponent.LOGO_RESPALDO;
    }

    toggleMobOption(): void {
        this.menuClass = !this.menuClass;
        this.collapseStyle = this.menuClass ? 'block' : 'none';
    }

    navCollapse(): void {
        if (this.windowWidth >= 992) {
            this.NavCollapse.emit();
        }
    }

    toggleSidebar() {
        this.gradientConfig.collapseMenu = !this.gradientConfig.collapseMenu;
    }
}
