import { Routes } from '@angular/router';
import { authGuard, publicGuard } from './core/guards/auth.guard';
import { LayoutComponent } from './core/layout.component';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    data: { web: true },
    loadComponent: () => import('./features/landing/landing.component').then((m) => m.LandingComponent),
  },
  {
    path: 'login',
    canActivate: [publicGuard],
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'forgot-password',
    canActivate: [publicGuard],
    loadComponent: () => import('./features/auth/forgot-password.component').then((m) => m.ForgotPasswordComponent),
  },
  {
    path: 'reset-password',
    canActivate: [publicGuard],
    loadComponent: () => import('./features/auth/reset-password.component').then((m) => m.ResetPasswordComponent),
  },
  {
    path: 'reservar',
    data: { web: true },
    loadComponent: () => import('./features/reservas/reservar.component').then((m) => m.ReservarComponent),
  },
  {
    path: 'cancelar-turno',
    data: { web: true },
    loadComponent: () => import('./features/reservas/cancelar-turno.component').then((m) => m.CancelarTurnoComponent),
  },
  {
    path: 'promociones',
    data: { web: true },
    loadComponent: () =>
      import('./features/promociones/preferencia-promociones.component').then((m) => m.PreferenciaPromocionesComponent),
  },
  {
    path: 'tienda',
    data: { web: true },
    loadComponent: () => import('./features/landing/tienda.component').then((m) => m.TiendaComponent),
  },
  {
    path: 'tienda/:id',
    data: { web: true },
    loadComponent: () => import('./features/landing/producto-detalle.component').then((m) => m.ProductoDetalleComponent),
  },
  {
    path: 'cursos-info',
    data: { web: true },
    loadComponent: () => import('./features/landing/cursos-info.component').then((m) => m.CursosInfoComponent),
  },
  {
    path: 'cursos-info/:id',
    data: { web: true },
    loadComponent: () => import('./features/landing/curso-detalle.component').then((m) => m.CursoDetalleComponent),
  },
  {
    path: 'nosotros',
    data: { web: true },
    loadComponent: () => import('./features/landing/nosotros.component').then((m) => m.NosotrosComponent),
  },
  {
    path: 'club',
    data: { web: true },
    loadComponent: () => import('./features/landing/club.component').then((m) => m.ClubComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    component: LayoutComponent,
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'turnos',
        loadComponent: () => import('./features/turnos/turnos.component').then((m) => m.TurnosComponent),
      },
      {
        path: 'turnos/nuevo',
        loadComponent: () => import('./features/turnos/turno-form.component').then((m) => m.TurnoFormComponent),
      },
      {
        path: 'servicios',
        loadComponent: () => import('./features/servicios/servicios.component').then((m) => m.ServiciosComponent),
      },
      {
        path: 'personas',
        loadComponent: () => import('./features/personas/personas.component').then((m) => m.PersonasComponent),
      },
      {
        path: 'caja',
        loadComponent: () => import('./features/caja/caja.component').then((m) => m.CajaComponent),
      },
      {
        path: 'cupones',
        loadComponent: () => import('./features/cupones/cupones.component').then((m) => m.CuponesComponent),
      },
      {
        path: 'fidelizacion',
        loadComponent: () => import('./features/fidelizacion/fidelizacion.component').then((m) => m.FidelizacionComponent),
      },
      {
        path: 'reportes',
        loadComponent: () => import('./features/reportes/reportes.component').then((m) => m.ReportesComponent),
      },
      {
        path: 'productos',
        loadComponent: () => import('./features/productos/productos.component').then((m) => m.ProductosComponent),
      },
      {
        path: 'cursos',
        loadComponent: () => import('./features/cursos/cursos.component').then((m) => m.CursosComponent),
      },
      {
        path: 'configuracion/google-calendar',
        loadComponent: () => import('./features/config/google-calendar-config.component').then((m) => m.GoogleCalendarConfigComponent),
      },
      {
        path: 'configuracion/marca',
        loadComponent: () => import('./features/config/branding-config.component').then((m) => m.BrandingConfigComponent),
      },
    ],
  },
];
