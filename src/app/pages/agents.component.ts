import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Api } from '../core/api.service';
import { Agent } from '../core/models';

interface AgentLogin { agentId: number; username: string; isActive: boolean; }
interface Creds { name: string; username: string; password: string; }

@Component({
  selector: 'app-agents', standalone: true, imports: [ReactiveFormsModule, CurrencyPipe],
  template: `
  <div class="container-fluid py-3">
    <h1 class="h3 fw-bold mb-4">Regional Officer</h1>

    <!-- Login credentials (shown once after create / reset) -->
    @if (creds(); as c) {
      <div class="alert alert-success d-flex justify-content-between align-items-start" role="alert">
        <div>
          <div class="fw-semibold mb-1">Login ready for {{ c.name }}</div>
          <div>Username: <b>{{ c.username }}</b></div>
          <div>Password: <b>{{ c.password }}</b></div>
          <div class="small text-muted mt-1">Note this down now. The password is not shown again.</div>
        </div>
        <div class="d-flex gap-2">
          <button type="button" class="btn btn-sm btn-outline-success" (click)="copyCreds(c)">Copy</button>
          <button type="button" class="btn btn-sm btn-outline-secondary" (click)="creds.set(null)">Close</button>
        </div>
      </div>
    }

    <!-- Register / Edit form -->
    <form class="card shadow-sm mb-4" [formGroup]="f" (ngSubmit)="save()" novalidate>
      <div class="card-header py-3 d-flex justify-content-between align-items-center">
        <span class="fw-semibold">{{ editId ? 'Edit RO' : 'Register RO' }}</span>
        @if (editId) { <span class="badge text-bg-warning">Editing</span> }
      </div>
      <div class="card-body p-4">
        <div class="row g-3">
          <div class="col-12 col-sm-6 col-lg-4">
            <label class="form-label" for="name">Name <span class="text-danger">*</span></label>
            <input id="name" class="form-control" formControlName="name" placeholder="Enter RO name"
                   [class.is-invalid]="invalid('name')">
            @if (invalid('name')) { <div class="invalid-feedback">Name is required</div> }
          </div>
          <div class="col-12 col-sm-6 col-lg-4">
            <label class="form-label" for="mobile">Mobile (also the login username) <span class="text-danger">*</span></label>
            <input id="mobile" class="form-control" formControlName="mobile" placeholder="10-digit mobile number"
                   maxlength="10" inputmode="numeric" [class.is-invalid]="invalid('mobile')">
            @if (invalid('mobile')) { <div class="invalid-feedback">Enter a valid 10-digit mobile number</div> }
          </div>
          <div class="col-12 col-sm-6 col-lg-4">
            <label class="form-label" for="email">Email</label>
            <input id="email" type="email" class="form-control" formControlName="email" placeholder="name@example.com">
          </div>
          <div class="col-12 col-sm-6 col-lg-4">
            <label class="form-label" for="region">Assigned region</label>
            <input id="region" class="form-control" formControlName="region" placeholder="e.g. Pune, Nashik">
          </div>
          <div class="col-12 col-sm-6 col-lg-4">
            <label class="form-label" for="comm">Commission / incentive</label>
            <input id="comm" class="form-control" formControlName="commissionTerms" placeholder="e.g. 2% of consultancy fee">
          </div>
          <div class="col-12 col-sm-6 col-lg-4">
            <label class="form-label" for="status">Status</label>
            <select id="status" class="form-select" formControlName="isActive">
              <option [ngValue]="true">Active</option>
              <option [ngValue]="false">Inactive</option>
            </select>
          </div>

          @if (!editId) {
            <div class="col-12 col-sm-6 col-lg-4">
              <label class="form-label" for="pw">Login password</label>
              <div class="input-group">
                <input id="pw" class="form-control" formControlName="password"
                       [type]="showPw() ? 'text' : 'password'" autocomplete="new-password"
                       placeholder="Leave blank to auto-generate" [class.is-invalid]="invalid('password')">
                <button type="button" class="btn btn-outline-secondary" (click)="showPw.set(!showPw())"
                        [attr.aria-label]="showPw() ? 'Hide password' : 'Show password'">
                  <i class="bi" [class.bi-eye]="!showPw()" [class.bi-eye-slash]="showPw()"></i>
                </button>
                @if (invalid('password')) { <div class="invalid-feedback">At least 6 characters</div> }
              </div>
              <div class="form-text">A login is created for this RO with the mobile number as username.</div>
            </div>
          }
        </div>

        @if (error()) { <div class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ error() }}</div> }

        <div class="d-flex gap-2 mt-4">
          <button class="btn btn-primary px-4" [disabled]="busy()">{{ editId ? 'Update RO' : 'Save RO' }}</button>
          @if (editId) {
            <button type="button" class="btn btn-outline-secondary px-4" (click)="reset()">Cancel</button>
          }
        </div>
      </div>
    </form>

    <!-- Comparison table -->
    <div class="card shadow-sm">
      <div class="card-header py-3 fw-semibold">Agent comparison</div>
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead>
            <tr>
              <th>ID</th><th>Name</th><th>Login</th>
              <th class="text-end">Enquiries</th><th class="text-end">Active</th><th class="text-end">Deals</th>
              <th class="text-end">Calls</th><th class="text-end">Meetings</th><th class="text-end">Site visits</th>
              <th class="text-end">Revenue</th><th></th>
            </tr>
          </thead>
          <tbody>
            @for (p of perf(); track p.agentId) {
              <tr>
                <td class="fw-medium">{{ p.agentCode }}</td>
                <td>{{ p.name }}</td>
                <td>
                  @if (loginOf(p.agentId); as l) {
                    <span class="badge" [class.text-bg-success]="l.isActive" [class.text-bg-secondary]="!l.isActive">{{ l.username }}</span>
                  } @else {
                    <span class="badge text-bg-warning">No login</span>
                  }
                </td>
                <td class="text-end">{{ p.totalEnquiries }}</td>
                <td class="text-end">{{ p.activeCustomers }}</td>
                <td class="text-end">{{ p.completedDeals }}</td>
                <td class="text-end">{{ p.calls }}</td>
                <td class="text-end">{{ p.meetings }}</td>
                <td class="text-end">{{ p.siteVisits }}</td>
                <td class="text-end fw-semibold">{{ p.revenue | currency:'INR':'symbol':'1.0-0' }}</td>
                <td class="text-end text-nowrap">
                  <button class="btn btn-sm btn-outline-primary me-1" (click)="edit(p.agentId)">Edit</button>
                  @if (loginOf(p.agentId)) {
                    <button class="btn btn-sm btn-outline-secondary" (click)="resetPassword(p)">Reset password</button>
                  } @else {
                    <button class="btn btn-sm btn-outline-success" (click)="createLogin(p)">Create login</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="11" class="text-center text-muted py-4">No agents registered yet.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  </div>`,
  styles: [`
    .form-control::placeholder { color: #9aa4b5; }
    th { white-space: nowrap; }
  `]
})
export class AgentsComponent implements OnInit {
  private api = inject(Api); private fb = inject(FormBuilder);
  perf = signal<any[]>([]); all = signal<Agent[]>([]); logins = signal<AgentLogin[]>([]);
  creds = signal<Creds | null>(null);
  error = signal(''); busy = signal(false); showPw = signal(false);
  editId = 0;

  f = this.fb.nonNullable.group({
    name: ['', Validators.required],
    mobile: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    email: [''], region: [''], commissionTerms: [''], isActive: [true],
    password: ['', Validators.minLength(6)]          // optional; blank = auto-generate
  });

  ngOnInit() { this.load(); }

  load() {
    this.api.get<any[]>('agents/performance').subscribe(p => this.perf.set(p));
    this.api.get<Agent[]>('agents').subscribe(a => this.all.set(a));
    this.api.get<AgentLogin[]>('agents/logins').subscribe(l => this.logins.set(l));
  }

  loginOf(agentId: number) { return this.logins().find(l => l.agentId === agentId); }
  invalid(k: string) { const c = this.f.get(k); return !!c && c.invalid && c.touched; }

  edit(id: number) {
    const a = this.all().find(x => x.id === id); if (!a) return;
    this.editId = id; this.error.set('');
    this.f.patchValue({ ...(a as any), password: '' });
    scrollTo(0, 0);
  }

  reset() { this.editId = 0; this.error.set(''); this.showPw.set(false); this.f.reset({ isActive: true }); }

  save() {
    if (this.f.invalid) { this.f.markAllAsTouched(); return; }
    this.busy.set(true); this.error.set('');
    const { password, ...agent } = this.f.getRawValue();

    if (this.editId) {
      this.api.put(`agents/${this.editId}`, agent).subscribe({
        next: () => { this.busy.set(false); this.reset(); this.load(); },
        error: e => this.fail(e, 'Could not update agent.')
      });
    } else {
      this.api.post<any>('agents', { ...agent, password }).subscribe({
        next: r => {
          this.busy.set(false);
          this.creds.set({ name: r.name, username: r.username, password: r.temporaryPassword ?? (password || '(the password you entered)') });
          this.reset(); this.load();
        },
        error: e => this.fail(e, 'Could not save agent.')
      });
    }
  }

  // For agents created before logins existed
  createLogin(p: any) {
    const pw = prompt(`Password for ${p.name} (leave blank to auto-generate, min 6 characters)`);
    if (pw === null) return;
    this.api.post<any>(`agents/${p.agentId}/create-login`, { password: pw }).subscribe({
      next: r => { this.creds.set({ name: p.name, username: r.username, password: r.temporaryPassword ?? pw }); this.load(); },
      error: e => alert(e.error?.message ?? 'Could not create login.')
    });
  }

  resetPassword(p: any) {
    const pw = prompt(`New password for ${p.name} (leave blank to auto-generate, min 6 characters)`);
    if (pw === null) return;
    this.api.post<any>(`agents/${p.agentId}/reset-password`, { password: pw }).subscribe({
      next: r => this.creds.set({ name: p.name, username: r.username, password: r.temporaryPassword ?? pw }),
      error: e => alert(e.error?.message ?? 'Could not reset password.')
    });
  }

  copyCreds(c: Creds) {
    const text = `Username: ${c.username}\nPassword: ${c.password}`;
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => alert(text));
    else alert(text);     // plain-HTTP sites have no clipboard access
  }

  private fail(e: any, fallback: string) { this.busy.set(false); this.error.set(e.error?.message ?? fallback); }
}