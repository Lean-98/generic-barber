import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { BrandingService } from '../../core/services/branding.service';
import { CursosService } from '../../shared/services/cursos.service';
import { Curso } from '../../shared/models/curso.model';
import { IconComponent } from '../../shared/ui/icon.component';
import { WebHeaderComponent } from '../../shared/ui/web/web-header.component';
import { WebFooterComponent } from '../../shared/ui/web/web-footer.component';
import { FechaArPipe } from '../../shared/pipes/fecha-ar.pipe';
import { PesosPipe } from '../../shared/pipes/pesos.pipe';
import { whatsappLinkConMensaje } from '../../shared/utils/whatsapp.util';

/** Detalle público de un curso. Tiene su propio link, así se puede compartir. */
@Component({
  selector: 'app-curso-detalle',
  standalone: true,
  imports: [RouterLink, IconComponent, PesosPipe, WebHeaderComponent, WebFooterComponent],
  template: `
    <div class="min-h-screen bg-base-100 text-base-content">
      <app-web-header />

      <main class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-12">
        <nav class="mb-8 flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-base-content/50" aria-label="Ubicación en la web">
          <a routerLink="/" class="hover:text-base-content">Inicio</a>
          <span>/</span>
          <a routerLink="/cursos-info" class="hover:text-base-content">Cursos</a>
          @if (curso(); as c) {
            <span>/</span>
            <span class="text-base-content">{{ c.nombre }}</span>
          }
        </nav>

        @if (cargando()) {
          <div class="flex items-center justify-center gap-2 py-24">
            <app-icon name="loader" [size]="20" className="animate-spin" />
            <span class="text-base-content/70">Cargando...</span>
          </div>
        } @else if (curso(); as c) {
          <div class="grid gap-10 lg:gap-16" [class.lg:grid-cols-[minmax(0,28rem)_1fr]]="c.urlImagen">
            @if (c.urlImagen) {
              <div>
                <button type="button" class="group relative block w-full cursor-zoom-in overflow-hidden bg-base-200 lg:sticky lg:top-28" (click)="ampliar()" [attr.aria-label]="'Ampliar la imagen de ' + c.nombre">
                  <img [src]="c.urlImagen" [alt]="c.nombre" class="mx-auto max-h-[80vh] w-full object-contain" />
                  <span class="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center bg-base-100/80 backdrop-blur-sm">
                    <app-icon name="search" [size]="18" />
                  </span>
                </button>
              </div>
            }

            <div class="min-w-0">
              <p class="web-etiqueta">{{ c.subtitulo || 'Curso' }}</p>
              <h1 class="mt-4 text-5xl sm:text-6xl lg:text-7xl">{{ c.nombre }}</h1>
              @if (c.descripcion) {
                <p class="mt-6 max-w-prose whitespace-pre-line text-base-content/75 sm:text-lg">{{ c.descripcion }}</p>
              }

              <div class="mt-10 flex flex-wrap items-center gap-x-8 gap-y-5 border-y border-base-content/10 py-6">
                <div class="mr-auto">
                  <p class="text-[11px] uppercase tracking-[0.2em] text-base-content/50">Precio</p>
                  <p class="text-4xl font-semibold tabular-nums text-primary">{{ c.precio | pesos }}</p>
                </div>
                @if (whatsappHref(); as href) {
                  <a [href]="href" target="_blank" rel="noopener" class="btn btn-primary btn-lg w-full sm:w-auto">
                    <app-icon name="whatsapp" [size]="18" />
                    Consultar por este curso
                  </a>
                }
              </div>

              @if (datos().length) {
                <dl class="mt-10 grid border-l border-t border-base-content/10 sm:grid-cols-2">
                  @for (d of datos(); track d.titulo) {
                    <div class="flex items-start gap-3 border-b border-r border-base-content/10 p-5">
                      <app-icon [name]="d.icono" [size]="20" className="mt-0.5 shrink-0 text-primary" />
                      <div class="min-w-0">
                        <dt class="text-[11px] font-semibold uppercase tracking-[0.2em] text-base-content/50">{{ d.titulo }}</dt>
                        <dd class="mt-1 font-medium">{{ d.valor }}</dd>
                      </div>
                    </div>
                  }
                </dl>
              }

              @if (c.requisitoImportante) {
                <div class="mt-10 flex items-start gap-3 border-l-4 border-warning bg-warning/10 p-5">
                  <app-icon name="alert-circle" [size]="20" className="mt-0.5 shrink-0 text-warning" />
                  <div>
                    <p class="text-xs font-semibold uppercase tracking-[0.2em]">Importante</p>
                    <p class="mt-1 whitespace-pre-line text-base-content/80">{{ c.requisitoImportante }}</p>
                  </div>
                </div>
              }

              @if (c.temario?.length) {
                <section class="mt-14">
                  <h2 class="text-4xl">Qué vas a aprender</h2>
                  <ol class="mt-6 grid gap-x-8 sm:grid-cols-2">
                    @for (item of c.temario; track $index; let i = $index) {
                      <li class="flex items-baseline gap-4 border-b border-base-content/10 py-3">
                        <span class="text-xs font-semibold tabular-nums text-primary">{{ (i + 1).toString().padStart(2, '0') }}</span>
                        <span>{{ item }}</span>
                      </li>
                    }
                  </ol>
                </section>
              }
            </div>
          </div>

          <dialog #imagenModal class="modal" [attr.aria-label]="'Imagen de ' + c.nombre">
            <div class="modal-box max-h-none w-auto max-w-[95vw] overflow-visible rounded-none bg-transparent p-0 shadow-none">
              <img [src]="c.urlImagen" [alt]="c.nombre" class="max-h-[90vh] w-auto max-w-full" />
              <form method="dialog">
                <button class="btn btn-circle btn-sm absolute right-2 top-2 border-none bg-black/60 text-white hover:bg-black" aria-label="Cerrar">✕</button>
              </form>
            </div>
            <form method="dialog" class="modal-backdrop bg-black/90"><button>Cerrar</button></form>
          </dialog>
        } @else {
          <div class="py-24 text-center">
            <h1 class="text-5xl">Este curso no está disponible</h1>
            <p class="mt-3 text-base-content/60">Puede que haya terminado o que el link esté mal escrito.</p>
            <a routerLink="/cursos-info" class="btn btn-primary mt-8 px-8">Ver los cursos disponibles</a>
          </div>
        }
      </main>

      <app-web-footer />
    </div>
  `,
})
export class CursoDetalleComponent implements OnInit {
  private readonly cursosService = inject(CursosService);
  private readonly route = inject(ActivatedRoute);
  private readonly fechaAr = new FechaArPipe();
  private readonly imagenModal = viewChild<ElementRef<HTMLDialogElement>>('imagenModal');

  branding = inject(BrandingService).branding;
  /** null = no existe o ya no está vigente. */
  curso = signal<Curso | null>(null);
  cargando = signal(true);

  /** Solo los datos cargados, en el orden en que se suelen preguntar. */
  datos = computed(() => {
    const c = this.curso();
    if (!c) return [];
    return [
      { icono: 'calendar', titulo: 'Cursada', valor: this.periodo(c.fechaInicio, c.fechaFin, 'Empieza el', 'Hasta el') },
      { icono: 'clock', titulo: 'Días y horario', valor: [c.diaCursada?.join(', '), c.horario].filter(Boolean).join(' · ') },
      { icono: 'book-open', titulo: 'Duración', valor: c.duracion },
      { icono: 'map-pin', titulo: 'Lugar', valor: c.lugar },
      { icono: 'users', titulo: 'Cupos', valor: c.cupos ? `Limitados a ${c.cupos} personas` : '' },
      { icono: 'alert-circle', titulo: 'Inscripción', valor: this.periodo(c.inscripcionInicio, c.inscripcionHasta, 'Desde el', 'Hasta el') },
    ].filter((d) => !!d.valor);
  });

  whatsappHref = computed(() => {
    const url = this.branding().whatsappUrl;
    const c = this.curso();
    return url && c ? whatsappLinkConMensaje(url, `Hola! Quiero consultar por el curso "${c.nombre}"`) : null;
  });

  ngOnInit(): void {
    this.cursosService.findOne(Number(this.route.snapshot.paramMap.get('id'))).subscribe({
      next: (curso) => {
        this.curso.set(curso.vigente ? curso : null);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }

  ampliar(): void {
    this.imagenModal()?.nativeElement.showModal();
  }

  private periodo(desde: string | undefined, hasta: string | undefined, soloDesde: string, soloHasta: string): string {
    const f = (fecha: string) => this.fechaAr.transform(fecha, 'media', true);
    if (desde && hasta) return `Del ${f(desde)} al ${f(hasta)}`;
    if (desde) return `${soloDesde} ${f(desde)}`;
    return hasta ? `${soloHasta} ${f(hasta)}` : '';
  }
}
