import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../shared/services/auth.service';
import { ThemeService } from './services/theme.service';
import { IconComponent } from '../shared/ui/icon.component';
import { BrandMarkComponent } from '../shared/ui/brand-mark.component';
import { POWERED_BY_NAME } from '../shared/constants/branding.constant';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  exact?: boolean;
}

interface NavGroup {
  label: string | null;
  items: NavItem[];
}

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, BrandMarkComponent],
  template: `
    <div class="min-h-screen bg-base-200">
      <!-- Mobile top bar -->
      <nav class="navbar sticky top-0 z-50 bg-neutral px-4 text-neutral-content shadow-sm md:hidden">
        <div class="navbar-start min-w-0 gap-2">
          <button
            #hamburgerBtn
            class="btn btn-ghost btn-square text-neutral-content"
            (click)="toggleMenu()"
            aria-label="Menu"
            aria-controls="mobile-menu-drawer"
            [attr.aria-expanded]="menuOpen()"
          >
            <app-icon name="menu" [size]="20" />
          </button>
          <a routerLink="/dashboard" class="flex min-w-0 items-center gap-2 px-1">
            <app-brand-mark barHeight="h-6" />
          </a>
        </div>
        <div class="navbar-end shrink-0 gap-1">
          <button class="btn btn-ghost btn-square text-neutral-content" (click)="toggleTheme()" [attr.aria-label]="themeService.theme() === 'barber-noche' ? 'Modo claro' : 'Modo oscuro'">
            @if (themeService.theme() === 'barber-noche') {
              <app-icon name="sun" [size]="18" />
            } @else {
              <app-icon name="moon" [size]="18" />
            }
          </button>
          <button class="btn btn-ghost gap-2 text-neutral-content" (click)="logout()" aria-label="Salir">
            <app-icon name="log-out" [size]="18" />
            <span class="hidden sm:inline">Salir</span>
          </button>
        </div>
      </nav>

      <!-- Mobile menu overlay -->
      @if (menuOpen()) {
        <div class="fixed inset-0 z-40 md:hidden" (click)="cerrarMenu()" (keydown.escape)="cerrarMenu()">
          <div class="absolute inset-0 bg-black/50"></div>
          <aside
            #drawerNav
            id="mobile-menu-drawer"
            class="absolute left-0 top-0 h-full w-64 bg-neutral text-neutral-content shadow-xl focus:outline-none"
            role="dialog"
            aria-modal="true"
            aria-label="Menú de navegación"
            tabindex="-1"
            (click)="$event.stopPropagation()"
          >
            <div class="flex h-16 items-center gap-2 border-b border-white/10 px-5">
              <app-brand-mark barHeight="h-6" />
            </div>
            <ul class="flex flex-col gap-1 p-3">
              @for (group of navGroups; track $index) {
                @if (group.label) {
                  <li class="mb-1 mt-4 px-3 text-xs font-semibold uppercase tracking-wider text-neutral-content/60 first:mt-0">
                    {{ group.label }}
                  </li>
                }
                @for (item of group.items; track item.route) {
                  <li>
                    <a
                      [routerLink]="item.route"
                      class="flex min-w-0 items-center gap-3 rounded-md border-l-2 border-transparent px-3 py-3.5 text-sm font-medium text-neutral-content/70 transition-colors duration-200 hover:border-l-primary hover:bg-white/5 hover:text-neutral-content"
                      routerLinkActive="!border-l-primary bg-white/[0.07] !text-neutral-content"
                      [routerLinkActiveOptions]="{ exact: item.exact ?? false }"
                      ariaCurrentWhenActive="page"
                      (click)="menuOpen.set(false)"
                    >
                      <app-icon [name]="item.icon" [size]="18" className="shrink-0" />
                      <span class="truncate">{{ item.label }}</span>
                    </a>
                  </li>
                }
              }
              <li class="mt-3 border-t border-white/10 pt-3">
                <a class="flex items-center gap-3 rounded-md px-3 py-3.5 text-sm font-medium text-neutral-content/70 transition-colors duration-200 hover:bg-white/5 hover:text-neutral-content" (click)="logout()">
                  <app-icon name="log-out" [size]="18" />
                  Salir
                </a>
              </li>
            </ul>
            <p class="px-6 pb-4 text-xs text-neutral-content/30">Powered by {{ poweredBy }}</p>
          </aside>
        </div>
      }

      <!-- Desktop sidebar -->
      <aside class="fixed left-0 top-0 z-50 hidden h-screen w-64 flex-col bg-neutral text-neutral-content md:flex">
        <div class="flex h-16 items-center gap-3 border-b border-white/10 px-6">
          <app-brand-mark textSize="text-lg tracking-tight" />
        </div>

        <nav class="flex-1 overflow-y-auto p-3">
          <ul class="flex flex-col gap-1">
            @for (group of navGroups; track $index) {
              @if (group.label) {
                <li class="mb-1 mt-4 px-3 text-xs font-semibold uppercase tracking-wider text-neutral-content/60 first:mt-0">
                  {{ group.label }}
                </li>
              }
              @for (item of group.items; track item.route) {
                <li>
                  <a
                    [routerLink]="item.route"
                    class="flex min-w-0 items-center gap-3 rounded-md border-l-2 border-transparent px-3 py-3.5 text-sm font-medium text-neutral-content/70 transition-colors duration-200 hover:border-l-primary hover:bg-white/5 hover:text-neutral-content"
                    routerLinkActive="!border-l-primary bg-white/[0.07] !text-neutral-content"
                    [routerLinkActiveOptions]="{ exact: item.exact ?? false }"
                    ariaCurrentWhenActive="page"
                  >
                    <app-icon [name]="item.icon" [size]="18" className="shrink-0" />
                    <span class="truncate">{{ item.label }}</span>
                  </a>
                </li>
              }
            }
          </ul>
        </nav>

        <div class="space-y-3 border-t border-white/10 p-4">
          <button class="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-neutral-content/70 transition-colors duration-200 hover:bg-white/5 hover:text-neutral-content" (click)="toggleTheme()">
            @if (themeService.theme() === 'barber-noche') {
              <app-icon name="sun" [size]="16" />
              <span>Modo claro</span>
            } @else {
              <app-icon name="moon" [size]="16" />
              <span>Modo oscuro</span>
            }
          </button>

          @if (authService.currentUser(); as user) {
            <div class="flex items-center gap-3 rounded-md bg-white/5 p-2.5">
              <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-content">
                {{ user.usuario.charAt(0).toUpperCase() }}
              </div>
              <div class="flex-1 overflow-hidden">
                <p class="truncate text-sm font-medium">{{ user.usuario }}</p>
                <p class="truncate text-xs text-neutral-content/50">{{ user.email }}</p>
              </div>
              <button class="btn btn-ghost btn-square btn-sm text-neutral-content/70 hover:text-neutral-content" (click)="logout()" aria-label="Salir">
                <app-icon name="log-out" [size]="16" />
              </button>
            </div>
          }

          <p class="px-1 text-center text-xs text-neutral-content/30">Powered by {{ poweredBy }}</p>
        </div>
      </aside>

      <main class="min-h-screen bg-base-200 md:ml-64">
        <div class="container mx-auto px-4 py-6 lg:px-8 lg:py-8">
          <router-outlet />
        </div>
      </main>
    </div>
  `,
})
export class LayoutComponent {
  authService = inject(AuthService);
  themeService = inject(ThemeService);
  router = inject(Router);
  menuOpen = signal(false);
  protected readonly poweredBy = POWERED_BY_NAME;
  private hamburgerBtn = viewChild<ElementRef<HTMLButtonElement>>('hamburgerBtn');
  private drawerNav = viewChild<ElementRef<HTMLElement>>('drawerNav');

  navGroups: NavGroup[] = [
    {
      label: null,
      items: [{ label: 'Dashboard', route: '/dashboard', icon: 'layout-grid', exact: true }],
    },
    {
      label: 'Operación',
      items: [
        { label: 'Turnos', route: '/turnos', icon: 'calendar' },
        { label: 'Clientes', route: '/personas', icon: 'users' },
        { label: 'Caja', route: '/caja', icon: 'wallet' },
        { label: 'Cupones', route: '/cupones', icon: 'tag' },
        { label: 'Fidelización', route: '/fidelizacion', icon: 'star' },
      ],
    },
    {
      label: 'Catálogo',
      items: [
        { label: 'Servicios', route: '/servicios', icon: 'scissors' },
        { label: 'Productos', route: '/productos', icon: 'shopping-bag' },
        { label: 'Cursos', route: '/cursos', icon: 'book-open' },
      ],
    },
    {
      label: 'Análisis',
      items: [{ label: 'Reportes', route: '/reportes', icon: 'bar-chart' }],
    },
    {
      label: 'Configuración',
      items: [
        { label: 'Marca', route: '/configuracion/marca', icon: 'image' },
        { label: 'Google Calendar', route: '/configuracion/google-calendar', icon: 'settings' },
      ],
    },
  ];

  logout(): void {
    this.authService.logout();
  }

  toggleMenu(): void {
    if (this.menuOpen()) {
      this.cerrarMenu();
    } else {
      this.menuOpen.set(true);
      setTimeout(() => this.drawerNav()?.nativeElement.focus());
    }
  }

  cerrarMenu(): void {
    this.menuOpen.set(false);
    setTimeout(() => this.hamburgerBtn()?.nativeElement.focus());
  }

  toggleTheme(): void {
    this.themeService.toggle();
  }
}
