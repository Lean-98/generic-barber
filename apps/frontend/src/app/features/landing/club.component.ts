import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { BrandingService } from '../../core/services/branding.service';
import { IconComponent } from '../../shared/ui/icon.component';
import { ServiciosService } from '../../shared/services/servicios.service';
import { nombreClub, reglaClub, textoBeneficioCumple } from '../../shared/utils/fidelizacion.util';
import { WebHeaderComponent } from '../../shared/ui/web/web-header.component';
import { WebFooterComponent } from '../../shared/ui/web/web-footer.component';
import { WebCtaComponent } from '../../shared/ui/web/web-cta.component';

@Component({
  selector: 'app-club',
  standalone: true,
  imports: [IconComponent, WebHeaderComponent, WebFooterComponent, WebCtaComponent],
  template: `
    <div class="min-h-screen bg-base-100 text-base-content">
      <app-web-header />

      <section class="border-b border-base-content/10 py-16 lg:py-24">
        <div class="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6" [class.lg:grid-cols-2]="c().clubImagenUrl">
          <div class="text-center" [class.lg:text-left]="c().clubImagenUrl">
            <p class="web-etiqueta web-etiqueta-centro" [class]="c().clubImagenUrl ? 'lg:justify-start lg:after:hidden' : ''">Programa de beneficios</p>
            <h1 class="mt-4 text-6xl sm:text-7xl lg:text-8xl">
              {{ c().clubNombre }} <span class="text-primary">Club</span>
            </h1>
            @if (c().clubBajada; as bajada) {
              <p class="mx-auto mt-5 max-w-xl text-base-content/65 sm:text-lg" [class.lg:mx-0]="c().clubImagenUrl">{{ bajada }}</p>
            }
          </div>
          @if (c().clubImagenUrl; as imagen) {
            <img
              [src]="imagen"
              [alt]="'Tarjeta ' + nombreClub()"
              class="mx-auto w-full max-w-lg -rotate-2 shadow-2xl ring-1 ring-primary/30 transition-transform duration-500 motion-safe:hover:rotate-0"
            />
          }
        </div>
      </section>

      @if (!cargado()) {
        <div class="flex items-center justify-center gap-2 py-24">
          <app-icon name="loader" [size]="20" className="animate-spin" />
          <span class="text-base-content/70">Cargando...</span>
        </div>
      } @else {
        <!-- La regla del club: una tarjeta de sellos donde el último es el descuento. -->
        @if (club(); as regla) {
          <section class="bg-primary text-neutral">
            <div class="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6 lg:py-24">
              <p class="text-xs font-semibold uppercase tracking-[0.3em] opacity-80">Programa de visitas</p>
              <h2 class="mt-4 text-5xl sm:text-6xl lg:text-7xl">Cada {{ regla.visitasRequeridas }} visitas, {{ regla.descuento }} de descuento</h2>
              <div class="mx-auto mt-10 flex max-w-3xl flex-wrap justify-center gap-2 sm:gap-3" aria-hidden="true">
                @for (n of sellos(); track n) {
                  @if (n < regla.visitasRequeridas) {
                    <span class="font-urbana flex h-14 w-14 items-center justify-center border-2 border-current text-2xl opacity-70 sm:h-16 sm:w-16 sm:text-3xl">{{ n }}</span>
                  } @else {
                    <span class="font-urbana flex h-14 min-w-14 items-center justify-center bg-neutral px-3 text-2xl text-neutral-content sm:h-16 sm:min-w-16 sm:text-3xl">{{ regla.descuento }}</span>
                  }
                }
              </div>
              <p class="mx-auto mt-10 max-w-2xl opacity-85">
                En tu visita número {{ regla.visitasRequeridas }} se aplica el descuento al cobrar, y vuelve a empezar.
                Te avisamos cuántas llevás en el mail de cada turno.
              </p>
              @if (serviciosQueSuman().length > 0) {
                <p class="mx-auto mt-3 max-w-2xl text-sm opacity-85">
                  <span class="font-semibold uppercase tracking-[0.15em]">Suman:</span> {{ serviciosQueSuman().join(', ') }}.
                </p>
              }
            </div>
          </section>
        }

        @if (beneficios().length === 0 && !club()) {
          <p class="py-24 text-center text-base-content/60">Todavía no hay beneficios cargados.</p>
        } @else if (beneficios().length > 0) {
          <section class="py-20 lg:py-28">
            <div class="mx-auto max-w-6xl px-4 sm:px-6">
              <p class="web-etiqueta web-etiqueta-centro">Beneficios</p>
              <div class="mt-12 grid border-l border-t border-base-content/10 sm:grid-cols-2">
                @for (beneficio of beneficios(); track beneficio.clave; let i = $index) {
                  <article class="border-b border-r border-base-content/10 p-8 transition-colors hover:bg-base-200 lg:p-12">
                    <p class="text-sm font-semibold tabular-nums text-primary">{{ (i + 1).toString().padStart(2, '0') }}</p>
                    <h3 class="mt-4 text-4xl">{{ beneficio.titulo }}</h3>
                    <p class="mt-4 text-base-content/70">{{ beneficio.descripcion }}</p>
                  </article>
                }
              </div>

              @if (c().clubNota; as nota) {
                <p class="mx-auto mt-12 flex max-w-2xl items-center justify-center gap-3 text-center text-sm text-base-content/70">
                  <app-icon name="scissors" [size]="18" className="shrink-0 text-primary" />
                  {{ nota }}
                </p>
              }
            </div>
          </section>
        }
      }

      <app-web-cta />
      <app-web-footer />
    </div>
  `,
})
export class ClubComponent implements OnInit {
  private readonly brandingService = inject(BrandingService);
  private readonly serviciosService = inject(ServiciosService);

  c = this.brandingService.branding;
  cargado = this.brandingService.cargado;
  serviciosQueSuman = signal<string[]>([]);

  nombreClub = computed(() => nombreClub(this.c().clubNombre));

  club = computed(() => reglaClub(this.c()));
  /** 1..N; con muchas visitas no se dibujan todas (más de 12 no entran bien). */
  sellos = computed(() => {
    const n = this.club()?.visitasRequeridas ?? 0;
    return n > 0 && n <= 12 ? Array.from({ length: n }, (_, i) => i + 1) : [];
  });

  /**
   * Con el beneficio de cumpleaños activo, su tarjeta se arma desde la
   * configuración (aunque el texto manual esté vacío) para que diga lo que
   * de verdad se aplica.
   */
  beneficios = computed(() => {
    const config = this.c();
    const textoCumple = textoBeneficioCumple(config);
    const bloques = [...(config.clubBeneficios ?? [])];
    if (textoCumple && !bloques.some((b) => b.clave === 'cumpleanos')) {
      bloques.push({ clave: 'cumpleanos', titulo: 'Beneficio de cumpleaños', descripcion: '' });
    }
    return bloques
      .map((b) => (b.clave === 'cumpleanos' && textoCumple ? { ...b, descripcion: textoCumple } : b))
      .filter((b) => !!b.descripcion?.trim());
  });

  ngOnInit(): void {
    this.serviciosService.findAll(true, undefined, 1, 100).subscribe({
      next: (res) => this.serviciosQueSuman.set(res.data.filter((s) => s.cuentaParaFidelizacion).map((s) => s.nombre)),
      error: () => this.serviciosQueSuman.set([]),
    });
  }
}
