import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Api } from '../core/api.service';
import { PLOT_STATUSES, label } from '../core/models';

@Component({
  selector: 'app-plots', standalone: true, imports: [FormsModule, ReactiveFormsModule, DecimalPipe],
  template: `
  <div class="container-fluid py-3">
    <h1 class="h3 fw-bold mb-4">MIDC plots</h1>
    <form class="card shadow-sm mb-4" [formGroup]="plot" (ngSubmit)="addPlot()">
          <div class="card-header py-3 fw-semibold">Add plot</div>
          <div class="card-body p-4">
            <div class="row g-3">
              <div class="col-12">
                <div class="btn-group" role="group" aria-label="Entry mode">
                  <input id="m1" type="radio" class="btn-check" name="mode" [checked]="!manual()" (change)="setManual(false)">
                  <label class="btn btn-outline-primary" for="m1">Select from MIDC list</label>
                  <input id="m2" type="radio" class="btn-check" name="mode" [checked]="manual()" (change)="setManual(true)">
                  <label class="btn btn-outline-primary" for="m2">Enter manually</label>
                </div>
                @if (manual()) {
                  <div class="form-text mt-2">For plots that are not on the MIDC land bank site. Type a new district, area or plot number, or pick a suggestion.</div>
                }
              </div>

              @if (manual()) {
                <div class="col-12 col-md-4">
                  <label class="form-label" for="pd">District <span class="text-danger">*</span></label>
                  <input id="pd" class="form-control" formControlName="district" list="dl-districts" autocomplete="off"
                         placeholder="Type or pick district" (input)="onDistrictTyped()">
                  <datalist id="dl-districts">@for (x of districts(); track $index) { <option [value]="x"></option> }</datalist>
                </div>
                <div class="col-12 col-md-4">
                  <label class="form-label" for="pm">Industrial area <span class="text-danger">*</span></label>
                  <input id="pm" class="form-control" formControlName="area" list="dl-areas" autocomplete="off"
                         placeholder="Type or pick industrial area">
                  <datalist id="dl-areas">@for (x of areas(); track $index) { <option [value]="x"></option> }</datalist>
                </div>
                <div class="col-12 col-md-4">
                  <label class="form-label" for="pn">Plot number <span class="text-danger">*</span></label>
                  <input id="pn" class="form-control" formControlName="plotNumber" placeholder="e.g. A-12">
                </div>
                <div class="col-12">
                  <label class="form-label" for="pg">GIS link <span class="text-muted">(optional)</span></label>
                  <div class="input-group">
                    <input id="pg" class="form-control" formControlName="gisUrl" autocomplete="off"
                           placeholder="https://gis.midcindia.org/MIDCGISPortal/?IACode=3007&amp;PropertyId=P30071187300000">
                    <a class="btn btn-outline-primary" href="https://gis.midcindia.org/MIDCGISPortal/" target="_blank" rel="noopener noreferrer">Open GIS portal</a>
                  </div>
                  <div class="form-text">Find the plot on the GIS portal, copy the page address from the browser and paste it here.</div>
                </div>
              } @else {
                <div class="col-12 col-md-4">
                  <label class="form-label" for="pd">District <span class="text-danger">*</span></label>
                  <select id="pd" class="form-select" formControlName="district" (change)="onDistrict()">
                    <option value="">Select district</option>
                    @for (x of districts(); track $index) { <option [value]="x">{{ x }}</option> }
                  </select>
                </div>
                <div class="col-12 col-md-4">
                  <label class="form-label" for="pm">Industrial area <span class="text-danger">*</span></label>
                  <select id="pm" class="form-select" formControlName="area" (change)="onArea()">
                    <option value="">Select industrial area</option>
                    @for (x of areas(); track $index) { <option [value]="x">{{ x }}</option> }
                  </select>
                </div>
                <div class="col-12 col-md-4">
                  <label class="form-label" for="pn">Plot number <span class="text-danger">*</span></label>
                  <select id="pn" class="form-select" formControlName="plotNumber" (change)="onPlot()">
                    <option value="">Select plot</option>
                    @for (x of midcPlots(); track $index) { <option [value]="x.plotNumber">{{ x.plotNumber }}</option> }
                  </select>
                </div>
                <div class="col-12">
                  @if (gisLink()) {
                    <a class="btn btn-outline-primary" [href]="gisLink()" target="_blank" rel="noopener noreferrer">Show location on GIS</a>
                  } @else {
                    <button type="button" class="btn btn-outline-secondary" disabled>Show location on GIS</button>
                    @if (plot.controls.plotNumber.value) { <div class="form-text">This plot has no GIS link.</div> }
                  }
                </div>
              }
              <div class="col-6 col-md-4">
                <label class="form-label" for="pa">Area (sq m)</label>
                <input id="pa" type="number" class="form-control" formControlName="areaSqm">
                @if (!manual() && plot.controls.plotNumber.value) {
                  <div class="form-text">{{ filledArea() ? 'Filled from MIDC data. You can edit it.' : 'No area on record for this plot. Enter it manually.' }}</div>
                }
              </div>
              <div class="col-6 col-md-4">
                <label class="form-label" for="pr">Rate / sq m (₹)</label>
                <input id="pr" type="number" class="form-control" formControlName="ratePerSqm">
                @if (!manual() && plot.controls.plotNumber.value) {
                  <div class="form-text">{{ filledRate() ? 'Filled from MIDC data. You can edit it.' : 'No rate on record for this plot. Enter it manually.' }}</div>
                }
              </div>
              <div class="col-12 col-md-4">
                <label class="form-label" for="pc">Category</label>
                <select id="pc" class="form-select" formControlName="category"><option>Industrial</option><option>Commercial</option></select>
              </div>
              <div class="col-12 col-md-6">
                <label class="form-label" for="ps">Status</label>
                <select id="ps" class="form-select" formControlName="status">
                  @for (s of statuses; track s) { <option [value]="s">{{ label(s) }}</option> }
                </select>
              </div>
              <div class="col-12 col-md-6 d-flex align-items-end">
                <div class="form-check mb-2">
                  <input id="pv" type="checkbox" class="form-check-input" formControlName="isOfficiallyVerified">
                  <label class="form-check-label" for="pv">Verified against official MIDC availability</label>
                </div>
              </div>
            </div>
            @if (error()) { <div class="alert alert-danger py-2 mt-3 mb-0" role="alert">{{ error() }}</div> }
            <button class="btn btn-primary px-4 mt-4" [disabled]="plot.invalid">Save plot</button>
          </div>
        </form>

    <div class="card shadow-sm">
      <div class="card-header py-3 fw-semibold">Plot search</div>
      <div class="card-body p-4">
        <div class="row g-3 align-items-end mb-3">
          <div class="col-6 col-md-4 col-xl-2">
            <label class="form-label" for="qm">MIDC</label>
            <select id="qm" class="form-select" [(ngModel)]="q.locationId">
              <option value="">All</option>
              @for (l of locs(); track l.id) { <option [value]="l.id">{{ l.name }}{{ l.phase ? ' - ' + l.phase : '' }}</option> }
            </select>
          </div>
          <div class="col-6 col-md-4 col-xl-2">
            <label class="form-label" for="qs">Status</label>
            <select id="qs" class="form-select" [(ngModel)]="q.status">
              <option value="">All</option>
              @for (s of statuses; track s) { <option [value]="s">{{ label(s) }}</option> }
            </select>
          </div>
          <div class="col-6 col-md-4 col-xl-2">
            <label class="form-label" for="qc">Category</label>
            <select id="qc" class="form-select" [(ngModel)]="q.category">
              <option value="">All</option><option>Industrial</option><option>Commercial</option>
            </select>
          </div>
          <div class="col-6 col-md-4 col-xl-2">
            <label class="form-label" for="qmin">Min area</label>
            <input id="qmin" type="number" class="form-control" [(ngModel)]="q.minArea" placeholder="0">
          </div>
          <div class="col-6 col-md-4 col-xl-2">
            <label class="form-label" for="qmax">Max area</label>
            <input id="qmax" type="number" class="form-control" [(ngModel)]="q.maxArea" placeholder="Any">
          </div>
          <div class="col-6 col-md-4 col-xl-2"><button class="btn btn-primary w-100" (click)="search()">Search</button></div>
        </div>
        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead><tr><th>MIDC</th><th>Plot</th><th>Category</th><th class="text-end">Area</th><th class="text-end">Rate</th><th class="text-end">Value</th><th>Status</th><th>Source</th><th>GIS</th></tr></thead>
            <tbody>
              @for (p of plots(); track p.id) {
                <tr>
                  <td>{{ p.location }}</td><td class="fw-medium">{{ p.plotNumber }}</td><td>{{ p.category }}</td>
                  <td class="text-end">{{ p.areaSqm | number }}</td>
                  <td class="text-end">₹{{ p.ratePerSqm | number }}</td>
                  <td class="text-end fw-semibold">₹{{ p.totalValue | number:'1.0-0' }}</td>
                  <td><span class="badge rounded-pill text-bg-primary">{{ label(p.status) }}</span></td>
                  <td><span class="badge rounded-pill" [class.text-bg-success]="p.isOfficiallyVerified" [class.text-bg-warning]="!p.isOfficiallyVerified">{{ p.isOfficiallyVerified ? 'MIDC verified' : 'Internal record' }}</span></td>
                  <td>@if (p.layoutUrl) { <a [href]="p.layoutUrl" target="_blank" rel="noopener noreferrer">View</a> } @else { <span class="text-muted">—</span> }</td>
                </tr>
              } @empty { <tr><td colspan="9" class="text-center text-muted py-4">No plots found.</td></tr> }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>`,
  styles: [`.form-control::placeholder { color: #9aa4b5; } th { white-space: nowrap; }`]
})
export class PlotsComponent implements OnInit {
  private api = inject(Api); private fb = inject(FormBuilder);
  statuses = PLOT_STATUSES; label = label;
  locs = signal<any[]>([]); plots = signal<any[]>([]); error = signal('');
  districts = signal<string[]>([]); areas = signal<string[]>([]); midcPlots = signal<any[]>([]);
  gisLink = signal('');
  filledArea = signal(false); filledRate = signal(false);
  manual = signal(false);
  q: any = { locationId: '', status: '', category: '', minArea: '', maxArea: '' };

  plot = this.fb.nonNullable.group({
    gisUrl: [''], district: ['', Validators.required], area: ['', Validators.required], plotNumber: ['', Validators.required],
    areaSqm: [0, Validators.min(1)], ratePerSqm: [0, Validators.min(1)], category: ['Industrial'],
    status: ['VerificationPending'], isOfficiallyVerified: [false]
  });

  ngOnInit() {
    this.loadDistricts(); this.loadLocs(); this.search();
  }

  loadDistricts() { this.api.get<string[]>('plot-options/districts').subscribe(d => this.districts.set(d)); }

  private clearAreaRate() {
    this.plot.patchValue({ areaSqm: 0, ratePerSqm: 0 });
    this.filledArea.set(false); this.filledRate.set(false);
  }

  setManual(on: boolean) {
    this.manual.set(on);
    this.plot.patchValue({ district: '', area: '', plotNumber: '', gisUrl: '' });
    this.clearAreaRate();
    this.areas.set([]); this.midcPlots.set([]); this.gisLink.set(''); this.error.set('');
  }

  // manual mode: suggest the areas of a district only when the typed name matches one
  onDistrictTyped() {
    const typed = this.plot.controls.district.value.trim().toLowerCase();
    const match = this.districts().find(d => d.toLowerCase() === typed);
    if (!match) { this.areas.set([]); return; }
    this.api.get<string[]>('plot-options/areas', { district: match }).subscribe(a => {
      if (this.plot.controls.district.value.trim().toLowerCase() === typed) this.areas.set(a);
    });
  }

  loadLocs() { this.api.get<any[]>('locations').subscribe(l => this.locs.set(l)); }
  search() { this.api.get<any[]>('plots', this.q).subscribe(p => this.plots.set(p)); }

  onDistrict() {
    this.plot.patchValue({ area: '', plotNumber: '' });
    this.clearAreaRate();
    this.areas.set([]); this.midcPlots.set([]); this.gisLink.set('');
    const district = this.plot.controls.district.value;
    if (!district) return;
    this.api.get<string[]>('plot-options/areas', { district }).subscribe(a => {
      if (this.plot.controls.district.value === district) this.areas.set(a);
    });
  }

  onArea() {
    this.plot.patchValue({ plotNumber: '' });
    this.clearAreaRate();
    this.midcPlots.set([]); this.gisLink.set('');
    const area = this.plot.controls.area.value;
    if (!area) return;
    this.api.get<any[]>('plot-options/plots', { area }).subscribe(p => {
      if (this.plot.controls.area.value === area) this.midcPlots.set(p);
    });
  }

  // picking a plot fills the GIS link, area and rate from the stored MIDC data
  onPlot() {
    const p = this.midcPlots().find(x => x.plotNumber === this.plot.controls.plotNumber.value);
    this.gisLink.set(p?.gisUrl || '');

    const area = Number(p?.areaSqm) || 0;
    const rate = Number(p?.ratePerSqm) || 0;
    this.plot.patchValue({ areaSqm: area, ratePerSqm: rate });
    this.filledArea.set(area > 0);
    this.filledRate.set(rate > 0);
  }

  // Find or create the MIDC location first, then save the plot against its id
  addPlot() {
    const { district, area, plotNumber, gisUrl, ...rest } = this.plot.getRawValue();
    const d = district.trim(), a = area.trim(), n = plotNumber.trim();
    if (!d || !a || !n) { this.error.set('District, industrial area and plot number are required.'); return; }

    // list mode saves the scraped GIS link; manual mode saves the pasted one
    const gis = this.manual() ? gisUrl.trim() : this.gisLink();
    if (this.manual() && gis && !/^https:\/\/gis\.midcindia\.org\/.*IACode=.*PropertyId=/i.test(gis)) {
      this.error.set('The GIS link should look like https://gis.midcindia.org/MIDCGISPortal/?IACode=...&PropertyId=...');
      return;
    }

    const location = { district: d, name: a, industrialArea: a, phase: n };
    const fail = (e: any) => this.error.set(e.error?.message ?? 'Could not save plot.');
    this.error.set('');
    this.api.post('locations', location).subscribe({
      next: (l: any) => this.api.post('plots', { ...rest, plotNumber: n, layoutUrl: gis || null, locationId: l.id }).subscribe({
        next: () => {
          this.plot.reset(); // back to the starting values
          this.filledArea.set(false); this.filledRate.set(false);
          this.areas.set([]); this.midcPlots.set([]); this.gisLink.set('');
          this.loadDistricts(); this.loadLocs(); this.search();
        },
        error: fail
      }),
      error: fail
    });
  }
}