import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ReservasPublicasService, ClienteExistenteResponse, FormaPagoPublica } from '../../shared/services/reservas-publicas.service';
import { ServiciosService } from '../../shared/services/servicios.service';
import { Servicio } from '../../shared/models/servicio.model';
import { IconComponent } from '../../shared/ui/icon.component';
import { FechaArPipe } from '../../shared/pipes/fecha-ar.pipe';
import { PesosPipe } from '../../shared/pipes/pesos.pipe';
import { EmailValidoPipe, EMAIL_REGEX } from '../../shared/pipes/email-valido.pipe';
import { BrandingService } from '../../core/services/branding.service';
import { fechaLocal } from '../../shared/utils/fecha-local.util';
import { mensajeDeErrorHttp } from '../../shared/utils/error-http.util';
import { EDAD_MINIMA_RESERVA_ONLINE, fechaNacimientoMaxima } from '../../shared/utils/fecha-nacimiento.util';
import { reglaClub } from '../../shared/utils/fidelizacion.util';

@Component({
  selector: 'app-reservar',
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent, FechaArPipe, PesosPipe, EmailValidoPipe],
  template: `
    <div class="min-h-screen bg-base-200 py-8 px-4 md:py-12 text-base-content">
      <div class="mx-auto max-w-4xl space-y-8">

        <a routerLink="/" class="btn btn-ghost btn-sm -mb-4 gap-2">
          <app-icon name="arrow-left" [size]="16" />
          Volver al inicio
        </a>

        <!-- Header -->
        <div class="text-center space-y-3">
          @if (branding().logoUrl || branding().iconoUrl; as url) {
            <img [src]="url" [alt]="branding().nombre" class="mx-auto h-16 w-16 rounded-2xl object-cover" />
          } @else {
            <div class="avatar placeholder mx-auto">
              <div class="bg-primary text-primary-content w-16 rounded-2xl">
                <app-icon name="scissors" [size]="32" />
              </div>
            </div>
          }
          <p class="text-sm font-medium uppercase tracking-[0.15em] text-primary">{{ branding().nombre }}</p>
          <h1 class="text-3xl font-medium tracking-tight md:text-4xl">Reservar Turno</h1>
          <p class="text-base-content/60 max-w-md mx-auto">Seleccioná los servicios, fecha y horario para tu turno.</p>
        </div>

        <!-- Paso 1: Servicios -->
        <div class="card bg-base-100 shadow-sm">
          <div class="card-body">
            <div class="mb-4 flex items-center gap-3">
              <div class="bg-primary text-primary-content flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">1</div>
              <h2 class="card-title text-lg">Seleccionar servicios</h2>
            </div>
            
            <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              @for (servicio of servicios(); track servicio.idServicio) {
                <div 
                  class="card cursor-pointer border-2 transition-all hover:shadow-md"
                  [class.border-primary]="servicioSeleccionado(servicio.idServicio)"
                  [class.bg-primary/5]="servicioSeleccionado(servicio.idServicio)"
                  [class.border-base-300]="!servicioSeleccionado(servicio.idServicio)"
                  (click)="toggleServicio(servicio)"
                >
                  <div class="card-body p-4">
                    <div class="flex items-start justify-between gap-3">
                      <div>
                        <p class="font-semibold">{{ servicio.nombre }}</p>
                        <p class="text-sm text-base-content/60 flex items-center gap-1">
                          <app-icon name="clock" [size]="14" />
                          {{ servicio.duracionMinutos }} min
                        </p>
                        @if (club() && servicio.cuentaParaFidelizacion) {
                          <span class="badge badge-primary badge-outline badge-sm mt-2 gap-1">
                            <app-icon name="star" [size]="10" />
                            Suma al club
                          </span>
                        }
                      </div>
                      @if (descuentoDe(servicio.idServicio); as d) {
                        <p class="tabular-nums text-right font-semibold text-primary">
                          <span class="block text-sm font-normal text-base-content/60 line-through">{{ servicio.precio | pesos }}</span>
                          {{ +servicio.precio * (1 - d.porcentaje / 100) | pesos }}
                          <span class="block text-xs font-normal text-base-content/60">{{ d.porcentaje }}% {{ d.esClub ? 'del club' : 'del cupón' }}</span>
                        </p>
                      } @else {
                        <p class="tabular-nums font-semibold text-primary">{{ servicio.precio | pesos }}</p>
                      }
                    </div>
                    @if (servicioSeleccionado(servicio.idServicio)) {
                      <div class="mt-4 flex items-center gap-2">
                        <label class="text-sm font-medium">Cantidad:</label>
                        <input 
                          type="number" 
                          min="1" 
                          class="input input-bordered input-sm w-20"
                          [(ngModel)]="cantidades()[servicio.idServicio]"
                          (click)="$event.stopPropagation()"
                        />
                        <div class="ml-auto text-primary">
                          <app-icon name="check-circle" [size]="20" />
                        </div>
                      </div>
                    }
                  </div>
                </div>
              }
            </div>
            
            @if (serviciosSeleccionados().length > 0) {
              <div class="mt-6 flex items-center justify-between rounded-box bg-base-200/50 p-4">
                <span class="text-sm text-base-content/70">Duración total: <strong>{{ duracionTotal() }} min</strong></span>
                <span class="font-display tabular-nums text-lg font-semibold">
                  Total:
                  @if (totalConDescuento() < totalPrecio()) {
                    <span class="text-sm font-normal text-base-content/50 line-through">{{ totalPrecio() | pesos }}</span>
                    {{ totalConDescuento() | pesos }}
                  } @else {
                    {{ totalPrecio() | pesos }}
                  }
                </span>
              </div>
            }
          </div>
        </div>

        <!-- Paso 2: Fecha -->
        @if (serviciosSeleccionados().length > 0) {
          <div class="card bg-base-100 shadow-sm">
            <div class="card-body">
              <div class="mb-4 flex items-center gap-3">
                <div class="bg-primary text-primary-content flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">2</div>
                <h2 class="card-title text-lg">Seleccionar fecha</h2>
              </div>
              
              <div class="mb-4 flex items-center justify-center gap-3">
                <button class="btn btn-outline btn-sm gap-2" (click)="cambiarSemana(-1)">
                  <app-icon name="arrow-left" [size]="16" />
                  Anterior
                </button>
                <span class="font-semibold min-w-[200px] text-center">{{ semanaLabel() }}</span>
                <button class="btn btn-outline btn-sm gap-2" (click)="cambiarSemana(1)">
                  Siguiente
                  <app-icon name="arrow-right" [size]="16" />
                </button>
              </div>
              
              <div class="grid grid-cols-7 gap-2">
                @for (dia of diasSemana(); track dia.fecha) {
                  <div class="space-y-2">
                    <div class="text-center text-xs font-medium uppercase tracking-wide text-base-content/60">
                      {{ dia.nombre }}
                    </div>
                    <button 
                      class="btn w-full"
                      [class.btn-primary]="fechaSeleccionada() === dia.fecha"
                      [class.btn-outline]="fechaSeleccionada() !== dia.fecha"
                      [class.opacity-50]="!dia.habilitado"
                      [disabled]="!dia.habilitado"
                      (click)="dia.habilitado && seleccionarFecha(dia.fecha)"
                    >
                      <span class="text-lg font-bold">{{ dia.diaNumero }}</span>
                    </button>
                  </div>
                }
              </div>
            </div>
          </div>
        }

        <!-- Paso 3: Horario -->
        @if (fechaSeleccionada()) {
          <div class="card bg-base-100 shadow-sm">
            <div class="card-body">
              <div class="mb-4 flex items-center gap-3">
                <div class="bg-primary text-primary-content flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">3</div>
                <h2 class="card-title text-lg">Seleccionar horario</h2>
              </div>
              <p class="text-sm text-base-content/60 mb-4">Slots disponibles para {{ fechaSeleccionada() | fechaAr:'completa':true }}</p>
              
              @if (slots().length > 0) {
                <div class="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                  @for (slot of slots(); track slot) {
                    <button 
                      class="btn"
                      [class.btn-primary]="slotSeleccionado() === slot"
                      [class.btn-outline]="slotSeleccionado() !== slot"
                      (click)="seleccionarSlot(slot)"
                    >
                      {{ slot | fechaAr:'hora' }}
                    </button>
                  }
                </div>
              } @else {
                <div class="rounded-box border border-dashed p-8 text-center text-base-content/60">
                  <app-icon name="calendar" [size]="32" className="mx-auto mb-2" />
                  <p>No hay horarios disponibles para esta fecha.</p>
                  <p class="text-sm">Probá con otra fecha.</p>
                </div>
              }
            </div>
          </div>
        }

        <!-- Paso 4: Datos -->
        @if (slotSeleccionado()) {
          <div class="card bg-base-100 shadow-sm">
            <div class="card-body">
              <div class="mb-4 flex items-center gap-3">
                <div class="bg-primary text-primary-content flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">4</div>
                <h2 class="card-title text-lg">Tus datos</h2>
              </div>
              
              <div class="form-control">
                <label class="label">
                  <span class="label-text font-medium">Email</span>
                </label>
                <input
                  type="email"
                  class="input input-bordered w-full"
                  [ngModel]="email()"
                  (ngModelChange)="onEmailChange($event)"
                  name="email"
                  placeholder="tu@email.com"
                  required
                  (blur)="verificarEmail()"
                />
                @if (email() && !(email() | emailValido)) {
                  <label class="label"><span class="label-text-alt text-error">Ingresá un email válido</span></label>
                } @else if (verificandoCliente()) {
                  <label class="label"><span class="label-text-alt flex items-center gap-1 text-base-content/60"><app-icon name="loader" [size]="12" className="animate-spin" /> Verificando...</span></label>
                }
              </div>

              @if (clienteExistente()?.existe) {
                <div class="alert alert-success mt-4">
                  <app-icon name="check-circle" [size]="18" />
                  <span>
                    ¡Hola {{ clienteExistente()!.nombre }}! Ya sos cliente,
                    {{ clienteExistente()!.faltaFechaNacimiento ? 'solo te pedimos tu cumpleaños si querés dejarlo.' : 'no hace falta que completes más datos.' }}
                  </span>
                </div>
                <button type="button" class="btn btn-ghost btn-xs mt-1" (click)="cambiarEmail()">¿No sos vos? Usar otro email</button>
                @if (clienteExistente()!.fidelizacion; as f) {
                  <div class="mt-3 rounded-lg border border-primary/30 bg-primary/5 p-4">
                    <p class="flex items-center gap-2 font-semibold">
                      <app-icon name="star" [size]="16" className="text-primary" />
                      @if (f.proximaConDescuento) {
                        ¡Tu próxima visita tiene {{ f.descuentoPorcentaje }}% de descuento!
                      } @else {
                        Llevás {{ f.visitasEnCiclo }} de {{ f.visitasRequeridas }} visitas en el club
                      }
                    </p>
                    @if (f.visitasRequeridas <= 12) {
                      <div class="mt-2 flex gap-1.5" aria-hidden="true">
                        @for (i of puntosClub(f.visitasRequeridas); track i) {
                          <span class="h-3 w-3 rounded-full" [class.bg-primary]="i < f.visitasEnCiclo || (f.proximaConDescuento && i === f.visitasRequeridas - 1)" [class.bg-base-300]="!(i < f.visitasEnCiclo || (f.proximaConDescuento && i === f.visitasRequeridas - 1))"></span>
                        }
                      </div>
                    }
                    <p class="mt-2 text-xs text-base-content/60">
                      @if (f.proximaConDescuento) {
                        Se aplica al cobrar, si reservás un servicio que suma al club.
                      } @else {
                        Te {{ f.visitasRequeridas - f.visitasEnCiclo === 1 ? 'falta 1 visita' : 'faltan ' + (f.visitasRequeridas - f.visitasEnCiclo) + ' visitas' }} para tu {{ f.descuentoPorcentaje }}% de descuento.
                      }
                      Contamos tus visitas hechas y los turnos que ya tenés reservados.
                    </p>
                  </div>
                }
              } @else if (clienteExistente()) {
                <div class="grid gap-4 md:grid-cols-2 mt-4">
                  <div class="form-control">
                    <label class="label">
                      <span class="label-text font-medium">Nombre</span>
                    </label>
                    <input type="text" class="input input-bordered w-full" [(ngModel)]="nombre" name="nombre" placeholder="Tu nombre" required />
                  </div>
                  <div class="form-control">
                    <label class="label">
                      <span class="label-text font-medium">Apellido</span>
                    </label>
                    <input type="text" class="input input-bordered w-full" [(ngModel)]="apellido" name="apellido" placeholder="Tu apellido" required />
                  </div>
                  <div class="form-control md:col-span-2">
                    <label class="label">
                      <span class="label-text font-medium">Teléfono</span>
                    </label>
                    <input type="tel" inputmode="tel" class="input input-bordered w-full" [(ngModel)]="telefono" name="telefono" placeholder="351 1234567" />
                    <label class="label"><span class="label-text-alt text-base-content/60">Con código de área, sin el 0 ni el 15. Ej: 351 1234567</span></label>
                  </div>
                </div>
              }

              @if (clienteExistente() && !clienteExistente()!.existe && club(); as regla) {
                <div class="mt-4 flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
                  <app-icon name="star" [size]="16" className="mt-0.5 shrink-0 text-primary" />
                  <span>Sumate al club: cada {{ regla.visitasRequeridas }} visitas tenés {{ regla.descuento }} de descuento. Suman los servicios marcados con la estrella.</span>
                </div>
              }

              @if (pedirCumpleanos()) {
                <div class="form-control mt-4">
                  <label class="label">
                    <span class="label-text font-medium">Fecha de cumpleaños (opcional)</span>
                  </label>
                  <input
                    type="date"
                    class="input input-bordered w-full"
                    [(ngModel)]="fechaNacimiento"
                    name="fechaNacimiento"
                    min="1900-01-01"
                    [max]="nacimientoMax"
                    [class.input-error]="revisarNacimiento()"
                  />
                  @if (revisarNacimiento()) {
                    <p class="mt-1 text-sm text-error">Revisá el año de tu nacimiento: la edad mínima es {{ edadMinima }} años.</p>
                  }
                  <label class="label">
                    <span class="label-text-alt text-base-content/60">
                      <app-icon name="star" [size]="12" className="inline -mt-0.5" />
                      La usamos solo para hacerte un beneficio en tu cumpleaños.
                    </span>
                  </label>
                </div>
              }

              @if (clienteExistente() && !clienteExistente()!.existe) {
                <label class="label mt-2 cursor-pointer items-start justify-start gap-3">
                  <input type="checkbox" class="checkbox checkbox-primary checkbox-sm mt-0.5" [(ngModel)]="recibePromociones" name="recibePromociones" />
                  <span class="label-text text-sm">
                    Quiero recibir beneficios y promociones por email, como el regalo de cumpleaños. Me puedo dar de baja cuando quiera.
                  </span>
                </label>
              }

              <div class="form-control mt-2">
                <label class="label">
                  <span class="label-text font-medium">¿Tenés un cupón de descuento?</span>
                </label>
                @if (cuponAplicado() && clubCubreTodo()) {
                  <div class="alert alert-info py-3">
                    <app-icon name="star" [size]="18" />
                    <span>
                      Esta visita ya tiene <strong>{{ clienteExistente()!.fidelizacion!.descuentoPorcentaje }}% por el club</strong>: pagás <strong>{{ totalConDescuento() | pesos }}</strong>.
                      Tu cupón <strong class="font-mono">{{ cuponAplicado()!.codigo }}</strong> no se gasta: podés usarlo en otra reserva hasta el {{ cuponAplicado()!.hasta }}.
                    </span>
                  </div>
                } @else if (cuponAplicado(); as c) {
                  <div class="alert alert-success py-3">
                    <app-icon name="tag" [size]="18" />
                    <span>
                      Cupón <strong class="font-mono">{{ c.codigo }}</strong> aplicado: {{ c.descuentoPorcentaje }}% de descuento.
                      Total con descuento: <strong>{{ totalConDescuento() | pesos }}</strong>.
                    </span>
                    <button type="button" class="btn btn-ghost btn-xs" (click)="quitarCupon()">Quitar</button>
                  </div>
                } @else {
                  <div class="join w-full">
                    <input
                      type="text"
                      class="input input-bordered join-item w-full font-mono uppercase"
                      [(ngModel)]="cuponCodigo"
                      name="cuponCodigo"
                      placeholder="Ej: HOY20"
                      maxlength="30"
                      (keydown.enter)="$event.preventDefault(); aplicarCupon()"
                    />
                    <button type="button" class="btn join-item" [disabled]="!cuponCodigo().trim() || validandoCupon()" (click)="aplicarCupon()">
                      {{ validandoCupon() ? 'Validando...' : 'Aplicar' }}
                    </button>
                  </div>
                  @if (cuponError()) {
                    <label class="label"><span class="label-text-alt text-error">{{ cuponError() }}</span></label>
                  }
                }
                <label class="label">
                  <span class="label-text-alt text-base-content/60">Se usa una vez por persona y no se suma a otros descuentos: si te toca uno mayor, queda ese.</span>
                </label>
              </div>

              <div class="form-control mt-2">
                <label class="label">
                  <span class="label-text font-medium">Notas (opcional)</span>
                </label>
                <textarea class="textarea textarea-bordered w-full" [(ngModel)]="observacion" name="observacion" placeholder="Alguna nota especial..."></textarea>
              </div>

              <div class="form-control mt-2">
                <label class="label">
                  <span class="label-text font-medium">¿Cómo vas a pagar?</span>
                </label>
                <select
                  class="select select-bordered w-full"
                  [(ngModel)]="formaPagoPreferidaId"
                  name="formaPagoPreferidaId"
                  required
                >
                  <option [ngValue]="null" disabled>Seleccioná una opción</option>
                  @for (fp of formasPago(); track fp.idFormaPago) {
                    <option [ngValue]="fp.idFormaPago">{{ fp.nombre }}</option>
                  }
                </select>
                <label class="label">
                  <span class="label-text-alt text-base-content/60">Es solo una referencia para agilizar el cobro, no se procesa ningún pago ahora.</span>
                </label>
              </div>

              <div class="mt-6 flex flex-col items-end gap-3 sm:flex-row sm:justify-between">
                <div class="text-sm text-base-content/70">
                  Fecha: <strong>{{ slotSeleccionado() | fechaAr:'completa' }}</strong> a las <strong>{{ slotSeleccionado() | fechaAr:'hora' }}</strong>
                </div>
                <button class="btn btn-primary gap-2 w-full sm:w-auto" [class.btn-loading]="loading()" [disabled]="!puedeReservar() || loading()" (click)="reservar()">
                  @if (loading()) {
                    <app-icon name="loader" [size]="18" className="animate-spin-slow" />
                  } @else {
                    <app-icon name="check" [size]="18" />
                  }
                  {{ loading() ? 'Reservando...' : 'Confirmar Reserva' }}
                </button>
              </div>
              
              @if (error()) {
                <div class="alert alert-error mt-4">
                  <app-icon name="alert-circle" [size]="20" />
                  <span>{{ error() }}</span>
                </div>
              }
              
              @if (exito()) {
                <div class="alert alert-success mt-4">
                  <app-icon name="check-circle" [size]="20" />
                  <div class="flex-1">
                    <p class="font-medium">¡Turno reservado con éxito!</p>
                    <p class="text-sm opacity-90">Te esperamos en el horario elegido. Te enviaremos un recordatorio por email.</p>
                    <div class="mt-3 flex flex-wrap gap-2">
                      <button class="btn btn-primary btn-sm gap-2" (click)="reset()">
                        <app-icon name="plus" [size]="16" />
                        Reservar otro
                      </button>
                      <a routerLink="/" class="btn btn-ghost btn-sm gap-2">
                        <app-icon name="arrow-left" [size]="16" />
                        Volver al inicio
                      </a>
                    </div>
                  </div>
                </div>
              }
            </div>
          </div>
        }
        
      </div>
    </div>
  `,
})
export class ReservarComponent implements OnInit {
  private readonly reservasService = inject(ReservasPublicasService);
  private readonly serviciosService = inject(ServiciosService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  // Cupón de descuento
  cuponCodigo = signal('');
  /** hasta: DD/MM. */
  cuponAplicado = signal<{ codigo: string; descuentoPorcentaje: number; hasta: string } | null>(null);
  cuponError = signal('');
  validandoCupon = signal(false);
  private readonly brandingService = inject(BrandingService);
  branding = this.brandingService.branding;

  // Servicios
  servicios = signal<Servicio[]>([]);
  serviciosSeleccionados = signal<Servicio[]>([]);
  cantidades = signal<Record<number, number>>({});

  // Fecha y slots
  fechaActual = signal(new Date());
  fechaSeleccionada = signal<string | null>(null);
  slotSeleccionado = signal<string | null>(null);
  slots = signal<string[]>([]);

  // Cliente
  nombre = signal('');
  apellido = signal('');
  email = signal('');
  telefono = signal('');
  fechaNacimiento = signal('');
  recibePromociones = signal(true);
  observacion = signal('');
  formasPago = signal<FormaPagoPublica[]>([]);
  formaPagoPreferidaId = signal<number | null>(null);
  verificandoCliente = signal(false);
  clienteExistente = signal<ClienteExistenteResponse | null>(null);
  private emailVerificado = '';
  readonly edadMinima = EDAD_MINIMA_RESERVA_ONLINE;
  readonly nacimientoMax = fechaNacimientoMaxima(EDAD_MINIMA_RESERVA_ONLINE);
  revisarNacimiento = computed(() => {
    const fecha = this.fechaNacimiento();
    return this.pedirCumpleanos() && !!fecha && (fecha > this.nacimientoMax || fecha < '1900-01-01');
  });
  /** Regla del club de fidelización (null si está apagado). */
  club = computed(() => reglaClub(this.branding()));
  /** Al cliente nuevo, y al que ya existe pero no tiene el cumpleaños cargado. */
  pedirCumpleanos = computed(() => {
    const cliente = this.clienteExistente();
    return !!cliente && (!cliente.existe || !!cliente.faltaFechaNacimiento);
  });

  // Estado
  loading = signal(false);
  error = signal('');
  exito = signal(false);

  ngOnInit(): void {
    this.serviciosService.findAll(undefined, undefined, 1, 200).subscribe((res) => {
      this.servicios.set(res.data.filter((sv) => sv.vigente));
    });
    this.reservasService.findFormasPago().subscribe((fp) => this.formasPago.set(fp));

    // Link compartido por WhatsApp: /reservar?cupon=HOY20 ya trae el código cargado.
    const cupon = this.route.snapshot.queryParamMap.get('cupon');
    if (cupon) {
      this.cuponCodigo.set(cupon);
      this.aplicarCupon();
    }
  }

  aplicarCupon(): void {
    const codigo = this.cuponCodigo().trim();
    if (!codigo) return;
    const email = EMAIL_REGEX.test(this.email().trim()) ? this.email().trim() : undefined;
    this.validandoCupon.set(true);
    this.cuponError.set('');
    this.reservasService.validarCupon(codigo, email).subscribe({
      next: (res) => {
        this.validandoCupon.set(false);
        if (res.valido) {
          this.cuponAplicado.set({ codigo: res.codigo, descuentoPorcentaje: res.descuentoPorcentaje, hasta: res.hasta.split('-').reverse().slice(0, 2).join('/') });
        } else {
          this.cuponAplicado.set(null);
          this.cuponError.set(res.mensaje);
        }
      },
      error: (err) => {
        this.validandoCupon.set(false);
        this.cuponError.set(mensajeDeErrorHttp(err, 'No se pudo validar el cupón'));
      },
    });
  }

  quitarCupon(): void {
    this.cuponAplicado.set(null);
    this.cuponCodigo.set('');
    this.cuponError.set('');
  }

  /**
   * Descuento de un servicio elegido: el del club si es la visita que
   * corresponde, o el del cupón. No se suman, queda el mayor. Misma cuenta que
   * el backend (aplicarDescuentoFidelizacion), que es el que decide.
   */
  descuentoDe(idServicio: number): { porcentaje: number; esClub: boolean } | null {
    const elegidos = this.serviciosSeleccionados();
    const servicio = elegidos.find((s) => s.idServicio === idServicio);
    if (!servicio) return null;

    const cupon = this.cuponAplicado()?.descuentoPorcentaje ?? 0;
    const club = this.clienteExistente()?.fidelizacion;
    if (club && servicio.cuentaParaFidelizacion && club.descuentoPorcentaje >= cupon) {
      const visita = club.visitasEnCiclo + elegidos.filter((s) => s.cuentaParaFidelizacion).indexOf(servicio) + 1;
      if (visita % club.visitasRequeridas === 0) return { porcentaje: club.descuentoPorcentaje, esClub: true };
    }
    return cupon > 0 ? { porcentaje: cupon, esClub: false } : null;
  }

  /** Todo lo elegido ya tiene el descuento del club: el cupón no suma nada y el backend no lo gasta. */
  clubCubreTodo(): boolean {
    const elegidos = this.serviciosSeleccionados();
    return elegidos.length === 1 && !!this.descuentoDe(elegidos[0].idServicio)?.esClub;
  }

  totalConDescuento(): number {
    return this.serviciosSeleccionados().reduce(
      (total, s) => total + Number(s.precio) * (this.cantidades()[s.idServicio] || 1) * (1 - (this.descuentoDe(s.idServicio)?.porcentaje ?? 0) / 100),
      0,
    );
  }

  toggleServicio(servicio: Servicio): void {
    const seleccionados = this.serviciosSeleccionados();
    const existe = seleccionados.find((s) => s.idServicio === servicio.idServicio);
    
    if (existe) {
      this.serviciosSeleccionados.set(seleccionados.filter((s) => s.idServicio !== servicio.idServicio));
      const cantidades = { ...this.cantidades() };
      delete cantidades[servicio.idServicio];
      this.cantidades.set(cantidades);
    } else {
      this.serviciosSeleccionados.set([...seleccionados, servicio]);
      this.cantidades.update((c) => ({ ...c, [servicio.idServicio]: 1 }));
    }
    
    // Reset fecha y slots
    this.fechaSeleccionada.set(null);
    this.slotSeleccionado.set(null);
    this.slots.set([]);
  }

  servicioSeleccionado(id: number): boolean {
    return this.serviciosSeleccionados().some((s) => s.idServicio === id);
  }

  duracionTotal(): number {
    return this.serviciosSeleccionados().reduce(
      (total, s) => total + s.duracionMinutos * (this.cantidades()[s.idServicio] || 1),
      0
    );
  }

  totalPrecio(): number {
    return this.serviciosSeleccionados().reduce(
      (total, s) => total + Number(s.precio) * (this.cantidades()[s.idServicio] || 1),
      0
    );
  }

  // Calendario
  semanaLabel(): string {
    const inicio = this.inicioSemana();
    const fin = new Date(inicio);
    fin.setDate(fin.getDate() + 6);
    return `${inicio.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} - ${fin.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  }

  inicioSemana(): Date {
    const hoy = this.fechaActual();
    const dia = hoy.getDay();
    const diff = hoy.getDate() - dia + (dia === 0 ? -6 : 1); // Lunes como inicio
    const inicio = new Date(hoy);
    inicio.setDate(diff);
    inicio.setHours(0, 0, 0, 0);
    return inicio;
  }

  diasSemana(): { fecha: string; nombre: string; diaNumero: number; habilitado: boolean }[] {
    const inicio = this.inicioSemana();
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    
    return Array.from({ length: 7 }, (_, i) => {
      const fecha = new Date(inicio);
      fecha.setDate(inicio.getDate() + i);
      const nombres = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
      return {
        fecha: fechaLocal(fecha),
        nombre: nombres[i],
        diaNumero: fecha.getDate(),
        habilitado: fecha >= hoy,
      };
    });
  }

  cambiarSemana(direccion: number): void {
    const nueva = new Date(this.fechaActual());
    nueva.setDate(nueva.getDate() + direccion * 7);
    this.fechaActual.set(nueva);
  }

  seleccionarFecha(fecha: string): void {
    this.fechaSeleccionada.set(fecha);
    this.slotSeleccionado.set(null);
    this.slots.set([]);
    this.error.set('');
    
    const ids = this.serviciosSeleccionados().map((s) => s.idServicio).join(',');
    this.reservasService.getDisponibilidad(fecha, ids).subscribe({
      next: (resp) => {
        this.slots.set(resp.slots);
      },
      error: (err) => {
        this.error.set(mensajeDeErrorHttp(err, 'Error al consultar disponibilidad'));
      },
    });
  }

  seleccionarSlot(slot: string): void {
    this.slotSeleccionado.set(slot);
  }

  onEmailChange(value: string): void {
    this.email.set(value);
    // Si edita el email después de haber verificado, invalidamos el resultado
    // anterior: puede haberse equivocado al tipear, o cambiar de persona.
    if (this.clienteExistente() && value.trim() !== this.emailVerificado) {
      this.clienteExistente.set(null);
    }
  }

  verificarEmail(): void {
    const value = this.email().trim();
    if (!EMAIL_REGEX.test(value) || this.verificandoCliente() || (this.clienteExistente() && this.emailVerificado === value)) {
      return;
    }
    this.verificandoCliente.set(true);
    this.reservasService.buscarClientePorEmail(value).subscribe({
      next: (res) => {
        this.clienteExistente.set(res);
        this.emailVerificado = value;
        this.verificandoCliente.set(false);
        // Con el email ya se sabe si esta persona usó el cupón antes.
        const cupon = this.cuponAplicado();
        if (cupon) {
          this.cuponCodigo.set(cupon.codigo);
          this.aplicarCupon();
        }
      },
      error: () => {
        // Si falla la verificación, no bloqueamos la reserva: mostramos el
        // formulario completo como si fuera un cliente nuevo.
        this.clienteExistente.set({ existe: false });
        this.emailVerificado = value;
        this.verificandoCliente.set(false);
      },
    });
  }

  cambiarEmail(): void {
    this.clienteExistente.set(null);
    this.emailVerificado = '';
    this.email.set('');
    this.nombre.set('');
    this.apellido.set('');
    this.telefono.set('');
    this.fechaNacimiento.set('');
  }

  puntosClub(n: number): number[] {
    return Array.from({ length: n }, (_, i) => i);
  }

  puedeReservar(): boolean {
    if (!EMAIL_REGEX.test(this.email().trim()) || !this.slotSeleccionado()) return false;
    if (!this.formaPagoPreferidaId() || this.revisarNacimiento()) return false;
    if (this.clienteExistente()?.existe) return true;
    return !!this.nombre().trim() && !!this.apellido().trim();
  }

  reservar(): void {
    this.loading.set(true);
    this.error.set('');

    const esClienteExistente = this.clienteExistente()?.existe;
    this.reservasService.reservar({
      nombre: esClienteExistente ? undefined : this.nombre(),
      apellido: esClienteExistente ? undefined : this.apellido(),
      email: this.email().trim(),
      telefono: this.telefono() || undefined,
      fechaNacimiento: (this.pedirCumpleanos() && this.fechaNacimiento()) || undefined,
      codigoCupon: this.cuponAplicado()?.codigo,
      recibePromociones: esClienteExistente ? undefined : this.recibePromociones(),
      fechaHoraInicio: this.slotSeleccionado()!,
      observacion: this.observacion() || undefined,
      servicios: this.serviciosSeleccionados().map((s) => ({
        idServicio: s.idServicio,
        cantidad: this.cantidades()[s.idServicio] || 1,
      })),
      idFormaPagoPreferida: this.formaPagoPreferidaId()!,
    }).subscribe({
      next: () => {
        this.exito.set(true);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(mensajeDeErrorHttp(err, 'Error al reservar el turno'));
        this.loading.set(false);
      },
    });
  }

  reset(): void {
    this.serviciosSeleccionados.set([]);
    this.cantidades.set({});
    this.fechaSeleccionada.set(null);
    this.slotSeleccionado.set(null);
    this.slots.set([]);
    this.nombre.set('');
    this.apellido.set('');
    this.email.set('');
    this.telefono.set('');
    this.fechaNacimiento.set('');
    this.recibePromociones.set(true);
    this.observacion.set('');
    this.formaPagoPreferidaId.set(null);
    this.clienteExistente.set(null);
    this.emailVerificado = '';
    this.exito.set(false);
    this.quitarCupon();
    this.error.set('');
  }
}
