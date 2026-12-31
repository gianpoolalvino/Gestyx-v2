import { Route } from '@angular/router';
import { Home } from './home';

export const appRoutes: Route[] = [
  { path: '', pathMatch: 'full', component: Home },
  {
    path: 'solicitudes/nueva',
    loadComponent: () => import('@gestyx/web-inventory').then((m) => m.NewRequestPage),
  },
  {
    path: 'solicitudes',
    loadComponent: () => import('@gestyx/web-inventory').then((m) => m.RequestsListPage),
  },
  {
    path: 'solicitudes/:id',
    loadComponent: () => import('@gestyx/web-inventory').then((m) => m.RequestDetailPage),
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
    path: 'inventario/vehiculos',
    loadComponent: () => import('@gestyx/web-inventory').then((m) => m.InventoryPage),
  },
  {
    path: 'inventario/vehiculos/:id',
    loadComponent: () => import('@gestyx/web-inventory').then((m) => m.VehicleDetailPage),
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
