import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { BrandingService } from '../../core/services/branding.service';
import { ServiciosService } from '../../shared/services/servicios.service';
import { Servicio } from '../../shared/models/servicio.model';
import { ProductosService } from '../../shared/services/productos.service';
import { Producto } from '../../shared/models/producto.model';
import { CursosService } from '../../shared/services/cursos.service';
import { Curso } from '../../shared/models/curso.model';
import { IconComponent } from '../../shared/ui/icon.component';
import { PesosPipe } from '../../shared/pipes/pesos.pipe';
import { WebHeaderComponent } from '../../shared/ui/web/web-header.component';
import { WebFooterComponent } from '../../shared/ui/web/web-footer.component';
import { WebTituloComponent } from '../../shared/ui/web/web-titulo.component';
import { ProductoCardComponent } from '../../shared/ui/web/producto-card.component';
import { CursoCardComponent } from '../../shared/ui/web/curso-card.component';
import { estadoApertura, filasHorario } from '../../shared/utils/horarios.util';
import { nombreClub, reglaClub } from '../../shared/utils/fidelizacion.util';

type Seccion = 'servicios' | 'acerca' | 'productos' | 'cursos' | 'galeria' | 'ubicacion';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink, IconComponent, PesosPipe, WebHeaderComponent, WebFooterComponent, WebTituloComponent, ProductoCardComponent, CursoCardComponent],
  template: `
    <div class="min-h-screen bg-base-100 text-base-content">
      <app-web-header />

      <!-- Portada a pantalla completa: foto con un oscurecido encima y el nombre al centro.
           Lleva una foto sin texto (1920×1080): los costados se recortan según la pantalla. -->
      <section class="relative isolate flex min-h-[calc(100svh-4rem)] items-center justify-center overflow-hidden bg-neutral text-neutral-content lg:min-h-[calc(100svh-5rem)]">
        @if (c().heroImageUrl; as portada) {
          <img [src]="portada" alt="" class="absolute inset-0 -z-10 h-full w-full object-cover" fetchpriority="high" />
          <div class="absolute inset-0 -z-10 bg-black/60"></div>
        } @else {
          <div class="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.08),transparent_65%)]"></div>
        }
        <div class="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-black/70 to-transparent"></div>

        <!-- Marco fino: le da el aire "de cartel" sin tapar la foto. -->
        <div class="pointer-events-none absolute inset-4 border border-white/15 sm:inset-6 lg:inset-8"></div>

        <div class="mx-auto max-w-5xl px-6 py-24 text-center">
          @if (estado(); as e) {
            <p class="inline-flex items-center gap-2 border border-white/25 bg-black/30 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.3em] backdrop-blur-sm">
              <span class="h-2 w-2 rounded-full" [class]="e.abierto ? 'bg-success' : 'bg-white/40'"></span>
              {{ e.texto }}
            </p>
          }
          <h1 class="mt-6 text-[clamp(3.5rem,13vw,10rem)] !leading-[0.85] text-white">{{ c().nombre }}</h1>
          @if (c().direccion; as direccion) {
            <p class="mx-auto mt-6 max-w-xl text-sm uppercase tracking-[0.2em] text-white/75">
              <app-icon name="map-pin" [size]="16" className="-mt-1 mr-1.5 inline-block text-primary" />
              {{ direccion }}
            </p>
          }
          <div class="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
            <a routerLink="/reservar" class="btn btn-primary btn-lg px-10">
              <app-icon name="calendar" [size]="18" />
              Reservar turno
            </a>
            <a routerLink="/" fragment="servicios" class="btn btn-outline btn-lg border-white/40 px-10 text-white hover:border-white hover:bg-white hover:text-black">
              Ver servicios
            </a>
          </div>
        </div>
      </section>

      <!-- Franja con los servicios, a modo de cartel corrido. -->
      @if (servicios().length > 0) {
        <div class="overflow-hidden border-y border-base-content/10 bg-primary py-4 text-neutral" aria-hidden="true">
          <div class="web-marquesina flex w-max">
            @for (vuelta of [0, 1]; track vuelta) {
              <div class="flex shrink-0 items-center">
                @for (s of marquesina(); track $index) {
                  <span class="font-urbana px-6 text-3xl uppercase tracking-wide">{{ s }}</span>
                  <app-icon name="scissors" [size]="20" className="shrink-0 opacity-60" />
                }
              </div>
            }
          </div>
        </div>
      }

      <!-- Servicios: lista de precios en dos columnas. Los interruptores de "Navegación" en
           Marca solo manejan los links del menú; Servicios y Ubicación se ven siempre (como antes). -->
      <section id="servicios" class="scroll-mt-20 py-20 lg:py-28">
        <div class="mx-auto max-w-6xl px-4 sm:px-6">
          <app-web-titulo [numero]="numero('servicios')" titulo="Servicios" />

          @if (servicios().length > 0) {
            <!-- Dos listas independientes (no una grilla): al abrir una descripción, solo crece
                 su columna y la otra no queda con huecos. En el celular van una debajo de la otra. -->
            <div class="mt-14 grid items-start gap-x-16 md:grid-cols-2">
              @for (columna of columnasServicios(); track $index) {
                <ul>
                  @for (s of columna; track s.idServicio) {
                    <li class="border-b border-base-content/10">
                      @if (s.descripcion) {
                        <!-- Con descripción: toda la fila abre y cierra el texto (acordeón). -->
                        <button
                          type="button"
                          class="group w-full py-5 text-left"
                          (click)="toggleDescripcion(s.idServicio)"
                          [attr.aria-expanded]="abiertos().has(s.idServicio)"
                          [attr.aria-controls]="'servicio-desc-' + s.idServicio"
                        >
                          <span class="flex items-baseline">
                            <span class="text-lg font-semibold uppercase tracking-wide transition-colors group-hover:text-primary">{{ s.nombre }}</span>
                            <span class="web-puntos"></span>
                            <span class="shrink-0 text-lg font-semibold tabular-nums text-primary">{{ s.precio | pesos }}</span>
                            <app-icon
                              name="chevron-down"
                              [size]="18"
                              [className]="'ml-3 shrink-0 self-center text-base-content/50 transition-transform duration-200 ' + (abiertos().has(s.idServicio) ? 'rotate-180' : '')"
                            />
                          </span>
                          <span class="mt-1 block text-sm text-base-content/55">{{ s.duracionMinutos }} min</span>
                        </button>
                        @if (abiertos().has(s.idServicio)) {
                          <p [id]="'servicio-desc-' + s.idServicio" class="-mt-2 whitespace-pre-line pb-5 pr-8 text-sm text-base-content/70">{{ s.descripcion }}</p>
                        }
                      } @else {
                        <div class="py-5">
                          <div class="flex items-baseline">
                            <span class="text-lg font-semibold uppercase tracking-wide">{{ s.nombre }}</span>
                            <span class="web-puntos"></span>
                            <span class="shrink-0 text-lg font-semibold tabular-nums text-primary">{{ s.precio | pesos }}</span>
                            @if (hayDescripciones()) {
                              <!-- Mismo ancho que la flecha, así los precios quedan alineados. -->
                              <span class="ml-3 w-[18px] shrink-0"></span>
                            }
                          </div>
                          <p class="mt-1 text-sm text-base-content/55">{{ s.duracionMinutos }} min</p>
                        </div>
                      }
                    </li>
                  }
                </ul>
              }
            </div>
            <div class="mt-12 text-center">
              <a routerLink="/reservar" class="btn btn-primary px-10">Reservar turno</a>
            </div>
          } @else {
            <p class="mt-12 text-center text-base-content/60">Todavía no hay servicios cargados.</p>
          }
        </div>
      </section>

      <!-- Acerca de + horarios, en dos columnas iguales. -->
      @if (c().descripcion || c().politicaReservas || c().horarios?.length) {
        <section id="horarios" class="scroll-mt-20 border-y border-base-content/10 bg-base-200 py-20 lg:py-28">
          <div class="mx-auto grid max-w-6xl gap-14 px-4 sm:px-6 lg:grid-cols-2 lg:gap-20">
            <div>
              <app-web-titulo [numero]="numero('acerca')" [titulo]="'Acerca de ' + c().nombre" [centro]="false" />
              @if (c().descripcion; as descripcion) {
                <p class="mt-6 whitespace-pre-line text-base-content/70 sm:text-lg">{{ descripcion }}</p>
              }
              @if (c().politicaReservas; as politica) {
                <details class="group mt-8 border-t border-base-content/10 pt-5">
                  <summary class="flex cursor-pointer list-none items-center justify-between text-xs font-semibold uppercase tracking-[0.25em]">
                    Política de reservas
                    <app-icon name="chevron-down" [size]="16" className="transition-transform group-open:rotate-180" />
                  </summary>
                  <p class="mt-4 whitespace-pre-line text-sm text-base-content/65">{{ politica }}</p>
                </details>
              }
            </div>

            @if (c().horarios?.length) {
              <div class="border border-base-content/10 bg-base-100 p-6 sm:p-10">
                <div class="flex items-center justify-between gap-4">
                  <h3 class="text-3xl">Horarios</h3>
                  @if (estado(); as e) {
                    <span class="text-[11px] font-semibold uppercase tracking-[0.2em]" [class.text-success]="e.abierto" [class.opacity-50]="!e.abierto">
                      {{ e.abierto ? 'Abierto ahora' : 'Cerrado ahora' }}
                    </span>
                  }
                </div>
                <ul class="mt-6 divide-y divide-base-content/10">
                  @for (fila of semana(); track fila.dia) {
                    <li class="flex items-center justify-between gap-4 py-3" [class.text-primary]="fila.esHoy">
                      <span class="text-sm uppercase tracking-[0.15em]" [class.font-semibold]="fila.esHoy">{{ fila.nombre }}</span>
                      <span class="tabular-nums" [class.opacity-50]="fila.cerrado" [class.font-semibold]="fila.esHoy">
                        {{ fila.cerrado ? 'Cerrado' : fila.horarioTexto }}
                      </span>
                    </li>
                  }
                </ul>
                <p class="mt-4 text-xs text-base-content/50">Hora de Argentina (UTC-3)</p>
              </div>
            }
          </div>
        </section>
      }

      <!-- Club: franja destacada con el color de la marca. -->
      @if (c().mostrarClub && club(); as regla) {
        <section class="relative overflow-hidden bg-primary text-neutral">
          <div class="mx-auto grid max-w-6xl items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:py-24">
            <div class="text-center lg:text-left">
              <p class="text-xs font-semibold uppercase tracking-[0.3em] opacity-80">{{ nombreClub() }}</p>
              <h2 class="mt-4 text-5xl sm:text-6xl lg:text-7xl">
                Cada {{ regla.visitasRequeridas }} visitas,
                <span class="block text-[clamp(5rem,14vw,9rem)] !leading-[0.85]">{{ regla.descuento }} off</span>
              </h2>
              <p class="mx-auto mt-6 max-w-md opacity-80 lg:mx-0">Sumá visitas con cada turno y en la número {{ regla.visitasRequeridas }} te hacemos el descuento al cobrar.</p>
              <a routerLink="/club" class="btn btn-neutral mt-8 px-8">
                Conocé el club
                <app-icon name="arrow-right" [size]="16" />
              </a>
            </div>
            @if (c().clubImagenUrl; as imagen) {
              <img [src]="imagen" [alt]="'Tarjeta ' + nombreClub()" class="mx-auto w-full max-w-lg -rotate-2 shadow-2xl ring-1 ring-black/20 transition-transform duration-500 motion-safe:hover:rotate-0" loading="lazy" />
            }
          </div>
        </section>
      }

      @if (c().mostrarTienda && productos().length > 0) {
        <section class="py-20 lg:py-28">
          <div class="mx-auto max-w-7xl px-4 sm:px-6">
            <app-web-titulo [numero]="numero('productos')" [titulo]="c().productosTitulo || 'Nuestros productos'" [bajada]="c().productosDescripcion" />
            <div class="mt-14 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
              @for (p of productos(); track p.idProducto) {
                <app-producto-card [producto]="p" />
              }
            </div>
            <div class="mt-12 text-center">
              <a routerLink="/tienda" class="btn btn-outline px-10">Ver todos los productos</a>
            </div>
          </div>
        </section>
      }

      @if (c().mostrarCursos && cursos().length > 0) {
        <section class="border-t border-base-content/10 bg-base-200 py-20 lg:py-28">
          <div class="mx-auto max-w-6xl px-4 sm:px-6">
            <app-web-titulo [numero]="numero('cursos')" [titulo]="c().cursosTitulo || 'Nuestros cursos'" [bajada]="c().cursosDescripcion" />
            <div class="mt-14 grid gap-6" [class]="gridCursos()">
              @for (curso of cursos(); track curso.idCurso) {
                <app-curso-card [curso]="curso" />
              }
            </div>
            <div class="mt-12 text-center">
              <a routerLink="/cursos-info" class="btn btn-outline px-10">Ver todos los cursos</a>
            </div>
          </div>
        </section>
      }

      <!-- Galería: grilla pareja de fotos cuadradas; al tocar una se ve entera. -->
      @if (c().mostrarGaleria && galeria().length > 0) {
        <section id="galeria" class="scroll-mt-20 py-20 lg:py-28">
          <div class="mx-auto max-w-7xl px-4 sm:px-6">
            <app-web-titulo [numero]="numero('galeria')" titulo="Galería" />
            <div class="mt-14 grid gap-1 sm:gap-2" [class]="gridGaleria()">
              @for (url of galeria(); track $index; let i = $index) {
                <button type="button" class="group relative aspect-square overflow-hidden bg-base-200" (click)="abrirFoto(i)" [attr.aria-label]="'Ver foto ' + (i + 1)">
                  <img [src]="url" [alt]="'Foto ' + (i + 1) + ' de ' + c().nombre" class="h-full w-full object-cover grayscale-[35%] transition duration-700 ease-out group-hover:grayscale-0 motion-safe:group-hover:scale-105" loading="lazy" />
                </button>
              }
            </div>
          </div>

          <dialog #fotoModal class="modal" (keydown)="teclaFoto($event)" aria-label="Foto de la galería">
            <div class="modal-box flex max-h-none w-auto max-w-[95vw] items-center justify-center overflow-visible rounded-none bg-transparent p-0 shadow-none">
              @if (fotoActual() !== null) {
                <img [src]="galeria()[fotoActual()!]" [alt]="'Foto ' + (fotoActual()! + 1)" class="max-h-[85vh] w-auto max-w-full" />
              }
              @if (galeria().length > 1) {
                <button type="button" class="btn btn-circle absolute left-2 top-1/2 -translate-y-1/2 border-none bg-black/60 text-white hover:bg-black" (click)="moverFoto(-1)" aria-label="Foto anterior">
                  <app-icon name="arrow-left" [size]="18" />
                </button>
                <button type="button" class="btn btn-circle absolute right-2 top-1/2 -translate-y-1/2 border-none bg-black/60 text-white hover:bg-black" (click)="moverFoto(1)" aria-label="Foto siguiente">
                  <app-icon name="arrow-right" [size]="18" />
                </button>
              }
              <form method="dialog">
                <button class="btn btn-circle btn-sm absolute right-2 top-2 border-none bg-black/60 text-white hover:bg-black" aria-label="Cerrar">✕</button>
              </form>
              @if (fotoActual() !== null) {
                <p class="absolute -bottom-8 left-0 right-0 text-center text-xs uppercase tracking-[0.3em] text-white/70">{{ fotoActual()! + 1 }} / {{ galeria().length }}</p>
              }
            </div>
            <form method="dialog" class="modal-backdrop bg-black/90"><button>Cerrar</button></form>
          </dialog>
        </section>
      }

      <!-- Ubicación: mapa y datos de contacto, mitad y mitad. -->
      @if (c().direccion) {
        <section id="ubicacion" class="scroll-mt-20 border-t border-base-content/10">
          <div class="grid lg:grid-cols-2">
            @if (mapaUrl(); as url) {
              <iframe [src]="url" class="h-80 w-full grayscale-[60%] lg:h-full lg:min-h-[480px]" style="border:0" loading="lazy" title="Mapa de la ubicación"></iframe>
            }
            <div class="flex items-center bg-base-200 px-4 py-16 sm:px-12 lg:px-16">
              <div class="w-full max-w-lg">
                <app-web-titulo [numero]="numero('ubicacion')" titulo="Ubicación" [centro]="false" />
                <p class="mt-6 flex items-start gap-3 text-lg">
                  <app-icon name="map-pin" [size]="20" className="mt-1 shrink-0 text-primary" />
                  {{ c().direccion }}
                </p>
                <div class="mt-8 flex flex-wrap gap-3">
                  <a [href]="comoLlegar()" target="_blank" rel="noopener" class="btn btn-primary">Cómo llegar</a>
                  @if (c().whatsappUrl; as url) {
                    <a [href]="url" target="_blank" rel="noopener" class="btn btn-outline">
                      <app-icon name="whatsapp" [size]="16" />
                      WhatsApp
                    </a>
                  }
                </div>
              </div>
            </div>
          </div>
        </section>
      }

      <app-web-footer />

      @if (c().whatsappUrl; as url) {
        <a
          [href]="url"
          target="_blank"
          rel="noopener"
          class="btn btn-circle btn-lg fixed bottom-24 right-4 z-40 border-none bg-[#25D366] text-white shadow-lg hover:bg-[#1ebe5a] lg:bottom-6 lg:right-6"
          aria-label="Escribinos por WhatsApp"
        >
          <app-icon name="whatsapp" [size]="26" />
        </a>
      }
    </div>
  `,
})
export class LandingComponent implements OnInit {
  private readonly serviciosService = inject(ServiciosService);
  private readonly productosService = inject(ProductosService);
  private readonly cursosService = inject(CursosService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly fotoModal = viewChild<ElementRef<HTMLDialogElement>>('fotoModal');

  c = inject(BrandingService).branding;
  servicios = signal<Servicio[]>([]);
  productos = signal<Producto[]>([]);
  cursos = signal<Curso[]>([]);
  fotoActual = signal<number | null>(null);
  /** Servicios con la descripción abierta. */
  abiertos = signal<Set<number>>(new Set());
  /** Mitad y mitad, en orden: la primera columna se lee de arriba a abajo y sigue la segunda. */
  columnasServicios = computed(() => {
    const lista = this.servicios();
    const mitad = Math.ceil(lista.length / 2);
    return [lista.slice(0, mitad), lista.slice(mitad)];
  });
  hayDescripciones = computed(() => this.servicios().some((s) => !!s.descripcion));

  estado = computed(() => estadoApertura(this.c().horarios));
  semana = computed(() => filasHorario(this.c().horarios));
  club = computed(() => reglaClub(this.c()));
  nombreClub = computed(() => nombreClub(this.c().clubNombre));
  galeria = computed(() => this.c().galeriaUrls ?? []);
  /** Con 1 o 2 fotos la grilla se angosta y queda centrada; si no, 2 columnas en el celular y 3 en pantallas grandes. */
  gridGaleria = computed(() => {
    const n = this.galeria().length;
    if (n === 1) return 'mx-auto max-w-xl';
    if (n === 2 || n === 4) return 'mx-auto max-w-4xl grid-cols-2';
    return 'grid-cols-2 md:grid-cols-3';
  });
  /** Con 1 o 2 cursos la grilla se angosta y queda centrada. */
  gridCursos = computed(() => {
    const n = this.cursos().length;
    if (n === 1) return 'mx-auto max-w-sm';
    if (n === 2) return 'mx-auto max-w-3xl sm:grid-cols-2';
    return 'sm:grid-cols-2 lg:grid-cols-3';
  });

  /** Nombres de los servicios repetidos hasta llenar la franja, aunque haya pocos. */
  marquesina = computed(() => {
    const nombres = this.servicios().map((s) => s.nombre);
    if (nombres.length === 0) return [];
    const veces = Math.max(1, Math.ceil(8 / nombres.length));
    return Array.from({ length: veces }, () => nombres).flat();
  });

  /** Las secciones que se ven, en orden: de ahí sale el "01", "02"... de cada título. */
  private secciones = computed<Seccion[]>(() => {
    const c = this.c();
    const lista: Seccion[] = [];
    lista.push('servicios');
    if (c.descripcion || c.politicaReservas || c.horarios?.length) lista.push('acerca');
    if (c.mostrarTienda && this.productos().length) lista.push('productos');
    if (c.mostrarCursos && this.cursos().length) lista.push('cursos');
    if (c.mostrarGaleria && this.galeria().length) lista.push('galeria');
    if (c.direccion) lista.push('ubicacion');
    return lista;
  });

  mapaUrl = computed<SafeResourceUrl | null>(() => {
    const direccion = this.c().direccion;
    if (!direccion) return null;
    const url = `https://www.google.com/maps?q=${encodeURIComponent(direccion)}&output=embed`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  });

  comoLlegar = computed(() => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(this.c().direccion ?? '')}`);

  ngOnInit(): void {
    this.serviciosService.findAll(true, undefined, 1, 200).subscribe((res) => this.servicios.set(res.data));
    this.productosService.findAll(true, undefined, 1, 4).subscribe((res) => this.productos.set(res.data));
    this.cursosService.findAll(true, 1, 3).subscribe((res) => this.cursos.set(res.data));
  }

  numero(seccion: Seccion): number {
    return this.secciones().indexOf(seccion) + 1;
  }

  toggleDescripcion(idServicio: number): void {
    this.abiertos.update((actuales) => {
      const nuevos = new Set(actuales);
      if (nuevos.has(idServicio)) nuevos.delete(idServicio);
      else nuevos.add(idServicio);
      return nuevos;
    });
  }

  abrirFoto(indice: number): void {
    this.fotoActual.set(indice);
    this.fotoModal()?.nativeElement.showModal();
  }

  moverFoto(paso: number): void {
    const total = this.galeria().length;
    this.fotoActual.update((i) => ((i ?? 0) + paso + total) % total);
  }

  teclaFoto(evento: KeyboardEvent): void {
    if (evento.key === 'ArrowLeft') this.moverFoto(-1);
    if (evento.key === 'ArrowRight') this.moverFoto(1);
  }
}
