/*
    Author: German Valencia
    Pattern: PLATAFORMA Service - Modo embebido (OT-014 fase 1, CC-109)
    Description: La web dentro de la app Porttos (tableta). `activo` solo si la página está en un marco y entró por /embebido
      (se recuerda en la pestaña); fuera de un marco la web es la de siempre.
      - esperarSesion(): avisa 'listo' cada segundo hasta que la app entregue la sesión (o se agote el tiempo).
      - avisar(): mensaje a la app (solo a sus orígenes).
      - cerrarSesion(motivo): una sola vez; borra la sesión de la pestaña y la app hace su cierre de siempre.
      - vigilarTema() (CC-184): manda a la app los colores del tema (navbar, tarjeta, texto, borde, oscuro) al entrar y cada vez que
        cambian, para que su menú lateral use el mismo esquema que la web.
      - canal (OT-017): 'tableta' (la web tal cual) o 'telefono' (rejilla de 4 columnas y layout propio). Lo fija la sesión que
        entrega la app y se recuerda en la pestaña; fuera del marco siempre 'tableta'. esTelefono = embebida y canal 'telefono'.
    Contrato y validaciones en plataforma/embebido/nucleo.
*/
import { Injectable, NgZone } from '@angular/core';
import { environment } from 'src/environments/environment';
import {
    CanalEmbebido, MotivoCierreEmbebido, SesionEntregada, canalEntregado, TipoMensajeWeb, esRutaEmbebida, leerSesionEntregada, mensajeParaApp,
    origenAppPermitido, origenesDestino, temaWeb
} from 'src/app/plataforma/embebido/nucleo';

const LLAVE_MODO = 'modoEmbebido';
const LLAVE_CANAL = 'canalEmbebido';

@Injectable({ providedIn: 'root' })
export class EmbebidoService {
    readonly activo: boolean;
    /** Motivo del cierre ya avisado (el primero gana: un 401 dispara varios interceptores). */
    cerrada: MotivoCierreEmbebido | null = null;

    constructor(private zona: NgZone) {
        this.activo = this.detectar();
    }

    /** Canal de la app que embebe la web; fuera del marco, 'tableta'. */
    get canal(): CanalEmbebido {
        if (!this.activo) return 'tableta';
        try { return canalEntregado(sessionStorage.getItem(LLAVE_CANAL)); } catch (_) { return 'tableta'; }
    }

    /** true solo dentro de la app en un teléfono (OT-017). La tableta y la web nunca. */
    get esTelefono(): boolean {
        return this.activo && this.canal === 'telefono';
    }

    fijarCanal(canal: CanalEmbebido): void {
        if (!this.activo) return;
        try { sessionStorage.setItem(LLAVE_CANAL, canalEntregado(canal)); } catch (_) { /* sin almacenamiento */ }
    }

    esperarSesion(tiempoMs = 20000): Promise<SesionEntregada> {
        return new Promise((resolver, rechazar) => {
            const alRecibir = (ev: MessageEvent) => {
                if (ev.source !== window.parent || !origenAppPermitido(ev.origin, environment.production)) return;
                const sesion = leerSesionEntregada(ev.data);
                if (!sesion) return;
                terminar();
                this.zona.run(() => resolver(sesion));
            };
            const listo = setInterval(() => this.avisar('listo'), 1000);
            const limite = setTimeout(() => { terminar(); this.zona.run(() => rechazar(new Error('La app no entregó la sesión.'))); }, tiempoMs);
            const terminar = () => { clearInterval(listo); clearTimeout(limite); window.removeEventListener('message', alRecibir); };
            window.addEventListener('message', alRecibir);
            this.avisar('listo');
        });
    }

    private temaAvisado = '';
    private vigilanteTema: MutationObserver | null = null;

    /** Colores del tema de la web hacia la app: ahora y en cada cambio de clase o estilo del body (tema claro/oscuro, color del navbar). */
    vigilarTema(): void {
        if (!this.activo || this.vigilanteTema || typeof document === 'undefined') return;
        const avisarSiCambio = () => {
            const cs = getComputedStyle(document.body);
            const tema = temaWeb({
                navbar: cs.getPropertyValue('--app-navbar-color'),
                tarjeta: cs.getPropertyValue('--card-background'),
                texto: cs.getPropertyValue('--text-color'),
                borde: cs.getPropertyValue('--border-color'),
                oscuro: document.body.classList.contains('dark-theme'),
            });
            const clave = JSON.stringify(tema);
            if (clave === this.temaAvisado) return;
            this.temaAvisado = clave;
            this.avisar('tema', { ...tema });
        };
        avisarSiCambio();
        try {
            this.vigilanteTema = new MutationObserver(() => avisarSiCambio());
            this.vigilanteTema.observe(document.body, { attributes: true, attributeFilter: ['class', 'style'] });
            this.vigilanteTema.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });
        } catch (_) { /* sin MutationObserver: queda el primer aviso */ }
    }

    avisar(tipo: TipoMensajeWeb, datos: Record<string, unknown> = {}): void {
        if (!this.activo) return;
        const mensaje = mensajeParaApp(tipo, datos);
        for (const origen of origenesDestino(this.origenPadre(), environment.production)) {
            try { window.parent.postMessage(mensaje, origen); } catch (_) { /* origen distinto: se descarta */ }
        }
    }

    /**
     * Informe de impacto (fase 3): dentro de la app, un documento (el PDF) no se descarga en el marco; la app lo abre en el navegador
     * del sistema. Devuelve false fuera de la app (la web lo abre ella misma).
     */
    abrirEnlace(url: string): boolean {
        if (!this.activo) return false;
        this.avisar('abrir-enlace', { url });
        return true;
    }

    /** Devuelve true si cerró (y avisó) ahora; false si no está embebida o ya se había cerrado. */
    cerrarSesion(motivo: MotivoCierreEmbebido): boolean {
        if (!this.activo || this.cerrada) return false;
        this.cerrada = motivo;
        try {
            sessionStorage.removeItem('currentUser');
            sessionStorage.removeItem('navsettings');
        } catch (_) { /* sin almacenamiento */ }
        this.avisar('cerrar-sesion', { motivo });
        return true;
    }

    private detectar(): boolean {
        let enMarco = false;
        try { enMarco = window.parent !== window; } catch (_) { enMarco = true; }
        try {
            if (!enMarco) { sessionStorage.removeItem(LLAVE_MODO); return false; }
            if (esRutaEmbebida(window.location.pathname)) sessionStorage.setItem(LLAVE_MODO, '1');
            return sessionStorage.getItem(LLAVE_MODO) === '1';
        } catch (_) {
            return enMarco && esRutaEmbebida(window.location.pathname);
        }
    }

    private origenPadre(): string {
        const ancestros = (window.location as Location & { ancestorOrigins?: DOMStringList }).ancestorOrigins;
        if (ancestros && ancestros.length > 0) return ancestros[0];
        try { return document.referrer ? new URL(document.referrer).origin : ''; } catch (_) { return ''; }
    }
}
