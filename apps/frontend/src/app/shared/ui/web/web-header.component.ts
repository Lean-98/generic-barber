import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { BrandingService } from '../../../core/services/branding.service';
import { SitioService } from '../../../core/services/sitio.service';
import { ThemeService } from '../../../core/services/theme.service';
import { IconComponent } from '../icon.component';
import { BrandMarkComponent } from '../brand-mark.component';
import { nombreClub } from '../../utils/fidelizacion.util';

interface ItemMenu {
  texto: string;
  ruta: string;
  /** Sección del inicio (/#servicios). */
  seccion?: string;
}

/** Menú de la web pública: el mismo en todas las páginas. */
@Component({
  selector: 'app-web-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, IconComponent, BrandMarkComponent],
  template: `
    <header class="sticky top-0 z-40 border-b border-base-content/10 bg-base-100/85 backdrop-blur-md">
      <div class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:h-20 xl:grid xl:grid-cols-[1fr_auto_1fr]">
        <a routerLink="/" class="flex min-w-0 items-center gap-3 justify-self-start" (click)="abierto.set(false)">
          <app-brand-mark [hero]="true" barHeight="h-9" textSize="text-2xl" nameClass="font-urbana hidden truncate tracking-wide sm:inline" />
        </a>

        <nav class="hidden items-center gap-7 xl:flex" aria-label="Secciones">
          @for (item of items(); track item.texto) {
            <a
              [routerLink]="item.ruta"
              [fragment]="item.seccion"
              [routerLinkActive]="item.seccion ? [] : ['!text-primary']"
              class="text-xs font-semibold uppercase tracking-[0.2em] text-base-content/70 transition-colors hover:text-base-content"
            >
              {{ item.texto }}
            </a>
          }
        </nav>

        <div class="flex items-center gap-1 justify-self-end sm:gap-2">
          <button type="button" class="btn btn-ghost btn-square btn-sm" (click)="theme.toggle()" [attr.aria-label]="theme.oscuro() ? 'Ver en modo claro' : 'Ver en modo oscuro'">
            <app-icon [name]="theme.oscuro() ? 'sun' : 'moon'" [size]="18" />
          </button>
          <a routerLink="/reservar" class="btn btn-primary btn-sm hidden px-5 sm:inline-flex">Reservar</a>
          <button type="button" class="btn btn-ghost btn-square btn-sm xl:hidden" (click)="abierto.set(!abierto())" [attr.aria-expanded]="abierto()" aria-label="Menú">
            <app-icon [name]="abierto() ? 'x' : 'menu'" [size]="22" />
          </button>
        </div>
      </div>
    </header>

    @if (abierto()) {
      <div class="fixed inset-x-0 bottom-0 top-16 z-50 flex flex-col overflow-y-auto bg-base-100 px-6 pb-10 pt-6 lg:top-20 xl:hidden">
        <nav class="flex flex-col divide-y divide-base-content/10 border-y border-base-content/10" aria-label="Secciones">
          @for (item of items(); track item.texto; let i = $index) {
            <a [routerLink]="item.ruta" [fragment]="item.seccion" class="flex items-baseline gap-4 py-4" (click)="abierto.set(false)">
              <span class="w-6 text-xs font-semibold text-primary tabular-nums">{{ (i + 1).toString().padStart(2, '0') }}</span>
              <span class="font-urbana text-4xl uppercase tracking-wide">{{ item.texto }}</span>
            </a>
          }
        </nav>
        <a routerLink="/reservar" class="btn btn-primary btn-lg mt-8 w-full" (click)="abierto.set(false)">Reservar turno</a>
      </div>
    }
  `,
})
export class WebHeaderComponent {
  private readonly sitio = inject(SitioService);
  private readonly branding = inject(BrandingService).branding;
  protected readonly theme = inject(ThemeService);

  abierto = signal(false);

  items = computed<ItemMenu[]>(() => {
    const c = this.branding();
    const items: ItemMenu[] = [];
    if (c.mostrarServicios) items.push({ texto: 'Servicios', ruta: '/', seccion: 'servicios' });
    if (c.mostrarNosotros) items.push({ texto: 'Nosotros', ruta: '/nosotros' });
    if (c.mostrarTienda && this.sitio.hayProductos()) items.push({ texto: 'Productos', ruta: '/tienda' });
    if (c.mostrarCursos && this.sitio.hayCursos()) items.push({ texto: 'Cursos', ruta: '/cursos-info' });
    if (c.mostrarGaleria && c.galeriaUrls?.length) items.push({ texto: 'Galería', ruta: '/', seccion: 'galeria' });
    if (c.mostrarUbicacion && c.direccion) items.push({ texto: 'Ubicación', ruta: '/', seccion: 'ubicacion' });
    if (c.mostrarClub) items.push({ texto: nombreClub(c.clubNombre), ruta: '/club' });
    return items;
  });

  constructor() {
    this.sitio.cargar();
  }
}
