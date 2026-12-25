import { Component, computed, inject } from '@angular/core';
import { BrandingService } from '../../core/services/branding.service';
import { IconComponent } from '../../shared/ui/icon.component';
import { WebHeaderComponent } from '../../shared/ui/web/web-header.component';
import { WebFooterComponent } from '../../shared/ui/web/web-footer.component';
import { WebTituloComponent } from '../../shared/ui/web/web-titulo.component';
import { WebCtaComponent } from '../../shared/ui/web/web-cta.component';

@Component({
  selector: 'app-nosotros',
  standalone: true,
  imports: [IconComponent, WebHeaderComponent, WebFooterComponent, WebTituloComponent, WebCtaComponent],
  template: `
    <div class="min-h-screen bg-base-100 text-base-content">
      <app-web-header />

      <section class="border-b border-base-content/10 py-16 lg:py-24">
        <div class="px-4 sm:px-6">
          <app-web-titulo [etiqueta]="c().nombre" titulo="Nosotros" [bajada]="c().sobreNosotrosBajada" [h1]="true" />
        </div>
      </section>

      @if (!cargado()) {
        <div class="flex items-center justify-center gap-2 py-24">
          <app-icon name="loader" [size]="20" className="animate-spin" />
          <span class="text-base-content/70">Cargando...</span>
        </div>
      } @else if (bloques().length === 0) {
        <p class="py-24 text-center text-base-content/60">Todavía no hay contenido cargado.</p>
      } @else {
        @if (destacado(); as bloque) {
          <section class="py-20 lg:py-28">
            <div class="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:gap-20">
              <div>
                <p class="web-etiqueta"><span class="tabular-nums">01</span></p>
                <h2 class="mt-4 text-5xl sm:text-6xl lg:text-7xl">{{ bloque.titulo }}</h2>
              </div>
              <p class="whitespace-pre-line text-lg text-base-content/75 lg:pt-12 lg:text-xl">{{ bloque.descripcion }}</p>
            </div>
          </section>
        }
        @if (resto().length > 0) {
          <section class="border-t border-base-content/10">
            <div class="mx-auto grid max-w-6xl divide-y divide-base-content/10 sm:divide-x sm:divide-y-0" [class]="columnas()">
              @for (bloque of resto(); track bloque.clave; let i = $index) {
                <article class="px-4 py-14 sm:px-8 lg:px-10 lg:py-20">
                  <p class="text-sm font-semibold tabular-nums text-primary">{{ (i + 2).toString().padStart(2, '0') }}</p>
                  <h2 class="mt-4 text-4xl">{{ bloque.titulo }}</h2>
                  <p class="mt-4 whitespace-pre-line text-base-content/70">{{ bloque.descripcion }}</p>
                </article>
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
export class NosotrosComponent {
  private readonly brandingService = inject(BrandingService);

  c = this.brandingService.branding;
  cargado = this.brandingService.cargado;

  bloques = computed(() => (this.c().sobreNosotros ?? []).filter((b) => !!b.descripcion?.trim()));
  destacado = computed(() => this.bloques()[0]);
  resto = computed(() => this.bloques().slice(1));
  columnas = computed(() => (this.resto().length >= 3 ? 'sm:grid-cols-3' : this.resto().length === 2 ? 'sm:grid-cols-2' : ''));
}
