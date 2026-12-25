import { Component, OnInit, inject, signal } from '@angular/core';
import { BrandingService } from '../../core/services/branding.service';
import { CursosService } from '../../shared/services/cursos.service';
import { Curso } from '../../shared/models/curso.model';
import { IconComponent } from '../../shared/ui/icon.component';
import { WebHeaderComponent } from '../../shared/ui/web/web-header.component';
import { WebFooterComponent } from '../../shared/ui/web/web-footer.component';
import { WebTituloComponent } from '../../shared/ui/web/web-titulo.component';
import { CursoCardComponent } from '../../shared/ui/web/curso-card.component';

/** Listado público de cursos. El temario, los requisitos y la inscripción están en el detalle. */
@Component({
  selector: 'app-cursos-info',
  standalone: true,
  imports: [IconComponent, WebHeaderComponent, WebFooterComponent, WebTituloComponent, CursoCardComponent],
  template: `
    <div class="min-h-screen bg-base-100 text-base-content">
      <app-web-header />

      <section class="border-b border-base-content/10 py-16 lg:py-24">
        <div class="px-4 sm:px-6">
          <app-web-titulo [etiqueta]="c().nombre" [titulo]="c().cursosTitulo || 'Nuestros cursos'" [bajada]="c().cursosDescripcion" [h1]="true" />
        </div>
      </section>

      <main class="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
        @if (cargando()) {
          <div class="flex items-center justify-center gap-2 py-16">
            <app-icon name="loader" [size]="20" className="animate-spin" />
            <span class="text-base-content/70">Cargando...</span>
          </div>
        } @else if (cursos().length === 0) {
          <p class="py-16 text-center text-base-content/60">Todavía no hay cursos cargados.</p>
        } @else {
          <div class="grid gap-6" [class]="grid()">
            @for (curso of cursos(); track curso.idCurso) {
              <app-curso-card [curso]="curso" />
            }
          </div>
        }
      </main>

      <app-web-footer />
    </div>
  `,
})
export class CursosInfoComponent implements OnInit {
  private readonly cursosService = inject(CursosService);

  c = inject(BrandingService).branding;
  cursos = signal<Curso[]>([]);
  cargando = signal(true);

  /** Con 1 o 2 cursos la grilla se angosta y queda centrada. */
  grid(): string {
    const n = this.cursos().length;
    if (n === 1) return 'mx-auto max-w-sm';
    if (n === 2) return 'mx-auto max-w-3xl sm:grid-cols-2';
    return 'sm:grid-cols-2 lg:grid-cols-3';
  }

  ngOnInit(): void {
    this.cursosService.findAll(true, 1, 100).subscribe({
      next: (res) => {
        this.cursos.set(res.data);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }
}
