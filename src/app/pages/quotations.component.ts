import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Api } from '../core/api.service';

interface ChannelResult { sent: boolean; error?: string | null; }
interface SendResponse { link: string; expiresAt: string; email?: ChannelResult | null; sms?: ChannelResult | null; }

@Component({
  selector: 'app-quotations', standalone: true, imports: [ReactiveFormsModule, FormsModule, DecimalPipe],
  template: `
  <div class="container-fluid py-3">
    <h1 class="h3 fw-bold mb-4">Quotations & payments</h1>

    <form class="card shadow-sm mb-4" [formGroup]="f" (ngSubmit)="create()">
      <div class="card-header py-3 fw-semibold">New quotation</div>
      <div class="card-body p-4">
        <div class="row g-3">
          <div class="col-12 col-md-6 col-xl-4">
            <label class="form-label" for="qc">Customer <span class="text-danger">*</span></label>
            <select id="qc" class="form-select" formControlName="customerId" (change)="onCustomer()">
              <option [ngValue]="null" disabled>Select customer</option>
              @for (c of customers(); track c.id) { <option [ngValue]="c.id">{{ c.companyName || c.contactPerson }}</option> }
            </select>
          </div>
          <div class="col-12 col-md-6 col-xl-4">
            <label class="form-label" for="qp">Plot</label>
            <select id="qp" class="form-select" formControlName="plotId" (change)="fillFromPlot()">
              <option [ngValue]="null">{{ f.controls.customerId.value ? 'Select plot' : 'Select customer first' }}</option>
              @for (p of plots(); track p.id) { <option [ngValue]="p.id">{{ p.location }} · {{ p.plotNumber }} · {{ p.category }}</option> }
            </select>
            @if (plotNote()) { <div class="form-text">{{ plotNote() }}</div> }
          </div>
          <div class="col-12 col-md-6 col-xl-4">
            <label class="form-label" for="qa">Area (sq m)</label>
            <input id="qa" type="number" class="form-control" formControlName="areaSqm">
          </div>
          <div class="col-12 col-md-6 col-xl-4">
            <label class="form-label" for="qm">MIDC rate / sq m</label>
            <input id="qm" type="number" class="form-control" formControlName="midcRate">
          </div>
          <div class="col-12 col-md-6 col-xl-4">
            <label class="form-label" for="qcr">Consultancy rate / sq m</label>
            <input id="qcr" type="number" class="form-control" formControlName="consultancyRate">
          </div>
          <div class="col-12 col-md-6 col-xl-4">
            <label class="form-label" for="qad">Advance received (₹)</label>
            <input id="qad" type="number" class="form-control" formControlName="advanceAmount">
          </div>
          <div class="col-12 col-md-6 col-xl-4">
            <label class="form-label" for="qv">Valid until</label>
            <input id="qv" type="date" class="form-control" formControlName="validUntil">
          </div>
          <div class="col-12 col-xl-8">
            <label class="form-label" for="qt">Payment terms</label>
            <input id="qt" class="form-control" formControlName="paymentTerms" placeholder="e.g. 50% advance, balance on allotment">
          </div>
        </div>

        <div class="row g-3 mt-2">
          <div class="col-6 col-lg-3"><div class="calc-box"><div class="calc-label">MIDC plot value</div><div class="calc-value">₹{{ calc().plot | number:'1.0-0' }}</div></div></div>
          <div class="col-6 col-lg-3"><div class="calc-box"><div class="calc-label">Consultancy fee</div><div class="calc-value">₹{{ calc().fee | number:'1.0-0' }}</div></div></div>
          <div class="col-6 col-lg-3"><div class="calc-box"><div class="calc-label">Total payable</div><div class="calc-value">₹{{ calc().total | number:'1.0-0' }}</div></div></div>
          <div class="col-6 col-lg-3"><div class="calc-box calc-balance"><div class="calc-label">Balance</div><div class="calc-value">₹{{ calc().balance | number:'1.0-0' }}</div></div></div>
        </div>

        @if (error()) { <div class="alert alert-danger mt-3 mb-0" role="alert">{{ error() }}</div> }

        <button class="btn btn-primary px-4 mt-4" [disabled]="f.invalid || saving()">
          @if (saving()) { <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Creating… }
          @else { Create quotation }
        </button>
      </div>
    </form>

    <div class="card shadow-sm">
      <div class="card-header py-3 fw-semibold">Quotations</div>
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0">
          <thead>
            <tr><th>No.</th><th>Date</th><th>Customer</th><th class="text-end">Total</th><th class="text-end">Received</th><th class="text-end">Outstanding</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            @for (q of rows(); track q.id) {
              <tr>
                <td class="fw-medium">{{ q.quotationNo }}</td>
                <td>{{ q.quotationDate.slice(0,10) }}</td>
                <td>{{ q.customer }}</td>
                <td class="text-end">₹{{ q.grandTotal | number:'1.0-0' }}</td>
                <td class="text-end">₹{{ q.paid + q.advanceAmount | number:'1.0-0' }}</td>
                <td class="text-end fw-semibold">₹{{ q.outstanding | number:'1.0-0' }}</td>
                <td>
                  <span class="badge rounded-pill" [class.text-bg-success]="q.paymentStatus==='Paid'"
                        [class.text-bg-warning]="q.paymentStatus==='Partial'" [class.text-bg-danger]="q.paymentStatus==='Unpaid'">{{ q.paymentStatus }}</span>
                </td>
                <td class="text-end text-nowrap">
                  <button class="btn btn-sm btn-outline-secondary me-1" (click)="pdf(q)">PDF</button>
                  <button class="btn btn-sm btn-outline-secondary me-1" (click)="downloadMou(q.customerId, q.id, true)">MOU</button>
                  <button class="btn btn-sm btn-outline-success me-1" (click)="openSend(q)"><i class="bi bi-send me-1"></i>Send MOU</button>
                  @if (q.outstanding > 0) { <button class="btn btn-sm btn-outline-primary" (click)="pay(q)">Add payment</button> }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="8" class="text-center text-muted py-4">No quotations yet.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  </div>

  @if (sendFor(); as q) {
    <div class="overlay" (click)="closeSend()"></div>
    <div class="send-dialog card shadow" role="dialog" aria-modal="true" aria-label="Send MOU">
      <div class="card-header py-3 d-flex justify-content-between align-items-center">
        <span class="fw-semibold">Send MOU to {{ q.customer }}</span>
        <button type="button" class="btn-close" aria-label="Close" (click)="closeSend()"></button>
      </div>
      <div class="card-body">
        <p class="text-muted small mb-3">The customer gets a link to download the MOU PDF (valid for {{ validDays }} days).</p>
        <div class="form-check mb-2">
          <input id="sm-email" class="form-check-input" type="checkbox" [(ngModel)]="viaEmail" [disabled]="sending()">
          <label class="form-check-label" for="sm-email">Email <span class="text-muted">· {{ custOf(q)?.email || 'no email on file' }}</span></label>
        </div>
        <div class="form-check mb-3">
          <input id="sm-sms" class="form-check-input" type="checkbox" [(ngModel)]="viaSms" [disabled]="sending()">
          <label class="form-check-label" for="sm-sms">SMS <span class="text-muted">· {{ custOf(q)?.mobile || 'no mobile on file' }}</span></label>
        </div>
        @if (sendResult(); as r) {
          <div class="mb-2">
            @if (r.email) {
              <div class="alert py-2 mb-2" [class.alert-success]="r.email.sent" [class.alert-danger]="!r.email.sent" role="alert">
                Email: {{ r.email.sent ? 'sent' : 'failed - ' + (r.email.error || 'unknown error') }}
              </div>
            }
            @if (r.sms) {
              <div class="alert py-2 mb-2" [class.alert-success]="r.sms.sent" [class.alert-danger]="!r.sms.sent" role="alert">
                SMS: {{ r.sms.sent ? 'sent' : 'failed - ' + (r.sms.error || 'unknown error') }}
              </div>
            }
            <div class="small text-muted text-break">Link: {{ r.link }}</div>
          </div>
        }
        @if (sendError()) { <div class="alert alert-danger py-2" role="alert">{{ sendError() }}</div> }
        <div class="d-flex gap-2 mt-3">
          <button class="btn btn-success px-4" [disabled]="sending() || (!viaEmail && !viaSms)" (click)="send(q)">
            @if (sending()) { <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Sending… }
            @else { {{ sendResult() ? 'Send again' : 'Send' }} }
          </button>
          <button class="btn btn-outline-secondary" (click)="closeSend()">Close</button>
        </div>
      </div>
    </div>
  }`,
  styles: [`
    .form-control::placeholder { color: #9aa4b5; }
    th { white-space: nowrap; }
    .calc-box { background: #e8effc; border: 1px solid #d3e0f8; border-radius: 10px; padding: 12px 16px; height: 100%; }
    .calc-label { font-size: 12px; color: #667085; }
    .calc-value { font-size: 1.15rem; font-weight: 700; color: #0f2a5c; }
    .calc-balance { background: #e6f6ee; border-color: #c9ebd8; }
    .calc-balance .calc-value { color: #1b7f4b; }
    .overlay { position: fixed; inset: 0; background: rgba(0,0,0,.45); z-index: 1050; }
    .send-dialog { position: fixed; z-index: 1055; top: 50%; left: 50%; transform: translate(-50%, -50%);
                   width: min(480px, calc(100vw - 24px)); max-height: calc(100vh - 24px); overflow-y: auto; }
  `]
})
export class QuotationsComponent implements OnInit {
  private api = inject(Api);
  private fb = inject(FormBuilder);

  customers = signal<any[]>([]);
  plots = signal<any[]>([]);
  plotNote = signal('');
  rows = signal<any[]>([]);
  error = signal('');
  saving = signal(false);

  sendFor = signal<any | null>(null);
  sending = signal(false);
  sendResult = signal<SendResponse | null>(null);
  sendError = signal('');
  viaEmail = true;
  viaSms = false;            // turn on once SMS is set up on the server
  readonly validDays = 7;

  private readonly defaults = {
    customerId: null as number | null, plotId: null as number | null, areaSqm: 0,
    midcRate: 0, consultancyRate: 0, advanceAmount: 0, validUntil: '', paymentTerms: ''
  };

  f = this.fb.group({
    customerId: [this.defaults.customerId, Validators.required],
    plotId: [this.defaults.plotId],
    areaSqm: [this.defaults.areaSqm, Validators.min(1)],
    midcRate: [this.defaults.midcRate],
    consultancyRate: [this.defaults.consultancyRate],
    advanceAmount: [this.defaults.advanceAmount],
    validUntil: [this.defaults.validUntil],
    paymentTerms: [this.defaults.paymentTerms]
  });

  ngOnInit() {
    this.api.get<any>('customers', { pageSize: 100 }).subscribe(r => this.customers.set(r.items));
    this.load();
  }

  // only the selected customer's quotations, or all when none is selected
  load() {
    const customerId = this.f.controls.customerId.value;
    this.api.get<any[]>('quotations', customerId ? { customerId } : {}).subscribe(r => {
      if (this.f.controls.customerId.value === customerId) this.rows.set(r);
    });
  }

  onCustomer() {
    const customerId = this.f.controls.customerId.value;
    this.f.patchValue({ plotId: null, areaSqm: 0, midcRate: 0, consultancyRate: 0, advanceAmount: 0, validUntil: '', paymentTerms: '' });
    this.plots.set([]); this.plotNote.set(''); this.error.set(''); this.rows.set([]);
    this.load();
    if (!customerId) return;

    this.api.get<any[]>(`quotations/customer-plots/${customerId}`).subscribe({
      next: p => {
        if (this.f.controls.customerId.value !== customerId) return; // late reply
        this.plots.set(p);
        if (!p.length) this.plotNote.set('No plot is linked to this customer.');
        if (p.length === 1) {
          this.f.patchValue({ plotId: p[0].id });
          this.fillFromPlot();
        }
      },
      error: () => this.plotNote.set('Could not load this customer\u2019s plots.')
    });
  }

  fillFromPlot() {
    const p = this.plots().find(x => x.id === this.f.value.plotId);
    this.f.patchValue({ areaSqm: p?.areaSqm ?? 0, midcRate: p?.ratePerSqm ?? 0 });
  }

  // mirrors the server-side formulas (server is the source of truth)
  calc() {
    const v = this.f.getRawValue();
    const area = +(v.areaSqm ?? 0);
    const fee = area * +(v.consultancyRate ?? 0);
    return { plot: area * +(v.midcRate ?? 0), fee, total: fee, balance: fee - +(v.advanceAmount ?? 0) };
  }

  create() {
    if (this.f.invalid || this.saving()) return;
    const v = this.f.getRawValue();
    this.saving.set(true);
    this.api.post<any>('quotations', { ...v, validUntil: v.validUntil || null }).subscribe({
      next: q => {
        this.saving.set(false);
        this.error.set('');
        this.f.reset(this.defaults);
        this.plots.set([]); this.plotNote.set('');
        this.load();
        this.downloadMou(v.customerId!, q?.id);
      },
      error: e => {
        this.saving.set(false);
        this.error.set(e.error?.message ?? 'Could not create quotation.');
      }
    });
  }

  custOf(q: any) { return this.customers().find(c => c.id === q.customerId); }

  openSend(q: any) {
    this.sendFor.set(q);
    this.sendResult.set(null);
    this.sendError.set('');
    const c = this.custOf(q);
    this.viaEmail = c ? !!c.email : true;
  }

  closeSend() { if (!this.sending()) this.sendFor.set(null); }

  send(q: any) {
    if (this.sending() || (!this.viaEmail && !this.viaSms)) return;
    this.sending.set(true); this.sendError.set(''); this.sendResult.set(null);
    this.api.post<SendResponse>(`customers/${q.customerId}/send-mou`,
      { quotationId: q.id, email: this.viaEmail, sms: this.viaSms, validDays: this.validDays }).subscribe({
      next: r => { this.sending.set(false); this.sendResult.set(r); },
      error: e => { this.sending.set(false); this.sendError.set(e.error?.message ?? 'Could not send. Please try again.'); }
    });
  }

  downloadMou(customerId: number, quotationId?: number, fromClick = false) {
    if (!customerId) return;
    const cust = this.customers().find(c => c.id === customerId);
    const name = (cust?.companyName || cust?.contactPerson || 'Customer').replace(/[^\w\- ]/g, '').trim().replace(/\s+/g, '_');
    this.openPdf(`whatsapp/download-customer-mou/${customerId}`, `MOU_${name}.pdf`, fromClick, { quotationId });
  }

  pdf(q: any) { this.openPdf(`quotations/${q.id}/pdf`, `${q.quotationNo}.pdf`, true); }

  // opens the PDF in a new tab; falls back to a download link if the popup is blocked
  private openPdf(path: string, filename: string, fromClick = false, params?: Record<string, any>) {
    const tab = fromClick ? window.open('', '_blank') : null;
    if (tab) tab.document.write('<p style="font-family:sans-serif">Preparing PDF…</p>');

    this.api.blob(path, params).subscribe({
      next: blob => {
        if (blob.type && !blob.type.includes('pdf')) {
          tab?.close();
          blob.text().then(t => alert('Server did not return a PDF:\n' + t.slice(0, 300)));
          return;
        }
        const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
        if (tab) {
          tab.location.href = url;
        } else if (!window.open(url, '_blank')) {
          const a = document.createElement('a');
          a.href = url; a.download = filename;
          document.body.appendChild(a); a.click(); a.remove();
        }
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
      error: async e => {
        tab?.close();
        const msg = e.error instanceof Blob ? await e.error.text() : (e.message ?? 'Unknown error');
        alert('Could not get the PDF: ' + msg.slice(0, 300));
      }
    });
  }

  pay(q: any) {
    const amount = +(prompt(`Amount received (outstanding ₹${Math.round(q.outstanding)})`) ?? 0);
    if (!amount) return;
    const mode = prompt('Payment mode (Cash / UPI / NEFT / Cheque)', 'UPI') ?? 'UPI';
    this.api.post(`quotations/${q.id}/payments`, { paymentDate: new Date().toISOString().slice(0, 10), amount, mode, reference: '' })
      .subscribe({ next: () => this.load(), error: e => alert(e.error?.message ?? 'Could not record payment.') });
  }
}