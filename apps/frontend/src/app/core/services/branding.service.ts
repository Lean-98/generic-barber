import { Injectable, effect, inject, signal } from '@angular/core';
import { ConfiguracionService } from '../../shared/services/configuracion.service';
import { ConfiguracionNegocio } from '../../shared/models/configuracion.model';
import { hexToOklchTriplet, contentOklchTriplet, isHexColor } from '../../shared/utils/color';

const DEFAULT_BRANDING: ConfiguracionNegocio = {
  nombre: 'Peluquería',
  logoUrl: null,
  iconoUrl: null,
  colorPrimario: null,
  colorSecundario: null,
  heroImageUrl: null,
  descripcion: null,
  telefono: null,
  email: null,
  direccion: null,
  instagramUrl: null,
  facebookUrl: null,
  googleReviewsUrl: null,
  whatsappUrl: null,
  politicaReservas: null,
  horarios: null,
  galeriaUrls: null,
  productosTitulo: null,
  productosDescripcion: null,
  cursosTitulo: null,
  cursosDescripcion: null,
  sobreNosotros: null,
  sobreNosotrosBajada: null,
  clubNombre: null,
  clubBajada: null,
  clubImagenUrl: null,
  clubBeneficios: null,
    clubNota: null,
    mostrarNosotros: true,
    mostrarClub: true,
    mostrarTienda: true,
    mostrarCursos: true,
    mostrarServicios: true,
    mostrarGaleria: true,
    mostrarUbicacion: true,
    fidelizacionActiva: false,
    fidelizacionVisitasRequeridas: null,
    fidelizacionDescuentoPorcentaje: null,
    fidelizacionFechaInicio: null,
    descuentoEmpleadoActivo: false,
    descuentoEmpleadoPorcentaje: null,
    recordatorioActivo: true,
    recordatorioHorasAntes: 24,
    reservaAnticipacionMinutos: 15,
    cumpleActivo: false,
    cumpleDescuentoPorcentaje: 20,
    cumpleDiasAnticipacion: 3,
    cumpleDiasValidez: 7,
    cumpleDiasRecordatorio: 2,
};

@Injectable({
  providedIn: 'root',
})
export class BrandingService {
  private readonly configuracionService = inject(ConfiguracionService);

  branding = signal<ConfiguracionNegocio>(DEFAULT_BRANDING);
  /** true cuando ya llegó la respuesta (o falló): evita mostrar "no hay contenido" antes de tiempo. */
  cargado = signal(false);

  constructor() {
    this.refresh();
    effect(() => this.aplicarColores(this.branding()));
    effect(() => this.aplicarFavicon(this.branding().iconoUrl));
  }

  refresh(): void {
    this.configuracionService.getBranding().subscribe({
      next: (data) => {
        this.branding.set(data);
        this.cargado.set(true);
      },
      error: () => {
        this.branding.set(DEFAULT_BRANDING);
        this.cargado.set(true);
      },
    });
  }

  private aplicarColores(branding: ConfiguracionNegocio): void {
    if (typeof document === 'undefined') return;
    // ThemeService pone `data-theme` tanto en <html> como en <body>, así que daisyUI
    // define --p/--s directamente sobre ambos elementos. Si solo pisáramos <html>,
    // la declaración propia de <body> (más cercana en la cascada) ganaría por herencia.
    for (const el of [document.documentElement, document.body]) {
      this.aplicarVariable(el.style, '--p', '--pc', branding.colorPrimario);
      this.aplicarVariable(el.style, '--s', '--sc', branding.colorSecundario);
    }
  }

  private aplicarVariable(root: CSSStyleDeclaration, varColor: string, varContenido: string, hex: string | null): void {
    if (isHexColor(hex)) {
      root.setProperty(varColor, hexToOklchTriplet(hex));
      root.setProperty(varContenido, contentOklchTriplet(hex));
    } else {
      root.removeProperty(varColor);
      root.removeProperty(varContenido);
    }
  }

  private aplicarFavicon(iconoUrl: string | null): void {
    if (typeof document === 'undefined') return;
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) return;
    if (iconoUrl) {
      // Sacamos el `type` fijo del index.html (image/x-icon): el ícono subido puede
      // ser PNG/JPG, y el navegador detecta el formato solo a partir del contenido.
      link.removeAttribute('type');
      link.href = iconoUrl;
    } else {
      link.setAttribute('type', 'image/x-icon');
      link.href = 'favicon.ico';
    }
  }
}
