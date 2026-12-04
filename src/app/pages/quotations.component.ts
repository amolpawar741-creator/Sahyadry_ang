import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Api } from '../core/api.service';

// Base URL of the API (same one your Api service uses)
const API_BASE = 'http://sahyadriapi.runasp.net/api';

@Component({
  selector: 'app-quotations', standalone: true, imports: [ReactiveFormsModule, DecimalPipe],
  template: `
  <h1>Quotations & payments</h1>
  <form class="card" [formGroup]="f" (ngSubmit)="create()"><h2>New quotation</h2><div class="form">
    <div><label>Customer</label><select formControlName="customerId">@for (c of customers(); track c.id) { <option [ngValue]="c.id">{{ c.companyName }}</option> }</select></div>
    <div><label>Plot</label><select formControlName="plotId" (change)="fillFromPlot()"><option [ngValue]="null">— none —</option>
      @for (p of plots(); track p.id) { <option [ngValue]="p.id">{{ p.location }} · {{ p.plotNumber }}</option> }</select></div>
    <div><label>Area (sq m)</label><input type="number" formControlName="areaSqm"></div>
    <div><label>MIDC rate / sq m</label><input type="number" formControlName="midcRate"></div>
    <div><label>Consultancy rate / sq m</label><input type="number" formControlName="consultancyRate"></div>
    <div><label>Advance received (₹)</label><input type="number" formControlName="advanceAmount"></div>
    <div><label>Valid until</label><input type="date" formControlName="validUntil"></div>
    <div class="full"><label>Payment terms</label><input formControlName="paymentTerms"></div></div>
    <div class="card" style="background:var(--blue-soft);margin:12px 0 0">
      MIDC plot value: <b>₹{{ calc().plot | number:'1.0-0' }}</b> · Consultancy fee: <b>₹{{ calc().fee | number:'1.0-0' }}</b> ·
      Total payable: <b>₹{{ calc().total | number:'1.0-0' }}</b> ·
      Balance: <b>₹{{ calc().balance | number:'1.0-0' }}</b></div>
    @if (error()) { <div class="err" role="alert">{{ error() }}</div> }
    <button class="btn" style="margin-top:12px" [disabled]="f.invalid || saving()">{{ saving() ? 'Creating…' : 'Create quotation' }}</button></form>
  <div class="card scroll"><h2>Quotations</h2><table><thead><tr><th>No.</th><th>Date</th><th>Customer</th><th>Total</th><th>Received</th><th>Outstanding</th><th>Status</th><th></th></tr></thead><tbody>
    @for (q of rows(); track q.id) {
      <tr><td>{{ q.quotationNo }}</td><td>{{ q.quotationDate.slice(0,10) }}</td><td>{{ q.customer }}</td><td>₹{{ q.grandTotal | number:'1.0-0' }}</td>
        <td>₹{{ q.paid + q.advanceAmount | number:'1.0-0' }}</td><td>₹{{ q.outstanding | number:'1.0-0' }}</td>
        <td><span class="tag" [class.green]="q.paymentStatus==='Paid'" [class.amber]="q.paymentStatus==='Partial'" [class.red]="q.paymentStatus==='Unpaid'">{{ q.paymentStatus }}</span></td>
        <td><button class="btn ghost" style="padding:2px 8px" (click)="pdf(q)">PDF</button>
          <button class="btn ghost" style="padding:2px 8px" (click)="downloadMou(q.customerId, q.id, true)">MOU</button>
          @if (q.outstanding > 0) { <button class="btn ghost" style="padding:2px 8px" (click)="pay(q)">Add payment</button> }</td></tr>
    } @empty { <tr><td colspan="8" class="muted">No quotations yet.</td></tr> }</tbody></table></div>`
})
export class QuotationsComponent implements OnInit {
  private api = inject(Api);
  private http = inject(HttpClient);
  private fb = inject(FormBuilder);

  customers = signal<any[]>([]);
  plots = signal<any[]>([]);
  rows = signal<any[]>([]);
  error = signal('');
  saving = signal(false);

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
    this.api.get<any[]>('plots').subscribe(p => this.plots.set(p));
    this.load();
  }

  load() { this.api.get<any[]>('quotations').subscribe(r => this.rows.set(r)); }

  fillFromPlot() {
    const p = this.plots().find(x => x.id === this.f.value.plotId);
    if (p) this.f.patchValue({ areaSqm: p.areaSqm, midcRate: p.ratePerSqm });
  }

  // mirrors the server-side formulas (server is the source of truth)
  calc() {
    const v = this.f.getRawValue();
    const area = +(v.areaSqm ?? 0);
    const fee = area * +(v.consultancyRate ?? 0);
    const total = fee;
    return { plot: area * +(v.midcRate ?? 0), fee, total, balance: total - +(v.advanceAmount ?? 0) };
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
        this.load();
        this.downloadMou(v.customerId!, q?.id);   // q.id = the quotation just created
      },
      error: e => {
        this.saving.set(false);
        this.error.set(e.error?.message ?? 'Could not create quotation.');
      }
    });
  }

  downloadMou(customerId: number, quotationId?: number, fromClick = false) {
    if (!customerId) return;
    const cust = this.customers().find(c => c.id === customerId);
    const name = (cust?.companyName || cust?.contactPerson || 'Customer')
      .replace(/[^\w\- ]/g, '').trim().replace(/\s+/g, '_');

    const path = `whatsapp/download-customer-mou/${customerId}` +
                 (quotationId ? `?quotationId=${quotationId}` : '');
    this.openPdf(path, `MOU_${name}.pdf`, fromClick);
  }

  pdf(q: any) { this.openPdf(`quotations/${q.id}/pdf`, `${q.quotationNo}.pdf`, true); }

  /**
   * Works on plain HTTP: opens the PDF in a new tab (Chrome's viewer) instead of
   * a blocked .crdownload. If the popup is blocked, falls back to a download link.
   * fromClick = true opens the tab immediately inside the click so it isn't blocked.
   */
  private openPdf(path: string, filename: string, fromClick = false) {
    const tab = fromClick ? window.open('', '_blank') : null;
    if (tab) tab.document.write('<p style="font-family:sans-serif">Preparing PDF…</p>');

    this.http.get(`${API_BASE}/${path}`, { responseType: 'blob' }).subscribe({
      next: blob => {
        if (blob.type && !blob.type.includes('pdf')) {          // server sent an error, not a PDF
          tab?.close();
          blob.text().then(t => alert('Server did not return a PDF:\n' + t.slice(0, 300)));
          return;
        }
        const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
        if (tab) {
          tab.location.href = url;
        } else {
          const w = window.open(url, '_blank');
          if (!w) {                                              // popup blocked -> download link
            const a = document.createElement('a');
            a.href = url; a.download = filename;
            document.body.appendChild(a); a.click(); a.remove();
          }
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