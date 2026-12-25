import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Curso } from '../../models/curso.model';
import { PesosPipe } from '../../pipes/pesos.pipe';
import { FechaArPipe } from '../../pipes/fecha-ar.pipe';
import { IconComponent } from '../icon.component';

/** Tarjeta de curso de la web. El flyer se ve entero (suelen tener texto). */
@Component({
  selector: 'app-curso-card',
  standalone: true,
  imports: [RouterLink, PesosPipe, FechaArPipe, IconComponent],
  template: `
    <article class="group flex h-full flex-col border border-base-content/10 bg-base-100 transition-colors hover:border-primary/60">
      <a [routerLink]="['/cursos-info', curso.idCurso]" class="relative block aspect-[4/5] overflow-hidden bg-base-200" [attr.aria-label]="'Ver detalles de ' + curso.nombre">
        @if (curso.urlImagen) {
          <img [src]="curso.urlImagen" alt="" aria-hidden="true" class="absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-xl" loading="lazy" />
          <img [src]="curso.urlImagen" [alt]="curso.nombre" class="relative h-full w-full object-contain transition-transform duration-700 ease-out motion-safe:group-hover:scale-[1.03]" loading="lazy" />
        } @else {
          <div class="flex h-full w-full items-center justify-center text-base-content/20">
            <app-icon name="graduation-cap" [size]="48" />
          </div>
        }
      </a>
      <div class="flex flex-1 flex-col p-5 sm:p-6">
        @if (curso.subtitulo) {
          <p class="text-[11px] font-semibold uppercase tracking-[0.25em] text-primary">{{ curso.subtitulo }}</p>
        }
        <h3 class="mt-2 text-3xl leading-none">
          <a [routerLink]="['/cursos-info', curso.idCurso]" class="hover:text-primary">{{ curso.nombre }}</a>
        </h3>

        <ul class="mb-6 mt-4 space-y-1.5 text-sm text-base-content/65">
          @if (curso.fechaInicio) {
            <li class="flex items-center gap-2">
              <app-icon name="calendar" [size]="14" className="shrink-0 text-primary" />
              @if (curso.fechaFin) {
                {{ curso.fechaInicio | fechaAr: 'diaMes' : true }} al {{ curso.fechaFin | fechaAr: 'diaMes' : true }}
              } @else {
                Empieza el {{ curso.fechaInicio | fechaAr: 'diaMes' : true }}
              }
            </li>
          }
          @if (curso.duracion) {
            <li class="flex items-center gap-2"><app-icon name="clock" [size]="14" className="shrink-0 text-primary" />{{ curso.duracion }}</li>
          }
          @if (curso.cupos) {
            <li class="flex items-center gap-2"><app-icon name="users" [size]="14" className="shrink-0 text-primary" />Cupos limitados: {{ curso.cupos }}</li>
          }
        </ul>

        <div class="mt-auto flex items-end justify-between gap-4 border-t border-base-content/10 pt-5">
          <div>
            <p class="text-[11px] uppercase tracking-[0.2em] text-base-content/50">Precio</p>
            <p class="text-xl font-semibold tabular-nums text-primary">{{ curso.precio | pesos }}</p>
          </div>
          <a [routerLink]="['/cursos-info', curso.idCurso]" class="btn btn-outline btn-sm group-hover:btn-primary">
            Ver detalles
            <app-icon name="arrow-right" [size]="14" />
          </a>
        </div>
      </div>
    </article>
  `,
})
export class CursoCardComponent {
  @Input({ required: true }) curso!: Curso;
}
