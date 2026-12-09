import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Auth } from '../core/auth.service';

@Component({
  selector: 'app-shell', standalone: true, imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
  <div class="shell">

    <!-- Sidebar -->
    <aside class="sidebar" [class.open]="menuOpen()">
      <div class="brand">
        <span class="brand-logo">S</span>
        <span class="brand-name">SHAYDRE CRM</span>
      </div>

      <nav class="menu">
        <div class="menu-title">Menu</div>
        @for (l of visibleLinks(); track l.to) {
          <a class="menu-item" [routerLink]="l.to" routerLinkActive="on" (click)="menuOpen.set(false)">
            <i class="bi" [class]="'bi-' + l.icon"></i>
            <span>{{ l.text }}</span>
          </a>
        }
      </nav>

      <div class="sidebar-foot">v1.0 · {{ roleLabel() }}</div>
    </aside>

    <div class="backdrop" [class.show]="menuOpen()" (click)="menuOpen.set(false)"></div>

    <!-- Main -->
    <div class="main">
      <header class="topbar">
        <button class="btn btn-outline-secondary btn-sm d-lg-none" type="button"
                (click)="menuOpen.set(!menuOpen())" aria-label="Toggle menu">
          <i class="bi bi-list fs-5"></i>
        </button>

        <div class="topbar-title d-none d-md-block">Sahyadri Industrial Consultancy</div>

        <div class="ms-auto d-flex align-items-center gap-3">
          <div class="d-flex align-items-center gap-2">
            <div class="avatar">{{ initial() }}</div>
            <div class="lh-sm d-none d-sm-block">
              <div class="fw-semibold small">{{ auth.name() }}</div>
              @if (auth.name() !== roleLabel()) {
                <div class="text-muted role">{{ roleLabel() }}</div>
              }
            </div>
          </div>
          <button class="btn btn-outline-danger btn-sm d-flex align-items-center gap-1"
                  type="button" (click)="auth.logout()">
            <i class="bi bi-box-arrow-right"></i><span class="d-none d-sm-inline">Sign out</span>
          </button>
        </div>
      </header>

      <main class="content">
        <router-outlet />
      </main>
    </div>
  </div>`,
  styles: [`
    :host { display: block; }
    .shell { min-height: 100vh; }

    /* Sidebar (yellow) */
    .sidebar { position: fixed; inset: 0 auto 0 0; width: 240px;
               background: linear-gradient(180deg, #f7c443, #f2b01e); color: #3d3110;
               display: flex; flex-direction: column; z-index: 1040; transition: transform .2s;
               box-shadow: 2px 0 12px rgba(138, 90, 0, .15); }
    .brand { height: 64px; display: flex; align-items: center; gap: 10px; padding: 0 20px;
             border-bottom: 1px solid rgba(61, 49, 16, .15); }
    .brand-logo { width: 34px; height: 34px; border-radius: 9px; background: #2b2412; color: #f7c443;
                  display: grid; place-items: center; font-weight: 700; }
    .brand-name { color: #2b2412; font-weight: 700; letter-spacing: .5px; font-size: 16px; white-space: nowrap; }

    .menu { padding: 16px 12px; flex: 1; overflow-y: auto; }
    .menu-title { font-size: 11px; text-transform: uppercase; letter-spacing: .08em;
                  color: #7a5a10; padding: 0 12px 8px; }
    .menu-item { display: flex; align-items: center; gap: 12px; padding: 10px 12px; margin-bottom: 4px;
                 border-radius: 8px; color: #3d3110; text-decoration: none; font-size: 14px; font-weight: 500;
                 transition: background .15s, color .15s; }
    .menu-item i { font-size: 17px; width: 20px; text-align: center; }
    .menu-item:hover { background: rgba(255, 255, 255, .35); color: #2b2412; }
    .menu-item.on { background: #2b2412; color: #f7c443; box-shadow: 0 4px 12px rgba(43, 36, 18, .3); }
    .sidebar-foot { padding: 14px 20px; font-size: 12px; color: #7a5a10;
                    border-top: 1px solid rgba(61, 49, 16, .15); }

    /* Main */
    .main { margin-left: 240px; min-height: 100vh; display: flex; flex-direction: column; min-width: 0; }
    .topbar { position: sticky; top: 0; z-index: 1030; height: 64px; background: #fff;
              border-bottom: 1px solid #eadfc2; display: flex; align-items: center; gap: 12px; padding: 0 24px; }
    .topbar-title { font-weight: 600; color: #2a2415; }
    .avatar { width: 36px; height: 36px; border-radius: 50%; background: #fdf3d6; color: #8a5a00;
              display: grid; place-items: center; font-weight: 700; }
    .role { font-size: 11px; }
    .content { padding: 20px 24px; flex: 1; min-width: 0; }

    .backdrop { display: none; }

    /* Mobile / tablet */
    @media (max-width: 991.98px) {
      .sidebar { transform: translateX(-100%); }
      .sidebar.open { transform: none; }
      .main { margin-left: 0; }
      .topbar { padding: 0 14px; }
      .content { padding: 14px; }
      .backdrop.show { display: block; position: fixed; inset: 0; background: rgba(0,0,0,.45); z-index: 1035; }
    }
  `]
})
export class ShellComponent {
  auth = inject(Auth);
  menuOpen = signal(false);

  // adminOnly links are hidden from agents (the routes are also protected by adminOnlyGuard)
  private links = [
    { to: '/dashboard',  text: 'Dashboard',    icon: 'speedometer2',       adminOnly: true  },
    { to: '/customers',  text: 'Customers',    icon: 'people',             adminOnly: false },
    { to: '/followups',  text: 'Follow-ups',   icon: 'telephone-outbound', adminOnly: true  },
    { to: '/agents',     text: 'Regional Officer',       icon: 'person-badge',       adminOnly: true  },
    { to: '/plots',      text: 'MIDC & Plots', icon: 'geo-alt',            adminOnly: true  },
    { to: '/midc-sync',      text: 'Sync MIDC', icon: 'geo-alt',            adminOnly: true  },
    { to: '/quotations', text: 'Quotations',   icon: 'file-earmark-text',  adminOnly: false }];

  visibleLinks = computed(() => this.links.filter(l => !l.adminOnly || this.auth.isAdmin()));
  roleLabel = computed(() => this.auth.isAgent() ? 'Agent' : 'Company Admin');
  initial = computed(() => (this.auth.name() || 'A').toString().charAt(0).toUpperCase());
}