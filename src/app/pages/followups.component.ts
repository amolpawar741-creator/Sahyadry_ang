import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api.service';

@Component({
  selector: 'app-followups', standalone: true, imports: [RouterLink, DatePipe],
  template: `
  <div class="container-fluid py-3">
    <h1 class="h3 fw-bold mb-4">Follow-ups</h1>

    <!-- Daily summary -->
    @if (daily(); as d) {
      <div class="row row-cols-2 row-cols-md-3 row-cols-xl-6 g-3 mb-4">
        <div class="col"><div class="fu-stat"><div class="fu-value">{{ d.calls }}</div><div class="fu-label">Calls today</div></div></div>
        <div class="col"><div class="fu-stat"><div class="fu-value">{{ d.meetings }}</div><div class="fu-label">Meetings</div></div></div>
        <div class="col"><div class="fu-stat"><div class="fu-value">{{ d.siteVisits }}</div><div class="fu-label">Site visits</div></div></div>
        <div class="col"><div class="fu-stat"><div class="fu-value">{{ d.newEnquiries }}</div><div class="fu-label">New enquiries</div></div></div>
        <div class="col"><div class="fu-stat"><div class="fu-value">{{ d.pending }}</div><div class="fu-label">Pending today</div></div></div>
        <div class="col"><div class="fu-stat fu-bad"><div class="fu-value">{{ d.overdue }}</div><div class="fu-label">Overdue</div></div></div>
      </div>
    }

    <!-- Worklist -->
    <div class="card shadow-sm">
      <div class="card-header py-3">
        <ul class="nav nav-pills gap-1 flex-wrap">
          @for (t of tabs; track t.k) {
            <li class="nav-item">
              <button type="button" class="nav-link py-1 px-3"
                      [class.active]="kind() === t.k" (click)="open(t.k)">{{ t.l }}</button>
            </li>
          }
        </ul>
      </div>

      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead>
            <tr>
              <th>ID</th><th>Company</th><th>Contact</th><th>Mobile</th><th>Agent</th>
              <th>Stage</th><th>Next</th><th class="text-end">Days unattended</th><th></th>
            </tr>
          </thead>
          <tbody>
            @for (r of rows(); track r.id) {
              <tr>
                <td class="fw-medium">{{ r.customerCode }}</td>
                <td>{{ r.companyName }}</td>
                <td>{{ r.contactPerson }}</td>
                <td>{{ r.mobile }}</td>
                <td>{{ r.agent }}</td>
                <td><span class="badge rounded-pill text-bg-primary">{{ r.stage }}</span></td>
                <td>{{ r.nextFollowUpDate ? (r.nextFollowUpDate | date:'dd MMM') : '—' }}</td>
                <td class="text-end">
                  <span class="badge rounded-pill"
                        [class.text-bg-danger]="r.daysUnattended >= 7"
                        [class.text-bg-light]="r.daysUnattended < 7"
                        [class.border]="r.daysUnattended < 7">{{ r.daysUnattended }}</span>
                </td>
                <td class="text-end">
                  <a class="btn btn-sm btn-outline-primary" [routerLink]="['/customers', r.id]">Record</a>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="9" class="text-center text-muted py-4">Nothing here. You're up to date.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  </div>`,
  styles: [`
    th { white-space: nowrap; }
    .fu-stat { background: #fff; border: 1px solid #dfe4ec; border-left: 4px solid #1f5fd6;
               border-radius: 10px; padding: 12px 16px; height: 100%; }
    .fu-value { font-size: 1.6rem; font-weight: 700; line-height: 1.1; }
    .fu-label { font-size: 12px; color: #667085; margin-top: 4px; }
    .fu-bad { border-left-color: #c62828; background: #fef2f2; }
    .fu-bad .fu-value { color: #c62828; }
    .nav-pills .nav-link { color: #344054; background: #fff; border: 1px solid #dfe4ec; font-size: 13px; }
    .nav-pills .nav-link.active { background: #1f5fd6; border-color: #1f5fd6; color: #fff; }
  `]
})
export class FollowUpsComponent implements OnInit {
  private api = inject(Api);
  tabs = [{ k: 'today', l: 'Today' }, { k: 'overdue', l: 'Overdue' }, { k: 'upcoming', l: 'Upcoming' }, { k: 'no-next', l: 'No next date' }, { k: 'stale', l: 'Not contacted (7 days)' }];
  kind = signal('today'); rows = signal<any[]>([]); daily = signal<any>(null);
  ngOnInit() { this.api.get('followups/daily-report').subscribe(d => this.daily.set(d)); this.open('today'); }
  open(k: string) { this.kind.set(k); this.api.get<any[]>(`followups/worklist/${k}`, { days: 7 }).subscribe(r => this.rows.set(r)); }
}