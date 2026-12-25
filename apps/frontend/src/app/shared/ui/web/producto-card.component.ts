import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Producto } from '../../models/producto.model';
import { PesosPipe } from '../../pipes/pesos.pipe';
import { IconComponent } from '../icon.component';

/** Tarjeta de producto de la web: toda la tarjeta lleva al detalle. */
@Component({
  selector: 'app-producto-card',
  standalone: true,
  imports: [RouterLink, PesosPipe, IconComponent],
  template: `
    <a [routerLink]="['/tienda', producto.idProducto]" class="group block">
      <div class="relative aspect-square overflow-hidden bg-base-200">
        @if (producto.urlImagen) {
          <img
            [src]="producto.urlImagen"
            [alt]="producto.nombre"
            loading="lazy"
            class="h-full w-full object-cover transition-transform duration-700 ease-out motion-safe:group-hover:scale-105"
          />
        } @else {
          <div class="flex h-full w-full items-center justify-center text-base-content/20">
            <app-icon name="shopping-bag" [size]="44" />
          </div>
        }
        @if (producto.stock === 0) {
          <span class="absolute left-0 top-3 bg-base-content px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-base-100">Sin stock</span>
        }
        <span class="absolute inset-x-0 bottom-0 flex translate-y-full items-center justify-center gap-2 bg-primary py-2.5 text-xs font-bold uppercase tracking-[0.2em] text-primary-content transition-transform duration-300 group-hover:translate-y-0 max-lg:hidden">
          Ver detalle
          <app-icon name="arrow-right" [size]="14" />
        </span>
      </div>
      <div class="pt-4 text-center">
        @if (producto.categoria?.nombre; as categoria) {
          <p class="text-[11px] font-semibold uppercase tracking-[0.25em] text-base-content/50">{{ categoria }}</p>
        }
        <h3 class="mt-1.5 text-2xl leading-none transition-colors group-hover:text-primary">{{ producto.nombre }}</h3>
        <p class="mt-2 font-semibold tabular-nums text-primary">{{ producto.precio | pesos }}</p>
      </div>
    </a>
  `,
})
export class ProductoCardComponent {
  @Input({ required: true }) producto!: Producto;
}
