import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api.service';

interface SyncStatus {
  running: boolean; failed: boolean; startedAt?: string | null; finishedAt?: string | null;
  inserted: number; updated: number; pagesRead: number; message: string;
}
interface AreaRow { regionalOffice: string; district: string; industrialArea: string; plots: number; withGis: number; }
interface Summary { total: number; withGis: number; lastSyncedAt?: string | null; areas: AreaRow[]; }

@Component({
  selector: 'app-midc-sync', standalone: true, imports: [DatePipe, DecimalPipe, FormsModule],
  template: `
  <div class="container-fluid py-3">
    <h1 class="h3 fw-bold mb-4">MIDC data sync</h1>

    <div class="card shadow-sm mb-4">
      <div class="card-body p-4">
        <div class="row g-3 align-items-center">
          <div class="col-12 col-lg-8">
            <div class="row g-3">
              <div class="col-6 col-md-3"><div class="stat"><div class="stat-label">Plots stored</div><div class="stat-value">{{ summary()?.total | number }}</div></div></div>
              <div class="col-6 col-md-3"><div class="stat"><div class="stat-label">Industrial areas</div><div class="stat-value">{{ summary()?.areas?.length | number }}</div></div></div>
              <div class="col-6 col-md-3"><div class="stat"><div class="stat-label">With GIS link</div><div class="stat-value">{{ summary()?.withGis | number }}</div></div></div>
              <div class="col-6 col-md-3"><div class="stat"><div class="stat-label">Last synced</div>
                <div class="stat-small">{{ summary()?.lastSyncedAt ? (utc(summary()!.lastSyncedAt!) | date:'dd MMM y, h:mm a') : 'Never' }}</div></div></div>
            </div>
          </div>
          <div class="col-12 col-lg-4 text-lg-end d-grid gap-2">
            <button class="btn btn-primary px-4" (click)="start('midc/sync')" [disabled]="status()?.running || starting()">
              @if (status()?.running || starting()) {
                <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Syncing…
              } @else { Sync from Land Bank }
            </button>
            <button class="btn btn-outline-primary px-4" (click)="start('midc/sync-gis')" [disabled]="status()?.running || starting()">
              Sync vacant plots from GIS
            </button>
          </div>
        </div>

        @if (status(); as s) {
          @if (s.running || s.startedAt) {
            <div class="alert mt-4 mb-0" role="status"
                 [class.alert-info]="s.running" [class.alert-success]="!s.running && !s.failed" [class.alert-danger]="s.failed">
              <div class="fw-semibold">{{ s.message }}</div>
              <div class="small">
                {{ s.inserted | number }} new · {{ s.updated | number }} updated · {{ s.pagesRead }} district(s) done
                @if (s.startedAt) { · started {{ utc(s.startedAt) | date:'h:mm:ss a' }} }
                @if (s.finishedAt) { · finished {{ utc(s.finishedAt) | date:'h:mm:ss a' }} }
              </div>
            </div>
          }
        }
        @if (error()) { <div class="alert alert-danger mt-3 mb-0" role="alert">{{ error() }}</div> }
        <p class="text-muted small mt-3 mb-0">A full sync can take a few minutes. You can leave this page; it keeps running on the server.</p>
      </div>
    </div>

    <div class="card shadow-sm">
      <div class="card-header py-3 d-flex flex-wrap gap-2 justify-content-between align-items-center">
        <span class="fw-semibold">Stored areas</span>
        <div class="d-flex gap-2">
          <input class="form-control form-control-sm search" placeholder="Search area, district or office"
                 [ngModel]="q()" (ngModelChange)="onSearch($event)" aria-label="Search areas">
          @if (q()) { <button class="btn btn-sm btn-outline-secondary" (click)="onSearch('')">Clear</button> }
        </div>
      </div>
      <div class="table-responsive">
        <table class="table table-hover table-bordered table-striped align-middle mb-0">
          <thead class="table-light"><tr><th class="num">#</th><th>Industrial area</th><th>District</th><th>Regional office</th><th class="text-end">Plots</th><th class="text-end">With GIS</th></tr></thead>
          <tbody>
            @for (a of paged(); track $index; let i = $index) {
              <tr>
                <td class="num text-muted">{{ from() + i }}</td>
                <td class="fw-medium">{{ a.industrialArea }}</td>
                <td>{{ a.district || '—' }}</td>
                <td>{{ a.regionalOffice || '—' }}</td>
                <td class="text-end">{{ a.plots | number }}</td>
                <td class="text-end">{{ a.withGis | number }}</td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="text-center text-muted py-4">{{ !summary() ? 'Loading…' : q() ? 'No areas match your search.' : 'No areas found. Run a sync.' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
      <div class="card-footer bg-white d-flex flex-wrap gap-3 justify-content-between align-items-center">
        <div class="d-flex align-items-center gap-2 small text-muted">
          <span>Rows per page</span>
          <select class="form-select form-select-sm w-auto" [ngModel]="pageSize()" (ngModelChange)="setPageSize($event)" aria-label="Rows per page">
            @for (n of sizes; track n) { <option [ngValue]="n">{{ n }}</option> }
          </select>
          <span>{{ filtered().length ? from() + '–' + to() + ' of ' + filtered().length : '0 results' }}</span>
        </div>
        <nav aria-label="Areas pages">
          <ul class="pagination pagination-sm mb-0">
            <li class="page-item" [class.disabled]="current() === 1"><button class="page-link" (click)="go(current() - 1)">Previous</button></li>
            @for (p of pageNumbers(); track $index) {
              <li class="page-item" [class.active]="p === current()" [class.disabled]="p === 0">
                <button class="page-link" (click)="go(p)">{{ p === 0 ? '…' : p }}</button>
              </li>
            }
            <li class="page-item" [class.disabled]="current() === totalPages()"><button class="page-link" (click)="go(current() + 1)">Next</button></li>
          </ul>
        </nav>
      </div>
    </div>
  </div>`,
  styles: [`
    .stat { background: #e8effc; border: 1px solid #d3e0f8; border-radius: 10px; padding: 12px 16px; height: 100%; }
    .stat-label { font-size: 12px; color: #667085; }
    .stat-value { font-size: 1.3rem; font-weight: 700; color: #0f2a5c; }
    .stat-small { font-size: .95rem; font-weight: 600; color: #0f2a5c; }
    th { white-space: nowrap; }
    .num { width: 52px; text-align: right; }
    .search { min-width: 260px; }
  `]
})
export class MidcSync implements OnInit, OnDestroy {
  private api = inject(Api);
  private timer: any = null;

  status = signal<SyncStatus | null>(null);
  summary = signal<Summary | null>(null);
  starting = signal(false);
  error = signal('');
  q = signal('');

  page = signal(1);
  pageSize = signal(10);
  readonly sizes = [10, 25, 50];

  filtered = computed(() => {
    const t = this.q().trim().toLowerCase();
    const list = this.summary()?.areas ?? [];
    return t ? list.filter(a => [a.industrialArea, a.district, a.regionalOffice].some(v => (v ?? '').toLowerCase().includes(t))) : list;
  });

  totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize())));
  current = computed(() => Math.min(this.page(), this.totalPages()));
  paged = computed(() => this.filtered().slice((this.current() - 1) * this.pageSize(), this.current() * this.pageSize()));
  from = computed(() => (this.current() - 1) * this.pageSize() + 1);
  to = computed(() => Math.min(this.current() * this.pageSize(), this.filtered().length));

  // page numbers with "…" (0) gaps, e.g. 1 … 4 5 6 … 36
  pageNumbers = computed(() => {
    const total = this.totalPages(), cur = this.current();
    const keep = [...new Set([1, total, cur - 1, cur, cur + 1])].filter(p => p >= 1 && p <= total).sort((a, b) => a - b);
    const out: number[] = [];
    keep.forEach((p, i) => { if (i && p - keep[i - 1] > 1) out.push(0); out.push(p); });
    return out;
  });

  onSearch(v: string) { this.q.set(v); this.page.set(1); }
  setPageSize(n: number) { this.pageSize.set(+n); this.page.set(1); }
  go(p: number) { if (p >= 1 && p <= this.totalPages()) this.page.set(p); }

  ngOnInit() {
    this.loadSummary();
    this.poll();   // picks up a sync that is already running
  }

  ngOnDestroy() { clearTimeout(this.timer); }

  // the server stores UTC without a "Z"
  utc(s: string) { return /[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + 'Z'; }

  loadSummary() {
    this.api.get<Summary>('midc/summary').subscribe({
      next: s => this.summary.set(s),
      error: e => this.error.set(`Could not load the area list (error ${e.status || 'network'}). ${e.error?.message ?? e.error?.title ?? ''}`)
    });
  }

  start(path: string) {
    this.error.set(''); this.starting.set(true);
    this.api.post<SyncStatus>(path, {}).subscribe({
      next: s => { this.starting.set(false); this.status.set(s); this.poll(); },
      error: e => {
        this.starting.set(false);
        this.error.set(e.error?.message ?? 'Could not start the sync.');
        if (e.status === 409) this.poll();
      }
    });
  }

  private poll() {
    clearTimeout(this.timer);
    this.api.get<SyncStatus>('midc/sync/status').subscribe({
      next: s => {
        this.status.set(s);
        if (s.running) this.timer = setTimeout(() => this.poll(), 2000);
        else this.loadSummary();
      },
      error: () => this.error.set('Could not read the sync status.')
    });
  }
}