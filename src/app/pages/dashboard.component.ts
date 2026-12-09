import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Api } from '../core/api.service';

@Component({
  selector: 'app-dashboard', standalone: true, imports: [CurrencyPipe],
  template: `
  <div class="container-fluid py-3">
    <h1 class="h3 mb-4">Business overview</h1>

    @if (d(); as d) {
      <!-- KPI cards -->
      <div class="row row-cols-2 row-cols-md-3 row-cols-xl-5 g-3 mb-4">
        @for (k of kpis(d); track k.l) {
          <div class="col">
            <div class="card h-100 shadow-sm kpi" [class.kpi-bad]="k.bad">
              <div class="card-body py-3">
                <div class="fs-4 fw-bold" [class.text-danger]="k.bad">{{ k.v }}</div>
                <div class="text-muted small">{{ k.l }}</div>
              </div>
            </div>
          </div>
        }
      </div>

      <div class="row g-3">
        <!-- Agent performance -->
        <div class="col-12 col-xl-4">
          <div class="card h-100 shadow-sm">
            <div class="card-header bg-white fw-semibold">Agent performance (enquiries)</div>
            <div class="card-body">
              @for (a of d.agents; track a.agentId) {
                <div class="mb-3">
                  <div class="d-flex justify-content-between flex-wrap">
                    <span class="fw-medium">{{ a.name }}</span>
                    <span class="text-muted small">
                      {{ a.totalEnquiries }} enq · {{ a.completedDeals }} deals ·
                      {{ a.revenue | currency:'INR':'symbol':'1.0-0' }}
                    </span>
                  </div>
                  <div class="progress mt-1" style="height: 8px">
                    <div class="progress-bar" role="progressbar"
                         [style.width.%]="pct(a.totalEnquiries, maxAgent(d))"></div>
                  </div>
                </div>
              } @empty {
                <p class="text-muted mb-0">No agents yet. Add agents to see performance.</p>
              }
            </div>
          </div>
        </div>

        <!-- Enquiry trend -->
        <div class="col-12 col-md-6 col-xl-4">
          <div class="card h-100 shadow-sm">
            <div class="card-header bg-white fw-semibold">Enquiries – last 6 months</div>
            <div class="card-body">
              @if (d.enquiryTrend?.length) {
                <div class="d-flex align-items-end gap-2" style="height: 180px">
                  @for (t of d.enquiryTrend; track t.label) {
                    <div class="flex-fill text-center">
                      <div class="bg-primary rounded-top w-100"
                           [style.height.px]="pct(t.value, maxTrend(d)) * 1.2"></div>
                      <div class="small text-muted mt-1">{{ t.label }}</div>
                      <div class="fw-bold small">{{ t.value }}</div>
                    </div>
                  }
                </div>
              } @else {
                <p class="text-muted mb-0">No data yet.</p>
              }
            </div>
          </div>
        </div>

        <!-- MIDC-wise demand -->
        <div class="col-12 col-md-6 col-xl-4">
          <div class="card h-100 shadow-sm">
            <div class="card-header bg-white fw-semibold">MIDC-wise demand</div>
            <ul class="list-group list-group-flush">
              @for (m of d.midcDemand; track m.label) {
                <li class="list-group-item d-flex justify-content-between align-items-center">
                  <span>{{ m.label }}</span>
                  <span class="badge text-bg-primary rounded-pill">{{ m.value }}</span>
                </li>
              } @empty {
                <li class="list-group-item text-muted">Add customer requirements with a preferred MIDC.</li>
              }
            </ul>
          </div>
        </div>
      </div>
    } @else {
      <div class="d-flex align-items-center text-muted">
        <div class="spinner-border spinner-border-sm me-2" role="status"></div> Loading…
      </div>
    }
  </div>`,
  styles: [`
    .kpi { border-left: 4px solid #0d6efd; }
    .kpi-bad { border-left-color: #dc3545; }
  `]
})
export class DashboardComponent implements OnInit {
  private api = inject(Api); d = signal<any>(null);
  ngOnInit() { this.api.get('dashboard').subscribe(r => this.d.set(r)); }
  pct = (v: number, max: number) => max ? Math.round(v * 100 / max) : 0;
  maxAgent = (d: any) => Math.max(1, ...d.agents.map((a: any) => a.totalEnquiries));
  maxTrend = (d: any) => Math.max(1, ...d.enquiryTrend.map((a: any) => a.value));
  inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
  kpis = (d: any) => [
    { l: 'Registered agents', v: d.totalAgents }, { l: 'Total customers', v: d.totalCustomers }, { l: 'New this month', v: d.newThisMonth },
    { l: 'Active customers', v: d.activeCustomers }, { l: 'Active requirements', v: d.activeRequirements },
    { l: "Today's follow-ups", v: d.todayFollowUps }, { l: 'Overdue follow-ups', v: d.overdueFollowUps, bad: d.overdueFollowUps > 0 },
    { l: 'Meetings this month', v: d.meetingsThisMonth }, { l: 'Site visits this month', v: d.siteVisitsThisMonth },
    { l: 'Quotations', v: d.quotations }, { l: 'MOUs signed', v: d.mousSigned }, { l: 'Applications submitted', v: d.applicationsSubmitted },
    { l: 'Plots allotted', v: d.plotsAllotted }, { l: 'Consultancy revenue', v: this.inr(d.revenue) },
    { l: 'Outstanding', v: this.inr(d.outstanding), bad: d.outstanding > 0 }];
}