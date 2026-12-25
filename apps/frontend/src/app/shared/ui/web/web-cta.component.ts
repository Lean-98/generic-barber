import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../icon.component';

/** Franja de cierre de página: invita a reservar. */
@Component({
  selector: 'app-web-cta',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    <section class="border-t border-base-content/10 bg-base-200">
      <div class="mx-auto flex max-w-6xl flex-col items-center gap-8 px-4 py-20 text-center sm:px-6 lg:py-24">
        <h2 class="text-5xl sm:text-6xl lg:text-7xl">{{ titulo }}</h2>
        <a routerLink="/reservar" class="btn btn-primary btn-lg px-12">
          <app-icon name="calendar" [size]="18" />
          Reservar turno
        </a>
      </div>
    </section>
  `,
})
export class WebCtaComponent {
  @Input() titulo = 'Reservá tu turno';
}
