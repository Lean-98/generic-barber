import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ReglaFidelizacion {
  visitasRequeridas: number;
  descuentoPorcentaje: number;
}

export interface ClienteClub {
  idPersona: number;
  nombre: string;
  apellido: string;
  telefono: string | null;
  recibePromociones: boolean;
  /** Visitas ya hechas que suman. */
  visitas: number;
  /** Las del ciclo actual: de 0 a N-1. */
  visitasEnCiclo: number;
  proximaConDescuento: boolean;
  descuentosUsados: number;
  ultimaVisita: string | null;
  /** El próximo turno que ya tiene reservado. */
  proximoTurno: string | null;
}

@Injectable({ providedIn: 'root' })
export class FidelizacionService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/fidelizacion/clientes`;

  /** regla null = el programa está apagado. */
  clientes(): Observable<{ regla: ReglaFidelizacion | null; clientes: ClienteClub[] }> {
    return this.http.get<{ regla: ReglaFidelizacion | null; clientes: ClienteClub[] }>(this.apiUrl);
  }

  /** cliente null = todavía no tiene visitas que sumen. */
  cliente(idPersona: number): Observable<{ regla: ReglaFidelizacion | null; cliente: ClienteClub | null }> {
    return this.http.get<{ regla: ReglaFidelizacion | null; cliente: ClienteClub | null }>(`${this.apiUrl}/${idPersona}`);
  }
}
