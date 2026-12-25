import { Component, Input } from '@angular/core';

/** Encabezado de sección de la web: número ("— 01 —") o etiqueta, título grande y bajada opcional. */
@Component({
  selector: 'app-web-titulo',
  standalone: true,
  template: `
    <div [class]="centro ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl'">
      @if (numero || etiqueta) {
        <p class="web-etiqueta" [class.web-etiqueta-centro]="centro">
          @if (numero) {
            <span class="tabular-nums">{{ numero.toString().padStart(2, '0') }}</span>
          }
          {{ etiqueta }}
        </p>
      }
      @if (h1) {
        <h1 class="mt-4 text-5xl sm:text-6xl lg:text-7xl">{{ titulo }}</h1>
      } @else {
        <h2 class="mt-4 text-4xl sm:text-5xl lg:text-6xl">{{ titulo }}</h2>
      }
      @if (bajada) {
        <p class="mt-5 whitespace-pre-line text-base text-base-content/65 sm:text-lg" [class.mx-auto]="centro" [class.max-w-2xl]="centro">{{ bajada }}</p>
      }
    </div>
  `,
})
export class WebTituloComponent {
  @Input() numero?: number;
  @Input() etiqueta?: string | null;
  @Input({ required: true }) titulo!: string;
  @Input() bajada?: string | null;
  @Input() centro = true;
  /** Título principal de la página (h1 en vez de h2). */
  @Input() h1 = false;
}
