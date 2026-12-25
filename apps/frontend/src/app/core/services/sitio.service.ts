import { Injectable, inject, signal } from '@angular/core';
import { ProductosService } from '../../shared/services/productos.service';
import { CursosService } from '../../shared/services/cursos.service';

/** Lo que el menú de la web necesita saber para mostrar u ocultar secciones. Se pide una vez. */
@Injectable({
  providedIn: 'root',
})
export class SitioService {
  private readonly productosService = inject(ProductosService);
  private readonly cursosService = inject(CursosService);
  private pedido = false;

  hayProductos = signal(false);
  hayCursos = signal(false);

  cargar(): void {
    if (this.pedido) return;
    this.pedido = true;
    this.productosService.findAll(true, undefined, 1, 1).subscribe({
      next: (res) => this.hayProductos.set(res.total > 0),
      error: () => {},
    });
    this.cursosService.findAll(true, 1, 1).subscribe({
      next: (res) => this.hayCursos.set(res.total > 0),
      error: () => {},
    });
  }
}
