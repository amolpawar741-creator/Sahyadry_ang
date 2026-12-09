import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { adminOnlyGuard } from './core/role.guard';

// Agents can open: customers (list / new / edit / detail) and quotations.
// Everything marked adminOnlyGuard redirects agents to /customers.
export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./pages/login.component').then(m => m.LoginComponent) },
  {
    path: '', canActivate: [authGuard], loadComponent: () => import('./layout/shell.component').then(m => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },

      // ---- admin only ----
      { path: 'dashboard', canActivate: [adminOnlyGuard], loadComponent: () => import('./pages/dashboard.component').then(m => m.DashboardComponent) },
      { path: 'agents',    canActivate: [adminOnlyGuard], loadComponent: () => import('./pages/agents.component').then(m => m.AgentsComponent) },
      { path: 'followups', canActivate: [adminOnlyGuard], loadComponent: () => import('./pages/followups.component').then(m => m.FollowUpsComponent) },
      { path: 'plots',     canActivate: [adminOnlyGuard], loadComponent: () => import('./pages/plots.component').then(m => m.PlotsComponent) },
      { path: 'midc-sync', canActivate: [adminOnlyGuard], loadComponent: () => import('./pages/midc-sync.component').then(m => m.MidcSync) },

      // ---- admin + agent ----
      { path: 'customers', loadComponent: () => import('./pages/customers.component').then(m => m.CustomersComponent) },
      { path: 'customers/new', loadComponent: () => import('./pages/customer-form.component').then(m => m.CustomerFormComponent) },
      { path: 'customers/:id/edit', loadComponent: () => import('./pages/customer-form.component').then(m => m.CustomerFormComponent) },
      { path: 'customers/:id', loadComponent: () => import('./pages/customer-detail.component').then(m => m.CustomerDetailComponent) },
      { path: 'quotations', loadComponent: () => import('./pages/quotations.component').then(m => m.QuotationsComponent) },
    ]
  },
  { path: '**', redirectTo: '' }
];