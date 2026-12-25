import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

export type PanelTheme = 'barber' | 'barber-noche';
export type WebTheme = 'urbano' | 'urbano-dia';
export type ThemeName = PanelTheme | WebTheme;

const CLAVE_PANEL = 'peluqueria-theme';
const CLAVE_WEB = 'peluqueria-theme-web';

/**
 * El panel y la web pública tienen cada uno su tema y su elección claro/oscuro.
 * La web (rutas con `data: { web: true }`) arranca en oscuro; el panel, en claro.
 */
@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly router = inject(Router);

  private readonly panel = signal<PanelTheme>(leer(CLAVE_PANEL) === 'barber-noche' ? 'barber-noche' : 'barber');
  private readonly web = signal<WebTheme>(leer(CLAVE_WEB) === 'urbano-dia' ? 'urbano-dia' : 'urbano');
  /** Si la página actual es de la web pública. */
  readonly enWeb = signal(false);

  readonly theme = computed<ThemeName>(() => (this.enWeb() ? this.web() : this.panel()));
  /** Oscuro en la zona actual (sirve para el ícono sol/luna). */
  readonly oscuro = computed(() => this.theme() === 'barber-noche' || this.theme() === 'urbano');

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      this.enWeb.set(esRutaWeb(this.router.routerState.snapshot.root));
    });

    effect(() => aplicar(this.theme()));
    effect(() => guardar(CLAVE_PANEL, this.panel()));
    effect(() => guardar(CLAVE_WEB, this.web()));
  }

  toggle(): void {
    if (this.enWeb()) {
      this.web.update((t) => (t === 'urbano' ? 'urbano-dia' : 'urbano'));
    } else {
      this.panel.update((t) => (t === 'barber' ? 'barber-noche' : 'barber'));
    }
  }
}

function esRutaWeb(ruta: ActivatedRouteSnapshot): boolean {
  let actual: ActivatedRouteSnapshot | null = ruta;
  while (actual) {
    if (actual.data['web']) return true;
    actual = actual.firstChild;
  }
  return false;
}

function leer(clave: string): string | null {
  return typeof window === 'undefined' ? null : localStorage.getItem(clave);
}

function guardar(clave: string, valor: string): void {
  if (typeof window !== 'undefined') localStorage.setItem(clave, valor);
}

function aplicar(theme: ThemeName): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme);
  document.body.setAttribute('data-theme', theme);
}
