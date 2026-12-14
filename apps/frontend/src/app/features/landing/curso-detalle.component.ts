import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { BrandingService } from '../../core/services/branding.service';
import { CursosService } from '../../shared/services/cursos.service';
import { Curso } from '../../shared/models/curso.model';
import { IconComponent } from '../../shared/ui/icon.component';
import { BrandMarkComponent } from '../../shared/ui/brand-mark.component';
import { FechaArPipe } from '../../shared/pipes/fecha-ar.pipe';
import { PesosPipe } from '../../shared/pipes/pesos.pipe';
import { whatsappLinkConMensaje } from '../../shared/utils/whatsapp.util';
import { POWERED_BY_NAME } from '../../shared/constants/branding.constant';

/** Detalle público de un curso. Tiene su propio link, así se puede compartir. */
@Component({
  selector: 'app-curso-detalle',
  standalone: true,
  imports: [RouterLink, IconComponent, BrandMarkComponent, PesosPipe],
  template: `
    <div class="min-h-screen bg-base-100 text-base-content">
      <header class="navbar sticky top-0 z-40 bg-neutral px-4 text-neutral-content sm:px-6">
        <div class="navbar-start min-w-0 gap-3">
          <a routerLink="/" class="flex min-w-0 items-center gap-3">
            <app-brand-mark [hero]="true" barHeight="h-8" nameClass="hidden truncate sm:inline" />
          </a>
        </div>
        <div class="navbar-end shrink-0 gap-2 sm:gap-4">
          <a routerLink="/reservar" class="btn btn-primary btn-sm gap-2">
            <app-icon name="calendar" [size]="16" />
            Reservar
          </a>
        </div>
      </header>

      <main class="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <a routerLink="/cursos-info" class="btn btn-ghost btn-sm -ml-3 mb-4 gap-2">
          <app-icon name="arrow-left" [size]="16" />
          Todos los cursos
        </a>

        @if (cargando()) {
          <div class="flex items-center justify-center gap-2 py-16">
            <app-icon name="loader" [size]="20" className="animate-spin" />
            <span class="text-base-content/70">Cargando...</span>
          </div>
        } @else if (curso(); as c) {
          <div class="grid gap-8 lg:gap-12" [class.lg:grid-cols-[minmax(0,26rem)_1fr]]="c.urlImagen">
            @if (c.urlImagen) {
              <div>
                <button type="button" class="block w-full cursor-zoom-in overflow-hidden rounded-2xl lg:sticky lg:top-24" (click)="ampliar()" [attr.aria-label]="'Ampliar la imagen de ' + c.nombre">
                  <img [src]="c.urlImagen" [alt]="c.nombre" class="mx-auto max-h-[80vh] w-full object-contain" />
                </button>
              </div>
            }

            <div class="min-w-0 space-y-8">
              <div>
                <h1 class="font-display text-3xl font-semibold sm:text-4xl">{{ c.nombre }}</h1>
                @if (c.subtitulo) {
                  <p class="mt-2 text-lg font-medium text-primary">{{ c.subtitulo }}</p>
                }
                @if (c.descripcion) {
                  <p class="mt-4 max-w-prose whitespace-pre-line text-base-content/80">{{ c.descripcion }}</p>
                }
              </div>

              <div class="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-2xl bg-base-200 p-5">
                <div class="mr-auto">
                  <p class="text-sm text-base-content/60">Precio</p>
                  <p class="font-display text-3xl font-semibold tabular-nums text-primary">{{ c.precio | pesos }}</p>
                </div>
                @if (whatsappHref(); as href) {
                  <a [href]="href" target="_blank" rel="noopener" class="btn btn-primary w-full gap-2 sm:w-auto">
                    <app-icon name="whatsapp" [size]="18" />
                    Consultar por este curso
                  </a>
                }
              </div>

              @if (datos().length) {
                <dl class="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                  @for (d of datos(); track d.titulo) {
                    <div class="flex items-start gap-3">
                      <app-icon [name]="d.icono" [size]="20" className="mt-0.5 shrink-0 text-primary" />
                      <div class="min-w-0">
                        <dt class="text-sm text-base-content/60">{{ d.titulo }}</dt>
                        <dd class="font-medium">{{ d.valor }}</dd>
                      </div>
                    </div>
                  }
                </dl>
              }

              @if (c.requisitoImportante) {
                <div class="flex items-start gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4">
                  <app-icon name="alert-circle" [size]="20" className="mt-0.5 shrink-0 text-warning" />
                  <div>
                    <p class="font-semibold">Importante</p>
                    <p class="whitespace-pre-line text-base-content/80">{{ c.requisitoImportante }}</p>
                  </div>
                </div>
              }

              @if (c.temario?.length) {
                <section>
                  <h2 class="font-display text-xl font-semibold">Qué vas a aprender</h2>
                  <ul class="mt-4 grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
                    @for (item of c.temario; track $index) {
                      <li class="flex items-start gap-2">
                        <app-icon name="check-circle" [size]="18" className="mt-0.5 shrink-0 text-primary" />
                        <span>{{ item }}</span>
                      </li>
                    }
                  </ul>
                </section>
              }
            </div>
          </div>

          <dialog #imagenModal class="modal" [attr.aria-label]="'Imagen de ' + c.nombre">
            <div class="modal-box max-h-none w-auto max-w-[95vw] overflow-visible bg-transparent p-0 shadow-none">
              <img [src]="c.urlImagen" [alt]="c.nombre" class="max-h-[90vh] w-auto max-w-full rounded-lg" />
              <form method="dialog">
                <button class="btn btn-circle btn-sm absolute right-2 top-2" aria-label="Cerrar">✕</button>
              </form>
            </div>
            <form method="dialog" class="modal-backdrop"><button>Cerrar</button></form>
          </dialog>
        } @else {
          <div class="py-16 text-center">
            <p class="text-lg font-medium">Este curso no está disponible</p>
            <p class="mt-1 text-base-content/60">Puede que haya terminado o que el link esté mal escrito.</p>
            <a routerLink="/cursos-info" class="btn btn-primary mt-6">Ver los cursos disponibles</a>
          </div>
        }
      </main>

      <footer class="border-t border-base-300 py-8 text-center text-sm text-base-content/60">
        <p>© {{ currentYear }} {{ branding().nombre }}</p>
        <p class="mt-1 text-xs">Powered by {{ poweredBy }}</p>
      </footer>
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
  currentYear = new Date().getFullYear();
  protected readonly poweredBy = POWERED_BY_NAME;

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
    // Se llega desde el listado, que puede estar scrolleado.
    window.scrollTo(0, 0);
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
