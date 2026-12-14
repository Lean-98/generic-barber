import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ClienteClub, FidelizacionService, ReglaFidelizacion } from '../../shared/services/fidelizacion.service';
import { FechaArPipe } from '../../shared/pipes/fecha-ar.pipe';
import { IconComponent } from '../../shared/ui/icon.component';
import { mensajeDeErrorHttp } from '../../shared/utils/error-http.util';
import { whatsappDeTelefono } from '../../shared/utils/whatsapp.util';

/** Para buscar sin importar mayúsculas ni tildes. */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

@Component({
  selector: 'app-fidelizacion',
  standalone: true,
  imports: [FormsModule, RouterLink, FechaArPipe, IconComponent],
  template: `
    <div class="space-y-6 text-base-content">
      <div>
        <h1 class="text-3xl font-medium tracking-tight">Fidelización</h1>
        <p class="text-base-content/60 mt-1">
          @if (regla(); as r) {
            Cada {{ r.visitasRequeridas }} visitas, {{ r.descuentoPorcentaje }}% de descuento. Los más cercanos al descuento, primero.
          } @else {
            Cuántas visitas lleva cada cliente en el club
          }
        </p>
      </div>

      @if (error()) {
        <div class="alert alert-error"><app-icon name="alert-circle" [size]="18" /><span>{{ error() }}</span></div>
      } @else if (cargando()) {
        <div class="flex justify-center py-16"><span class="loading loading-spinner loading-lg text-primary"></span></div>
      } @else if (!regla()) {
        <div class="card bg-base-100 shadow-sm">
          <div class="card-body items-center py-12 text-center">
            <app-icon name="star" [size]="40" className="text-base-content/60" />
            <p class="font-medium">El programa de fidelización está apagado</p>
            <p class="text-sm text-base-content/60">Activalo y elegí cada cuántas visitas hay descuento.</p>
            <a routerLink="/configuracion/marca" class="btn btn-primary mt-2">Ir a Marca</a>
          </div>
        </div>
      } @else {
        <div class="flex flex-wrap items-center gap-3">
          <input
            type="search"
            class="input input-bordered w-full sm:w-80"
            [(ngModel)]="filtro"
            name="filtro"
            placeholder="Buscar por nombre..."
            aria-label="Buscar cliente por nombre"
          />
          <label class="label cursor-pointer gap-2 rounded-lg border bg-base-100 px-4 py-2 shadow-sm">
            <span class="label-text text-sm">Solo con descuento en la próxima ({{ conDescuento() }})</span>
            <input type="checkbox" class="toggle toggle-sm toggle-primary" [(ngModel)]="soloProximos" name="soloProximos" />
          </label>
        </div>

        <div class="card bg-base-100 shadow-sm">
          <div class="card-body">
            <div class="overflow-x-auto">
              <table class="table">
                <thead>
                  <tr>
                    <th>Cliente</th>
                    <th>Avance</th>
                    <th class="text-right">Visitas</th>
                    <th class="text-right">Descuentos usados</th>
                    <th>Última visita</th>
                    <th>Próximo turno</th>
                    <th class="text-right">Avisar</th>
                  </tr>
                </thead>
                <tbody>
                  @for (c of visibles(); track c.idPersona) {
                    <tr class="hover:bg-base-200/50">
                      <td class="font-medium">{{ c.nombre }} {{ c.apellido }}</td>
                      <td>
                        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span class="tabular-nums whitespace-nowrap">{{ c.visitasEnCiclo }} de {{ regla()!.visitasRequeridas }}</span>
                          @if (c.proximaConDescuento) {
                            <span class="badge badge-primary badge-sm whitespace-nowrap">Próxima visita con descuento</span>
                          } @else {
                            <progress class="progress progress-primary w-24" [value]="c.visitasEnCiclo" [max]="regla()!.visitasRequeridas" aria-hidden="true"></progress>
                          }
                        </div>
                      </td>
                      <td class="text-right tabular-nums">{{ c.visitas }}</td>
                      <td class="text-right tabular-nums">{{ c.descuentosUsados }}</td>
                      <td class="whitespace-nowrap text-sm">{{ c.ultimaVisita | fechaAr }}</td>
                      <td class="whitespace-nowrap text-sm">{{ c.proximoTurno | fechaAr: 'cortaHora' }}</td>
                      <td class="text-right">
                        @if (linkWhatsapp(c); as link) {
                          <a [href]="link" target="_blank" rel="noopener" class="btn btn-ghost btn-sm text-success" title="Avisar por WhatsApp" [attr.aria-label]="'Avisar a ' + c.nombre + ' por WhatsApp'">
                            <app-icon name="whatsapp" [size]="16" />
                          </a>
                        } @else {
                          <span class="text-base-content/60">—</span>
                        }
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="7" class="py-12 text-center text-base-content/60">
                        @if (clientes().length) {
                          Ningún cliente coincide con la búsqueda.
                        } @else {
                          Todavía nadie tiene visitas. Suman los turnos completados de los servicios marcados como "Cuenta para el programa de fidelización".
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <p class="mt-2 text-xs text-base-content/60">
              Cuenta los turnos completados; los reservados suman cuando se completan. El descuento se aplica solo al completar el turno que corresponde.
              El botón de WhatsApp aparece cuando la próxima visita tiene descuento, si el cliente tiene teléfono y acepta promociones.
            </p>
          </div>
        </div>
      }
    </div>
  `,
})
export class FidelizacionComponent implements OnInit {
  private readonly fidelizacionService = inject(FidelizacionService);

  regla = signal<ReglaFidelizacion | null>(null);
  clientes = signal<ClienteClub[]>([]);
  cargando = signal(true);
  error = signal('');
  filtro = signal('');
  soloProximos = signal(false);

  conDescuento = computed(() => this.clientes().filter((c) => c.proximaConDescuento).length);
  visibles = computed(() => {
    const texto = normalizar(this.filtro().trim());
    return this.clientes().filter(
      (c) => (!this.soloProximos() || c.proximaConDescuento) && normalizar(`${c.nombre} ${c.apellido}`).includes(texto),
    );
  });

  ngOnInit(): void {
    this.fidelizacionService.clientes().subscribe({
      next: (res) => {
        this.regla.set(res.regla);
        this.clientes.set(res.clientes);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(mensajeDeErrorHttp(err, 'No se pudo cargar el avance de los clientes'));
        this.cargando.set(false);
      },
    });
  }

  linkWhatsapp(c: ClienteClub): string | null {
    const regla = this.regla();
    if (!regla || !c.proximaConDescuento || !c.recibePromociones) return null;
    const premio = `tenés ${regla.descuentoPorcentaje}% de descuento por ser parte del club`;
    const mensaje = c.proximoTurno
      ? `¡Hola ${c.nombre}! En tu próximo turno ${premio}. ¡Te esperamos!`
      : `¡Hola ${c.nombre}! En tu próxima visita ${premio}. Reservá tu turno acá: ${window.location.origin}/reservar`;
    return whatsappDeTelefono(c.telefono, mensaje);
  }
}
