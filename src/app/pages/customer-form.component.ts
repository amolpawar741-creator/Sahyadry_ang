import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { of, switchMap } from 'rxjs';
import { Api } from '../core/api.service';
import { Agent } from '../core/models';

interface Field { k: string; l: string; t?: string; req?: boolean; select?: 'agent' | 'district' | 'industryArea' | 'plot'; span?: number; }
interface Section { title: string; fields: Field[]; }
const NO_DISTRICT = 'District not set';

@Component({
  selector: 'app-customer-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
  <div class="form-wrap">
    <div class="mb-4">
      <h1 class="h3 fw-bold mb-1">{{ id ? 'Edit customer' : 'Applicant / Company Profile' }}</h1>
      <p class="text-muted mb-0">Fields marked <span class="text-danger">*</span> are required.</p>
    </div>
    <form [formGroup]="f" (ngSubmit)="save()" novalidate>
      @for (s of sections; track s.title; let i = $index) {
        <section class="card border-0 shadow-sm mb-4">
          <div class="card-header bg-white border-bottom py-3 d-flex align-items-center gap-2">
            <span class="step">{{ i + 1 }}</span><span class="fw-semibold">{{ s.title }}</span>
          </div>
          <div class="card-body p-4">
            <div class="row g-3">
              @for (c of s.fields; track c.k) {
                <div [class]="col(c)">
                  <label class="form-label" [for]="c.k">{{ c.l }}@if (c.req) {<span class="text-danger"> *</span>}</label>
                  @if (c.select === 'agent') {
                    <select class="form-select" [id]="c.k" [formControlName]="c.k">
                      <option [ngValue]="null">Unassigned</option>
                      @for (a of agents(); track a.id) { <option [ngValue]="a.id">{{ a.name }} ({{ a.agentCode }})</option> }
                    </select>
                  } @else if (c.select === 'district') {
                    <select class="form-select" [id]="c.k" [formControlName]="c.k">
                      <option value="">Select District</option>
                      @for (d of districts(); track d) { <option [value]="d">{{ d }}</option> }
                    </select>
                  } @else if (c.select === 'industryArea') {
                    <select class="form-select" [id]="c.k" [formControlName]="c.k">
                      <option value="">{{ f.controls.district.value ? 'Select Industry / MIDC Area' : 'Select District First' }}</option>
                      @for (a of areas(); track a) { <option [value]="a">{{ a }}</option> }
                    </select>
                  } @else if (c.select === 'plot') {
                    <select class="form-select" [id]="c.k" [formControlName]="c.k">
                      <option value="">{{ f.controls.industryArea.value ? 'Select Plot' : 'Select Area First' }}</option>
                      @for (p of plots(); track p) { <option [value]="p">{{ p }}</option> }
                    </select>
                  } @else if (c.t === 'textarea') {
                    <textarea class="form-control" [id]="c.k" [formControlName]="c.k" rows="3" [class.is-invalid]="invalid(c.k)"></textarea>
                  } @else {
                    <input class="form-control" [id]="c.k" [formControlName]="c.k" [type]="c.t ?? 'text'" [class.is-invalid]="invalid(c.k)">
                  }
                  @if (invalid(c.k)) { <div class="invalid-feedback d-block">{{ errMsg(c.k) }}</div> }
                </div>
              }
            </div>
          </div>
        </section>
      }
      @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }
      <div class="action-bar d-flex gap-2 justify-content-end">
        <a class="btn btn-outline-secondary px-4" routerLink="/customers">Cancel</a>
        <button class="btn btn-primary px-4" [disabled]="saving()">
          @if (saving()) { <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Saving... }
          @else { Save customer }
        </button>
      </div>
    </form>
  </div>`,
  styles: [`
    :host { display: block; }
    .form-wrap { max-width: 1100px; margin: 0 auto; padding: 16px 12px 0; }
    .step { width: 26px; height: 26px; border-radius: 50%; background: #e8effc; color: #1f5fd6; font-size: 13px; font-weight: 700; display: grid; place-items: center; }
    .action-bar { position: sticky; bottom: 0; background: #f3f5f8; padding: 12px 0; border-top: 1px solid #dfe4ec; margin-top: 8px; }
  `]
})
export class CustomerFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(Api);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  id = 0;
  agents = signal<Agent[]>([]);
  districts = signal<string[]>([]);
  areas = signal<string[]>([]);
  plots = signal<string[]>([]);
  error = signal('');
  saving = signal(false);
  submitted = signal(false);

  sections: Section[] = [
    { title: 'Applicant Basic Details', fields: [
      { k: 'applicantName', l: 'Company Owner/Head/Current Lessee', req: true },
      { k: 'designation', l: 'Designation' },
      { k: 'contactPerson', l: 'Contact person', req: true },
      { k: 'mobile', l: 'Mobile number', req: true },
      { k: 'altMobile', l: 'Alternate mobile' },
      { k: 'email', l: 'Primary contact email ID', t: 'email' } ] },
    { title: 'RO Details', fields: [
      { k: 'agentId', l: 'Assigned agent', select: 'agent' },
      { k: 'leadSource', l: 'Lead source' },
      { k: 'enquiryDate', l: 'Date of enquiry', t: 'date' } ] },
    { title: 'Company Details', fields: [
      { k: 'companyName', l: 'Company Name' },
      { k: 'industryType', l: 'Industry type' },
      { k: 'website', l: 'Website' },
      { k: 'district', l: 'District', select: 'district' },
      { k: 'industryArea', l: 'Industry / MIDC Area', select: 'industryArea' },
      { k: 'plotNumber', l: 'Plot number', select: 'plot' },
      { k: 'city', l: 'City' },
      { k: 'state', l: 'State' },
      { k: 'address', l: 'Company address', t: 'textarea', span: 2 } ] }
  ];

  f = this.fb.group({
    applicantName: ['', Validators.required],
    contactPerson: ['', Validators.required],
    designation: [''],
    mobile: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    altMobile: [''],
    email: ['', Validators.email],
    address: [''],
    city: [''],
    district: [''],
    industryArea: [''],
    plotNumber: [''],
    state: ['Maharashtra'],
    industryType: [''],
    companyName: [''],
    website: [''],
    leadSource: [''],
    enquiryDate: [new Date().toISOString().slice(0, 10)],
    agentId: [null as number | null]
  });

  col(c: Field) { return c.span === 2 ? 'col-12 col-md-8' : 'col-12 col-sm-6 col-md-4'; }

  invalid(k: string) {
    const c = this.f.get(k);
    return !!c && c.invalid && (c.touched || this.submitted());
  }

  errMsg(k: string) {
    const e = this.f.get(k)?.errors;
    if (!e) return '';
    if (e['required']) return 'This field is required';
    if (e['pattern']) return 'Enter a valid 10-digit mobile number';
    if (e['email']) return 'Enter a valid email address';
    return 'Check this field';
  }

  // keep an older saved value selectable even if it is not in the MIDC list
  private withSaved(list: string[], saved?: string | null) {
    return saved && !list.includes(saved) ? [saved, ...list] : list;
  }

  private areas$(district?: string | null) {
    return district ? this.api.get<string[]>('plot-options/areas', { district }) : of([] as string[]);
  }

  private plots$(area?: string | null) {
    return area
      ? this.api.get<any[]>('plot-options/plots', { area }).pipe(switchMap(p => of(p.map(x => x.plotNumber as string))))
      : of([] as string[]);
  }

  ngOnInit() {
    this.api.get<Agent[]>('agents', { activeOnly: true }).subscribe(a => this.agents.set(a));
    this.api.get<string[]>('plot-options/districts').subscribe(d =>
      this.districts.set(this.withSaved(d, this.f.controls.district.value)));

    // switchMap drops late replies from an earlier selection
    this.f.controls.district.valueChanges.pipe(switchMap(d => {
      this.f.patchValue({ industryArea: '' });
      this.areas.set([]);
      return this.areas$(d);
    })).subscribe(a => this.areas.set(a));

    this.f.controls.industryArea.valueChanges.pipe(switchMap(a => {
      this.f.patchValue({ plotNumber: '' });
      this.plots.set([]);
      return this.plots$(a);
    })).subscribe(p => this.plots.set(p));

    this.id = +(this.route.snapshot.paramMap.get('id') ?? 0);
    if (this.id) {
      this.api.get<any>(`customers/${this.id}`).subscribe(c => {
        const district = c.district || (c.industryArea ? NO_DISTRICT : '');
        this.f.patchValue({ ...c, district, enquiryDate: c.enquiryDate?.slice(0, 10) }, { emitEvent: false });
        this.districts.update(d => this.withSaved(d, district));
        this.areas$(district).subscribe(a => this.areas.set(this.withSaved(a, c.industryArea)));
        this.plots$(c.industryArea).subscribe(p => this.plots.set(this.withSaved(p, c.plotNumber)));
      });
    }
  }

  save() {
    this.submitted.set(true);
    if (this.f.invalid) {
      this.f.markAllAsTouched();
      this.error.set('Please fix the highlighted fields.');
      return;
    }
    this.saving.set(true);
    this.error.set('');

    const raw = this.f.getRawValue();
    const body = { ...raw, district: raw.district === NO_DISTRICT ? '' : raw.district };
    const req = this.id ? this.api.put(`customers/${this.id}`, body) : this.api.post<any>('customers', body);

    req.subscribe({
      next: (r: any) => {
        this.saving.set(false);
        this.router.navigate(['/customers', this.id || r.id]);
      },
      error: e => {
        this.saving.set(false);
        this.error.set(e.error?.message ?? 'Could not save.');
      }
    });
  }
}