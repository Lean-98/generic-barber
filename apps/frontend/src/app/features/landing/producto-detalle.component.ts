import { Component, DestroyRef, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { BrandingService } from '../../core/services/branding.service';
import { ProductosService } from '../../shared/services/productos.service';
import { Producto } from '../../shared/models/producto.model';
import { IconComponent } from '../../shared/ui/icon.component';
import { PesosPipe } from '../../shared/pipes/pesos.pipe';
import { whatsappLinkConMensaje } from '../../shared/utils/whatsapp.util';
import { WebHeaderComponent } from '../../shared/ui/web/web-header.component';
import { WebFooterComponent } from '../../shared/ui/web/web-footer.component';
import { ProductoCardComponent } from '../../shared/ui/web/producto-card.component';

/** Detalle público de un producto. Tiene su propio link, así se puede compartir. */
@Component({
  selector: 'app-producto-detalle',
  standalone: true,
  imports: [RouterLink, IconComponent, PesosPipe, WebHeaderComponent, WebFooterComponent, ProductoCardComponent],
  template: `
    <div class="min-h-screen bg-base-100 text-base-content">
      <app-web-header />

      <main class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-12">
        <nav class="mb-8 flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-base-content/50" aria-label="Ubicación en la web">
          <a routerLink="/" class="hover:text-base-content">Inicio</a>
          <span>/</span>
          <a routerLink="/tienda" class="hover:text-base-content">Tienda</a>
          @if (producto(); as p) {
            <span>/</span>
            <span class="text-base-content">{{ p.nombre }}</span>
          }
        </nav>

        @if (cargando()) {
          <div class="flex items-center justify-center gap-2 py-24">
            <app-icon name="loader" [size]="20" className="animate-spin" />
            <span class="text-base-content/70">Cargando...</span>
          </div>
        } @else if (producto(); as p) {
          <div class="grid gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              @if (p.urlImagen) {
                <button type="button" class="group relative block aspect-square w-full cursor-zoom-in overflow-hidden bg-base-200 lg:sticky lg:top-28" (click)="ampliar()" [attr.aria-label]="'Ampliar la imagen de ' + p.nombre">
                  <img [src]="p.urlImagen" [alt]="p.nombre" class="h-full w-full object-cover transition-transform duration-700 motion-safe:group-hover:scale-105" />
                  <span class="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center bg-base-100/80 backdrop-blur-sm">
                    <app-icon name="search" [size]="18" />
                  </span>
                </button>
              } @else {
                <div class="flex aspect-square w-full items-center justify-center bg-base-200 text-base-content/20">
                  <app-icon name="shopping-bag" [size]="64" />
                </div>
              }
            </div>

            <div class="flex flex-col">
              @if (p.categoria?.nombre; as categoria) {
                <p class="web-etiqueta">{{ categoria }}</p>
              }
              <h1 class="mt-4 text-5xl sm:text-6xl lg:text-7xl">{{ p.nombre }}</h1>

              <div class="mt-6 flex flex-wrap items-center gap-4">
                <p class="text-3xl font-semibold tabular-nums text-primary">{{ p.precio | pesos }}</p>
                @if (p.stock === 0) {
                  <span class="border border-base-content/30 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-base-content/70">Sin stock</span>
                } @else if (p.stock != null) {
                  <span class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-success">
                    <span class="h-2 w-2 rounded-full bg-success"></span>
                    En stock
                  </span>
                }
              </div>

              @if (p.descripcion) {
                <p class="mt-8 whitespace-pre-line border-t border-base-content/10 pt-8 text-base-content/75 sm:text-lg">{{ p.descripcion }}</p>
              }

              <div class="mt-10 flex flex-col gap-3 sm:flex-row">
                @if (whatsappHref(); as href) {
                  <a [href]="href" target="_blank" rel="noopener" class="btn btn-primary btn-lg flex-1">
                    <app-icon name="whatsapp" [size]="18" />
                    {{ p.stock === 0 ? 'Avisame cuando haya' : 'Consultar por WhatsApp' }}
                  </a>
                }
                <a routerLink="/reservar" class="btn btn-outline btn-lg flex-1">Reservar turno</a>
              </div>

              @if (c().direccion; as direccion) {
                <p class="mt-10 flex items-start gap-3 border-t border-base-content/10 pt-8 text-sm text-base-content/70">
                  <app-icon name="map-pin" [size]="18" className="mt-0.5 shrink-0 text-primary" />
                  <span>{{ direccion }}</span>
                </p>
              }
            </div>
          </div>

          @if (relacionados().length > 0) {
            <section class="mt-24 border-t border-base-content/10 pt-16">
              <p class="web-etiqueta web-etiqueta-centro">Otros productos</p>
              <div class="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
                @for (r of relacionados(); track r.idProducto) {
                  <app-producto-card [producto]="r" />
                }
              </div>
            </section>
          }

          <dialog #imagenModal class="modal" [attr.aria-label]="'Imagen de ' + p.nombre">
            <div class="modal-box max-h-none w-auto max-w-[95vw] overflow-visible rounded-none bg-transparent p-0 shadow-none">
              <img [src]="p.urlImagen" [alt]="p.nombre" class="max-h-[90vh] w-auto max-w-full" />
              <form method="dialog">
                <button class="btn btn-circle btn-sm absolute right-2 top-2 border-none bg-black/60 text-white hover:bg-black" aria-label="Cerrar">✕</button>
              </form>
            </div>
            <form method="dialog" class="modal-backdrop bg-black/90"><button>Cerrar</button></form>
          </dialog>
        } @else {
          <div class="py-24 text-center">
            <h1 class="text-5xl">Este producto no está disponible</h1>
            <p class="mt-3 text-base-content/60">Puede que ya no lo vendamos o que el link esté mal escrito.</p>
            <a routerLink="/tienda" class="btn btn-primary mt-8 px-8">Ver los productos</a>
          </div>
        }
      </main>

      <app-web-footer />
    </div>
  `,
})
export class ProductoDetalleComponent implements OnInit {
  private readonly productosService = inject(ProductosService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly imagenModal = viewChild<ElementRef<HTMLDialogElement>>('imagenModal');

  c = inject(BrandingService).branding;
  /** null = no existe o ya no está vigente. */
  producto = signal<Producto | null>(null);
  cargando = signal(true);
  private todos = signal<Producto[]>([]);

  /** Hasta 4: primero los de la misma categoría, después el resto. */
  relacionados = computed(() => {
    const p = this.producto();
    if (!p) return [];
    const otros = this.todos().filter((o) => o.idProducto !== p.idProducto);
    const misma = otros.filter((o) => p.idCategoria && o.idCategoria === p.idCategoria);
    const resto = otros.filter((o) => !misma.includes(o));
    return [...misma, ...resto].slice(0, 4);
  });

  whatsappHref = computed(() => {
    const url = this.c().whatsappUrl;
    const p = this.producto();
    return url && p ? whatsappLinkConMensaje(url, `Hola! Quiero consultar por el producto "${p.nombre}"`) : null;
  });

  ngOnInit(): void {
    this.productosService.findAll(true, undefined, 1, 100).subscribe({
      next: (res) => this.todos.set(res.data),
      error: () => {},
    });
    // Se escucha el parámetro porque desde "Otros productos" se pasa
    // a otro producto sin salir de esta página.
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => this.cargar(Number(params.get('id'))));
  }

  ampliar(): void {
    this.imagenModal()?.nativeElement.showModal();
  }

  private cargar(id: number): void {
    this.cargando.set(true);
    this.producto.set(null);
    if (!Number.isInteger(id) || id <= 0) {
      this.cargando.set(false);
      return;
    }
    this.productosService.findOne(id).subscribe({
      next: (producto) => {
        this.producto.set(producto.vigente ? producto : null);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }
}
