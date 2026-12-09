import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api.service';
import { Agent, Paged, STAGES, label } from '../core/models';

@Component({
  selector: 'app-customers', standalone: true, imports: [FormsModule, RouterLink, DatePipe],
  template: `
  <div class="container-fluid py-3">
    <div class="d-flex justify-content-between align-items-center mb-4">
      <h1 class="h3 fw-bold mb-0">Customers</h1>
      <a class="btn btn-primary" routerLink="/customers/new">+ Add customer</a>
    </div>

    <!-- Filters -->
    <div class="card shadow-sm mb-4">
      <div class="card-body">
        <div class="row g-3 align-items-end">
          <div class="col-12 col-md-6 col-xl-4">
            <label class="form-label" for="search">Search</label>
            <input id="search" class="form-control" [(ngModel)]="search" (keyup.enter)="load(1)"
                   placeholder="Name, company, mobile, ID, agent">
          </div>
          <div class="col-6 col-md-3 col-xl-2">
            <label class="form-label" for="stage">Stage</label>
            <select id="stage" class="form-select" [ngModel]="stage" (ngModelChange)="onStageChange($event)">
              <option value="">All</option>
              @for (s of stages; track s) { <option [value]="s">{{ label(s) }}</option> }
            </select>
          </div>
          <div class="col-6 col-md-3 col-xl-2">
            <label class="form-label" for="agent">Agent</label>
            <select id="agent" class="form-select" [ngModel]="agentId" (ngModelChange)="onAgentChange($event)">
              <option value="">All</option>
              @for (a of agents(); track a.id) { <option [value]="a.id">{{ a.name }}</option> }
            </select>
          </div>
          <div class="col-12 col-xl-4 d-flex gap-2">
            <button class="btn btn-primary" (click)="load(1)">Search</button>
            <button class="btn btn-outline-secondary" (click)="clearFilters()">Clear</button>
            <button class="btn btn-outline-success" (click)="export()">Export Excel</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Table -->
    <div class="card shadow-sm">
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead>
            <tr>
              <th>ID</th><th>Company</th><th>Contact</th><th>Mobile</th>
              <th>Agent</th><th>Stage</th><th>Next follow-up</th><th></th>
            </tr>
          </thead>
          <tbody>
            @for (c of data()?.items; track c.id) {
              <tr>
                <td class="fw-medium">{{ c.customerCode }}</td>
                <td>{{ c.companyName }}</td>
                <td>{{ c.contactPerson }}</td>
                <td>{{ c.mobile }}</td>
                <td>{{ c.agentName ?? '—' }}</td>
                <td>
                  <span class="badge rounded-pill"
                        [class.text-bg-danger]="c.isLost"
                        [class.text-bg-primary]="!c.isLost">
                    {{ c.isLost ? 'Lost' : label(c.stage) }}
                  </span>
                </td>
                <td>{{ c.nextFollowUpDate ? (c.nextFollowUpDate | date:'dd MMM yyyy') : '—' }}</td>
                <td class="text-end">
                  <a class="btn btn-sm btn-outline-primary" [routerLink]="['/customers', c.id]">Open</a>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="8" class="text-center text-muted py-4">
                  No customers match. Add a customer or clear the filters.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (data(); as d) {
        <div class="card-footer bg-white d-flex justify-content-between align-items-center flex-wrap gap-2">
          <span class="text-muted">{{ d.total }} customers</span>
          <div class="btn-group">
            <button class="btn btn-outline-secondary btn-sm" [disabled]="d.page<=1" (click)="load(d.page-1)">Previous</button>
            <button class="btn btn-outline-secondary btn-sm" [disabled]="d.page*d.pageSize>=d.total" (click)="load(d.page+1)">Next</button>
          </div>
        </div>
      }
    </div>
  </div>`
})
export class CustomersComponent implements OnInit {
  private api = inject(Api);
  stages = STAGES; label = label;
  search = ''; stage = ''; agentId = '';
  data = signal<Paged<any> | null>(null);
  agents = signal<Agent[]>([]);

  ngOnInit() {
    // 1) load agents for the dropdown, 2) load customers (no agent filter yet)
    this.api.get<Agent[]>('agents', { activeOnly: true })
      .subscribe(a => this.agents.set(a));
    this.load(1);
  }

  /** Only sends filters that have a value, so "All" doesn't send empty params. */
  q = () => {
    const params: Record<string, any> = {};
    if (this.search.trim()) params['search'] = this.search.trim();
    if (this.stage)         params['stage'] = this.stage;
    if (this.agentId)       params['agentId'] = this.agentId;   // selected agent's id -> customers API
    return params;
  };

  load(page: number) {
    this.api.get<Paged<any>>('customers', { ...this.q(), page })
      .subscribe(r => this.data.set(r));
  }
 
  onAgentChange(id: string) {
    this.agentId = id;
    this.load(1);   // filter changed -> back to first page
  }

  onStageChange(stage: string) {
    this.stage = stage;
    this.load(1);
  }

  clearFilters() {
    this.search = ''; this.stage = ''; this.agentId = '';
    this.load(1);
  }

  export() { this.api.download('customers/export', 'customers.xlsx', this.q()); }
}