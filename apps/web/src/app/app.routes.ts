import { Route } from '@angular/router';
import { Home } from './home';

export const appRoutes: Route[] = [
  { path: '', pathMatch: 'full', component: Home },
  {
    path: 'solicitudes/nueva',
    loadComponent: () => import('@gestyx/web-inventory').then((m) => m.NewRequestPage),
  },
  {
    path: 'traslados/ubicacion',
    loadComponent: () => import('@gestyx/web-inventory').then((m) => m.LocationTransferPage),
  },
  {
    path: 'traslados/box',
    loadComponent: () => import('@gestyx/web-inventory').then((m) => m.BoxMovePage),
  },
  {
    path: 'inventario/bodegas',
    loadComponent: () => import('@gestyx/web-inventory').then((m) => m.WarehousesPage),
  },
  {
    path: 'inventario/ingreso/nuevo',
    loadComponent: () => import('@gestyx/web-inventory').then((m) => m.NewEntryPage),
  },
  {
    path: 'inventario/ingreso/:id',
    loadComponent: () => import('@gestyx/web-inventory').then((m) => m.ReceptionDetailPage),
  },
  {
    path: 'inventario/ingreso',
    loadComponent: () => import('@gestyx/web-inventory').then((m) => m.ReceptionsList),
  },
  {
    path: 'empleados',
    loadComponent: () => import('@gestyx/web-employees').then((m) => m.WebEmployees),
  },
];
