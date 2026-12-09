import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api } from '../core/api.service';
import { FOLLOWUP_TYPES, STAGES, label } from '../core/models';

@Component({
  selector: 'app-customer-detail', standalone: true, imports: [ReactiveFormsModule, FormsModule, RouterLink, DatePipe, DecimalPipe],
  template: `
  @if (c(); as c) {
  <div class="container-fluid py-3">

    <!-- Header -->
    <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
      <h1 class="h3 fw-bold mb-0">
        {{ c.companyName }}
        <span class="badge text-bg-light border fw-normal ms-2 align-middle">{{ c.customerCode }}</span>
      </h1>
      <a class="btn btn-outline-primary" [routerLink]="['/customers', c.id, 'edit']">Edit</a>
    </div>

    <div class="row g-3 mb-3">

      <!-- Profile -->
      <div class="col-12 col-xl-4">
        <div class="card shadow-sm h-100">
          <div class="card-header bg-white fw-semibold">Profile</div>
          <div class="card-body">
            <dl class="row mb-3 small">
              <dt class="col-4 text-muted fw-normal">Contact</dt>
              <dd class="col-8">{{ c.contactPerson }}@if (c.designation) { · {{ c.designation }} }</dd>
              <dt class="col-4 text-muted fw-normal">Mobile</dt>
              <dd class="col-8">{{ c.mobile }}</dd>
              <dt class="col-4 text-muted fw-normal">Email</dt>
              <dd class="col-8 text-break">{{ c.email || '—' }}</dd>
              <dt class="col-4 text-muted fw-normal">Location</dt>
              <dd class="col-8">{{ c.city }}@if (c.city && c.district) {, } {{ c.district }}</dd>
              <dt class="col-4 text-muted fw-normal">RO</dt>
              <dd class="col-8 fw-semibold mb-0">{{ c.agent?.name ?? 'Unassigned' }}</dd>
            </dl>
            <label class="form-label" for="stage">Pipeline stage</label>
            <select id="stage" class="form-select" [ngModel]="c.stage" (ngModelChange)="setStage($event)">
              @for (s of stages; track s) { <option [value]="s">{{ label(s) }}</option> }
            </select>
          </div>
        </div>
      </div>

      <!-- Plot requirements -->
      <div class="col-12 col-xl-8">
        <div class="card shadow-sm h-100">
          <div class="card-header bg-white fw-semibold">Plot requirements</div>
          <div class="card-body">

            <ul class="list-group list-group-flush mb-3">
              @for (r of c.requirements; track r.id) {
                <li class="list-group-item px-0 d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <span>
                    <span class="fw-medium">{{ r.plotCategory }}</span>
                    <span class="text-muted"> · {{ r.requiredAreaSqm | number }} sq m · {{ r.requiredDistrict }}</span>
                  </span>
                  <button class="btn btn-sm btn-outline-primary" (click)="match(r.id)">Find plots</button>
                </li>
              } @empty {
                <li class="list-group-item px-0 text-muted">No requirement recorded.</li>
              }
            </ul>

            <form [formGroup]="req" (ngSubmit)="addReq()" class="row g-2 align-items-end">
              <div class="col-12 col-md-4">
                <label class="form-label" for="rd">District</label>
                <input id="rd" class="form-control" formControlName="requiredDistrict">
              </div>
              <div class="col-6 col-md-3">
                <label class="form-label" for="ra">Area (sq m)</label>
                <input id="ra" type="number" class="form-control" formControlName="requiredAreaSqm">
              </div>
              <div class="col-6 col-md-3">
                <label class="form-label" for="rb">Budget (₹)</label>
                <input id="rb" type="number" class="form-control" formControlName="budget">
              </div>
              <div class="col-12 col-md-2">
                <button class="btn btn-primary w-100" [disabled]="req.invalid">Add</button>
              </div>
            </form>

            @if (matches().length) {
              <h3 class="h6 mt-4 mb-2">Matching plots</h3>
              <div class="table-responsive">
                <table class="table table-sm table-hover align-middle mb-0">
                  <thead>
                    <tr><th>MIDC</th><th>Plot</th><th>Area</th><th>Diff</th><th>Est. cost</th><th>Match</th></tr>
                  </thead>
                  <tbody>
                    @for (m of matches(); track m.id) {
                      <tr>
                        <td>{{ m.location }}</td>
                        <td>{{ m.plotNumber }}</td>
                        <td>{{ m.availableArea | number }}</td>
                        <td>{{ m.areaDifference | number }}</td>
                        <td>₹{{ m.estimatedCost | number:'1.0-0' }}</td>
                        <td class="text-nowrap">
                          <span class="badge"
                                [class.text-bg-success]="m.matchStatus==='Good match'"
                                [class.text-bg-danger]="m.matchStatus==='Over budget'"
                                [class.text-bg-secondary]="m.matchStatus!=='Good match' && m.matchStatus!=='Over budget'">
                            {{ m.matchStatus }}
                          </span>
                          @if (!m.isOfficiallyVerified) {
                            <span class="badge text-bg-warning ms-1">Unverified</span>
                          }
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </div>
        </div>
      </div>
    </div>

    <!-- Record follow-up -->
    <div class="card shadow-sm mb-3">
      <div class="card-header bg-white fw-semibold">Record a follow-up</div>
      <div class="card-body">
        <form [formGroup]="fu" (ngSubmit)="addFollowUp()">
          <div class="row g-3">
            <div class="col-12 col-md-6 col-xl-3">
              <label class="form-label" for="fd">Date & time</label>
              <input id="fd" type="datetime-local" class="form-control" formControlName="followUpDate">
            </div>
            <div class="col-12 col-md-6 col-xl-3">
              <label class="form-label" for="ft">Type</label>
              <select id="ft" class="form-select" formControlName="type">
                @for (t of types; track t) { <option>{{ t }}</option> }
              </select>
            </div>
            <div class="col-12 col-md-6 col-xl-3">
              <label class="form-label" for="fs">Stage after</label>
              <select id="fs" class="form-select" formControlName="stageAfter">
                @for (s of stages; track s) { <option [value]="s">{{ label(s) }}</option> }
              </select>
            </div>
            <div class="col-12 col-md-6 col-xl-3">
              <label class="form-label" for="fn">Next follow-up date</label>
              <input id="fn" type="date" class="form-control" formControlName="nextFollowUpDate">
            </div>
            <div class="col-12">
              <label class="form-label" for="fsum">Discussion summary</label>
              <textarea id="fsum" rows="2" class="form-control" formControlName="summary"></textarea>
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label" for="fr">Customer response</label>
              <input id="fr" class="form-control" formControlName="customerResponse">
            </div>
            <div class="col-12 col-md-6">
              <label class="form-label" for="fa">Next action</label>
              <input id="fa" class="form-control" formControlName="nextAction">
            </div>
          </div>

          @if (error()) { <div class="alert alert-danger mt-3 mb-0" role="alert">{{ error() }}</div> }

          <button class="btn btn-primary mt-3" [disabled]="fu.invalid">Save follow-up</button>
        </form>
      </div>
    </div>

    <!-- History -->
    <div class="card shadow-sm">
      <div class="card-header bg-white fw-semibold">History</div>
      <ul class="list-group list-group-flush">
        @for (h of history(); track h.id) {
          <li class="list-group-item">
            <div class="d-flex justify-content-between flex-wrap gap-1">
              <span>
                <span class="badge text-bg-primary me-2">{{ h.type }}</span>
                <span class="text-muted small">{{ h.followUpDate | date:'dd MMM yyyy, h:mm a' }}</span>
              </span>
              <span class="text-muted small">{{ h.agent?.name }}</span>
            </div>
            <div class="mt-1">{{ h.summary }}</div>
            @if (h.nextAction) {
              <div class="text-muted small mt-1">
                Next: {{ h.nextAction }}@if (h.nextFollowUpDate) { ({{ h.nextFollowUpDate | date:'dd MMM' }}) }
              </div>
            }
          </li>
        } @empty {
          <li class="list-group-item text-muted">No interactions yet. Record the first call above.</li>
        }
      </ul>
    </div>

  </div>
  }`
})
export class CustomerDetailComponent implements OnInit {
  private api = inject(Api); private route = inject(ActivatedRoute); private fb = inject(FormBuilder);
  stages = STAGES; types = FOLLOWUP_TYPES; label = label;
  c = signal<any>(null); history = signal<any[]>([]); matches = signal<any[]>([]); error = signal('');
  id = +this.route.snapshot.paramMap.get('id')!;
  fu = this.fb.nonNullable.group({
    followUpDate: [new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16), Validators.required],
    type: ['Call'], summary: ['', Validators.required], customerResponse: [''], stageAfter: ['Contacted'], nextAction: [''], nextFollowUpDate: ['']
  });
  req = this.fb.nonNullable.group({ requiredDistrict: [''], requiredAreaSqm: [0, [Validators.required, Validators.min(1)]], budget: [0] });
  ngOnInit() { this.reload(); }
  reload() {
    this.api.get<any>(`customers/${this.id}`).subscribe(c => { this.c.set(c); this.fu.patchValue({ stageAfter: c.stage }); });
    this.api.get<any[]>(`followups/customer/${this.id}`).subscribe(h => this.history.set(h));
  }
  setStage(stage: string) { this.api.patch(`customers/${this.id}/stage`, { stage, isLost: false }).subscribe(() => this.reload()); }
  addFollowUp() {
    const v = this.fu.getRawValue();
    this.api.post('followups', { ...v, customerId: this.id, nextFollowUpDate: v.nextFollowUpDate || null }).subscribe({
      next: () => { this.error.set(''); this.fu.patchValue({ summary: '', customerResponse: '', nextAction: '', nextFollowUpDate: '' }); this.reload(); },
      error: e => this.error.set(e.error?.message ?? 'Could not save follow-up.') });
  }
  addReq() { this.api.post(`customers/${this.id}/requirements`, this.req.getRawValue()).subscribe(() => this.reload()); }
  match(reqId: number) { this.api.get<any[]>(`customers/${this.id}/requirements/${reqId}/matches`).subscribe(m => this.matches.set(m)); }
}