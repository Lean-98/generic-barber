import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { BrandingService } from '../../core/services/branding.service';
import { ProductosService } from '../../shared/services/productos.service';
import { Producto } from '../../shared/models/producto.model';
import { IconComponent } from '../../shared/ui/icon.component';
import { WebHeaderComponent } from '../../shared/ui/web/web-header.component';
import { WebFooterComponent } from '../../shared/ui/web/web-footer.component';
import { WebTituloComponent } from '../../shared/ui/web/web-titulo.component';
import { ProductoCardComponent } from '../../shared/ui/web/producto-card.component';

@Component({
  selector: 'app-tienda',
  standalone: true,
  imports: [IconComponent, WebHeaderComponent, WebFooterComponent, WebTituloComponent, ProductoCardComponent],
  template: `
    <div class="min-h-screen bg-base-100 text-base-content">
      <app-web-header />

      <section class="border-b border-base-content/10 py-16 lg:py-24">
        <div class="px-4 sm:px-6">
          <app-web-titulo [etiqueta]="c().nombre" [titulo]="c().productosTitulo || 'Nuestros productos'" [bajada]="c().productosDescripcion" [h1]="true" />
        </div>
      </section>

      <main class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
        @if (cargando()) {
          <div class="flex items-center justify-center gap-2 py-16">
            <app-icon name="loader" [size]="20" className="animate-spin" />
            <span class="text-base-content/70">Cargando...</span>
          </div>
        } @else if (productos().length === 0) {
          <p class="py-16 text-center text-base-content/60">Todavía no hay productos cargados.</p>
        } @else {
          @if (categorias().length > 1) {
            <div class="mb-12 flex flex-wrap justify-center gap-2" role="group" aria-label="Filtrar por categoría">
              <button type="button" class="btn btn-sm" [class.btn-primary]="categoria() === null" [class.btn-outline]="categoria() !== null" (click)="categoria.set(null)">
                Todos
              </button>
              @for (cat of categorias(); track cat) {
                <button type="button" class="btn btn-sm" [class.btn-primary]="categoria() === cat" [class.btn-outline]="categoria() !== cat" (click)="categoria.set(cat)">
                  {{ cat }}
                </button>
              }
            </div>
          }

          <div class="grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 lg:grid-cols-3 xl:grid-cols-4">
            @for (p of filtrados(); track p.idProducto) {
              <app-producto-card [producto]="p" />
            }
          </div>
        }
      </main>

      <app-web-footer />
    </div>
  `,
})
export class TiendaComponent implements OnInit {
  private readonly productosService = inject(ProductosService);

  c = inject(BrandingService).branding;
  productos = signal<Producto[]>([]);
  cargando = signal(true);
  /** null = todas. */
  categoria = signal<string | null>(null);

  categorias = computed(() => [...new Set(this.productos().map((p) => p.categoria?.nombre).filter((n): n is string => !!n))].sort());
  filtrados = computed(() => {
    const cat = this.categoria();
    return cat ? this.productos().filter((p) => p.categoria?.nombre === cat) : this.productos();
  });

  ngOnInit(): void {
    this.productosService.findAll(true, undefined, 1, 100).subscribe({
      next: (res) => {
        this.productos.set(res.data);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }
}
