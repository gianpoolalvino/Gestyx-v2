import { Route } from '@angular/router';
import { Home } from './home';

export const appRoutes: Route[] = [
  { path: '', pathMatch: 'full', component: Home },
  {
    path: 'inventario/bodegas',
    loadComponent: () => import('@gestyx/web-inventory').then((m) => m.WarehousesPage),
  },
  {
    path: 'empleados',
    loadComponent: () => import('@gestyx/web-employees').then((m) => m.WebEmployees),
  },
];
