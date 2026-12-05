/*
    Author: German Valencia
    Servicio: Tablero de administración de la consola de la Plataforma (CC-351; motor de tableros, núcleo).
      - principal$: GET /api/tablero-consola/principal cada 60 s, una sola consulta compartida por los widgets de «Principal».
      - sistema$:   GET /api/tablero-consola/sistema cada 30 s, compartida por los widgets de «Sistema».
      Se detienen cuando ningún widget las escucha. Un fallo no borra el último dato bueno: se informa en `error`.
*/
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, timer } from 'rxjs';
import { catchError, map, scan, shareReplay, switchMap } from 'rxjs/operators';
import { environment } from 'src/environments/environment';

export type SemaforoConsola = 'verde' | 'amarillo' | 'rojo' | 'gris' | null;
export type CanalSesion = 'computador' | 'tableta' | 'telefono' | 'otro';

/** Un número en null = su fuente falló (va en «parcial»): se pinta «—», nunca 0 (regla 12). */
export interface VistaPrincipalConsola {
  generado: string;
  kpis: {
    suscriptoresActivos: number | null; suscriptoresTotal: number | null; usuariosActivos: number | null; usuariosEnLinea: number | null;
    sesionesActivas: number | null; sesionesHoy: number | null; licenciasActivas: number | null; licenciasPorVencer: number | null;
    ticketsAbiertos: number | null; ticketsTotal: number | null; aplicacionesActivas: number | null; modulosActivos: number | null;
  };
  /** Conteo por módulo raíz del menú (su translateKey). */
  modulos: Record<string, number | null>;
  sesionesPorDia: { dias: string[]; series: Record<CanalSesion, number[]> } | null;
  ticketsPorEstado: Array<{ estado: string | null; n: number }> | null;
  pagosPorMes: { meses: string[]; montos: number[]; pagos: number[] } | null;
  suscriptores: Array<{ codigo: string; nombre: string; usuarios: number; licencias: number; proximoPago: string | null;
    diasParaPago: number | null; semaforo: SemaforoConsola; activo: boolean }> | null;
  parcial: string[];
}

export interface TiempoRuta { ruta: string; n: number; p50: number; p95: number; max: number; ultima: string | null; semaforo: SemaforoConsola }

export interface VistaSistemaConsola {
  generado: string;
  kpis: {
    baseDatos: { ok: boolean; ms: number | null } | null; rutasLentas: number | null; rutasMedidas: number | null; muestras: number | null;
    peorP95: number | null; memoriaMb: number | null; activoHoras: number | null; logs7d: number | null;
  };
  tiempos: TiempoRuta[] | null;
  logsPorDia: { dias: string[]; n: number[] } | null;
  tablas: Array<{ tabla: string; filas: number }> | null;
  infraestructura: { servidores: number; conexiones: number } | null;
  parcial: string[];
}

export interface EstadoVistaConsola<T> { datos: T | null; error: string | null; }

@Injectable({ providedIn: 'root' })
export class TableroConsolaService {
  private readonly url = `${environment.apiUrl}/tablero-consola`;

  readonly principal$: Observable<EstadoVistaConsola<VistaPrincipalConsola>> = this.sondeo<VistaPrincipalConsola>('principal', 60000);
  readonly sistema$: Observable<EstadoVistaConsola<VistaSistemaConsola>> = this.sondeo<VistaSistemaConsola>('sistema', 30000);

  constructor(private http: HttpClient) { }

  /** GET /api/tablero-consola/<vista> cada `cadaMs`, compartido; si una consulta falla se conserva el último dato bueno. */
  private sondeo<T>(vista: string, cadaMs: number): Observable<EstadoVistaConsola<T>> {
    return timer(0, cadaMs).pipe(
      switchMap(() => this.http.get<Record<string, unknown>>(`${this.url}/${vista}`).pipe(
        map((r) => ({ datos: (r[vista] as T) ?? null, error: null as string | null })),
        catchError((e) => of({ datos: null as T | null, error: String(e?.error?.msg || e?.message || 'error') })),
      )),
      scan((prev: EstadoVistaConsola<T>, sig: EstadoVistaConsola<T>) => ({ datos: sig.datos ?? prev.datos, error: sig.error }),
        { datos: null, error: null } as EstadoVistaConsola<T>),
      shareReplay({ bufferSize: 1, refCount: true }),
    );
  }
}
