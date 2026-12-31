import { NavGroup } from '@gestyx/shared-ui';

export const APP_MENU: NavGroup[] = [
    {
      label: 'Navegación',
      items: [
        { label: 'Inicio', icon: 'pi pi-home', route: '/' },
        { label: 'Notificaciones', icon: 'pi pi-bell', badge: '3' },
      ],
    },
    {
      label: 'Gestión',
      items: [
        {
          label: 'Empleados',
          icon: 'pi pi-users',
          open: true,
          children: [
            { label: 'Lista', route: '/empleados' },
            { label: 'Nuevo', route: '/empleados/nuevo' },
          ],
        },
        {
          label: 'Inventario',
          icon: 'pi pi-warehouse',
          open: true,
          children: [
            { label: 'Ingreso de vehículos', route: '/inventario/ingreso' },
            { label: 'Vehículos', route: '/inventario/vehiculos' },
            { label: 'Bodegas y ubicaciones', route: '/inventario/bodegas' },
          ],
        },
        {
          label: 'Solicitudes',
          icon: 'pi pi-send',
          open: true,
          children: [
            { label: 'Nueva', route: '/solicitudes/nueva' },
            { label: 'Lista', route: '/solicitudes' },
          ],
        },
        {
          label: 'Traslados',
          icon: 'pi pi-arrow-right-arrow-left',
          open: true,
          children: [
            { label: 'Box', route: '/traslados/box' },
            { label: 'Ubicación', route: '/traslados/ubicacion' },
            { label: 'Bodega' },
          ],
        },
        {
          label: 'Reportes',
          icon: 'pi pi-chart-bar',
          children: [
            { label: 'Resumen', route: '/reportes' },
            { label: 'Mensual', route: '/reportes/mensual' },
          ],
        },
        { label: 'Calendario', icon: 'pi pi-calendar' },
      ],
    },
];