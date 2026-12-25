import { Component, Input, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrandingService } from '../../../core/services/branding.service';
import { SitioService } from '../../../core/services/sitio.service';
import { POWERED_BY_NAME } from '../../constants/branding.constant';
import { filasHorario } from '../../utils/horarios.util';
import { nombreClub } from '../../utils/fidelizacion.util';
import { IconComponent } from '../icon.component';
import { BrandMarkComponent } from '../brand-mark.component';

/**
 * Pie de la web pública: marca, secciones, horarios y contacto. En el celular
 * suma una barra fija con "Reservar" (salvo que la página diga que no).
 */
@Component({
  selector: 'app-web-footer',
  standalone: true,
  imports: [RouterLink, IconComponent, BrandMarkComponent],
  template: `
    <footer class="border-t border-base-content/10 bg-neutral text-neutral-content" [class]="barraReservar ? 'pb-20 lg:pb-0' : ''">
      <div class="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:gap-8">
        <div class="space-y-5">
          <a routerLink="/" class="flex items-center gap-3">
            <app-brand-mark [hero]="true" barHeight="h-10" textSize="text-3xl" nameClass="truncate tracking-wide" />
          </a>
          @if (redes()) {
            <div class="flex gap-2">
              @if (c().instagramUrl; as url) {
                <a [href]="url" target="_blank" rel="noopener" class="btn btn-square btn-sm btn-outline border-neutral-content/20 text-neutral-content hover:border-primary hover:bg-primary hover:text-primary-content" aria-label="Instagram">
                  <app-icon name="instagram" [size]="16" />
                </a>
              }
              @if (c().facebookUrl; as url) {
                <a [href]="url" target="_blank" rel="noopener" class="btn btn-square btn-sm btn-outline border-neutral-content/20 text-neutral-content hover:border-primary hover:bg-primary hover:text-primary-content" aria-label="Facebook">
                  <app-icon name="facebook" [size]="16" />
                </a>
              }
              @if (c().whatsappUrl; as url) {
                <a [href]="url" target="_blank" rel="noopener" class="btn btn-square btn-sm btn-outline border-neutral-content/20 text-neutral-content hover:border-primary hover:bg-primary hover:text-primary-content" aria-label="WhatsApp">
                  <app-icon name="whatsapp" [size]="16" />
                </a>
              }
            </div>
          }
        </div>

        <div>
          <p class="mb-4 text-xs font-semibold uppercase tracking-[0.3em] text-primary">Secciones</p>
          <ul class="space-y-2 text-sm text-neutral-content/70">
            <li><a routerLink="/reservar" class="hover:text-neutral-content">Reservar turno</a></li>
            @if (c().mostrarServicios) {
              <li><a routerLink="/" fragment="servicios" class="hover:text-neutral-content">Servicios</a></li>
            }
            @if (c().mostrarNosotros) {
              <li><a routerLink="/nosotros" class="hover:text-neutral-content">Nosotros</a></li>
            }
            @if (c().mostrarTienda && sitio.hayProductos()) {
              <li><a routerLink="/tienda" class="hover:text-neutral-content">Productos</a></li>
            }
            @if (c().mostrarCursos && sitio.hayCursos()) {
              <li><a routerLink="/cursos-info" class="hover:text-neutral-content">Cursos</a></li>
            }
            @if (c().mostrarGaleria && c().galeriaUrls?.length) {
              <li><a routerLink="/" fragment="galeria" class="hover:text-neutral-content">Galería</a></li>
            }
            @if (c().mostrarUbicacion && c().direccion) {
              <li><a routerLink="/" fragment="ubicacion" class="hover:text-neutral-content">Ubicación</a></li>
            }
            @if (c().mostrarClub) {
              <li><a routerLink="/club" class="hover:text-neutral-content">{{ club() }}</a></li>
            }
          </ul>
        </div>

        @if (c().horarios?.length) {
          <div>
            <p class="mb-4 text-xs font-semibold uppercase tracking-[0.3em] text-primary">Horarios</p>
            <ul class="space-y-1.5 text-sm">
              @for (fila of semana(); track fila.dia) {
                <li class="flex justify-between gap-4" [class.font-semibold]="fila.esHoy" [class.opacity-60]="!fila.esHoy">
                  <span>{{ fila.nombre }}</span>
                  <span class="tabular-nums" [class.opacity-60]="fila.cerrado">{{ fila.cerrado ? 'Cerrado' : fila.horarioTexto }}</span>
                </li>
              }
            </ul>
          </div>
        }

        <div>
          <p class="mb-4 text-xs font-semibold uppercase tracking-[0.3em] text-primary">Contacto</p>
          <ul class="space-y-3 text-sm text-neutral-content/70">
            @if (c().direccion; as direccion) {
              <li class="flex gap-2"><app-icon name="map-pin" [size]="16" className="mt-0.5 shrink-0" />{{ direccion }}</li>
            }
            @if (c().telefono; as telefono) {
              <li class="flex gap-2"><app-icon name="phone" [size]="16" className="mt-0.5 shrink-0" />{{ telefono }}</li>
            }
            @if (c().email; as email) {
              <li class="flex gap-2">
                <app-icon name="mail" [size]="16" className="mt-0.5 shrink-0" />
                <a [href]="'mailto:' + email" class="break-all hover:text-neutral-content">{{ email }}</a>
              </li>
            }
            @if (c().googleReviewsUrl; as url) {
              <li class="flex gap-2">
                <app-icon name="star" [size]="16" className="mt-0.5 shrink-0" />
                <a [href]="url" target="_blank" rel="noopener" class="hover:text-neutral-content">Dejanos tu reseña en Google</a>
              </li>
            }
          </ul>
        </div>
      </div>

      <div class="border-t border-neutral-content/10">
        <div class="mx-auto flex max-w-7xl flex-col items-center justify-between gap-1 px-4 py-5 text-xs text-neutral-content/50 sm:flex-row sm:px-6">
          <p>© {{ anio }} {{ c().nombre }}</p>
          <p>Powered by {{ poweredBy }}</p>
        </div>
      </div>
    </footer>

    @if (barraReservar) {
      <div class="fixed inset-x-0 bottom-0 z-30 border-t border-base-content/10 bg-base-100/90 p-3 backdrop-blur-md lg:hidden">
        <a routerLink="/reservar" class="btn btn-primary w-full">
          <app-icon name="calendar" [size]="16" />
          Reservar turno
        </a>
      </div>
    }
  `,
})
export class WebFooterComponent {
  protected readonly sitio = inject(SitioService);
  protected readonly c = inject(BrandingService).branding;
  protected readonly anio = new Date().getFullYear();
  protected readonly poweredBy = POWERED_BY_NAME;

  /** Barra fija de "Reservar" en el celular. */
  @Input() barraReservar = true;

  club = computed(() => nombreClub(this.c().clubNombre));
  semana = computed(() => filasHorario(this.c().horarios));
  redes = computed(() => !!(this.c().instagramUrl || this.c().facebookUrl || this.c().whatsappUrl));
}
