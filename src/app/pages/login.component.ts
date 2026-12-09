import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth } from '../core/auth.service';

export type LoginRole = 'admin' | 'agent';

@Component({
  selector: 'app-login', standalone: true, imports: [ReactiveFormsModule],
  template: `
  <div class="login-page">

    <!-- Brand panel (hidden on small screens) -->
    <div class="brand-panel d-none d-lg-flex">
      <div class="brand-top">
        <span class="brand-logo">S</span>
        <span class="brand-name">SHAYDRE CRM</span>
      </div>
      <div>
        <h2 class="fw-bold mb-3">Manage your MIDC business in one place</h2>
        <p class="brand-text mb-4">Customers, follow-ups, plots, quotations and payments, all organised for your team.</p>
        <ul class="list-unstyled brand-text mb-0">
          <li class="mb-2"><i class="bi bi-check-circle-fill me-2"></i>Track every enquiry and follow-up</li>
          <li class="mb-2"><i class="bi bi-check-circle-fill me-2"></i>Match customers to available plots</li>
          <li><i class="bi bi-check-circle-fill me-2"></i>Quotations, MOU and payments in one click</li>
        </ul>
      </div>
      <div class="brand-foot">© SHAYDRE CRM</div>
    </div>

    <!-- Form panel -->
    <div class="form-panel">
      <form class="login-box" [formGroup]="f" (ngSubmit)="go()">
        <div class="d-lg-none text-center mb-4">
          <span class="brand-logo mx-auto mb-2">S</span>
          <div class="fw-bold">SHAYDRE CRM</div>
        </div>

        <h1 class="h3 fw-bold mb-1">Welcome back</h1>
        <p class="text-muted mb-3">{{ role() === 'admin' ? 'Admin sign in' : 'Agent sign in' }}</p>

        <!-- Admin / Agent switch -->
        <div class="role-switch mb-4" role="tablist" aria-label="Sign in as">
          <button type="button" role="tab" class="role-btn" [class.active]="role() === 'admin'"
                  [attr.aria-selected]="role() === 'admin'" (click)="setRole('admin')">
            <i class="bi bi-shield-lock me-1"></i>Admin
          </button>
          <button type="button" role="tab" class="role-btn" [class.active]="role() === 'agent'"
                  [attr.aria-selected]="role() === 'agent'" (click)="setRole('agent')">
            <i class="bi bi-person-badge me-1"></i>Agent
          </button>
          <span class="role-pill" [class.right]="role() === 'agent'"></span>
        </div>

        <div class="mb-3">
          <label for="u" class="form-label">{{ role() === 'admin' ? 'Username' : 'Agent code or mobile' }}</label>
          <div class="input-group">
            <span class="input-group-text">
              <i class="bi" [class.bi-person]="role() === 'admin'" [class.bi-person-badge]="role() === 'agent'"></i>
            </span>
            <input id="u" class="form-control" formControlName="username"
                   [placeholder]="role() === 'admin' ? 'Enter username' : 'Enter agent code or mobile number'"
                   autocomplete="username">
          </div>
        </div>

        <div class="mb-3">
          <label for="p" class="form-label">Password</label>
          <div class="input-group">
            <span class="input-group-text"><i class="bi bi-lock"></i></span>
            <input id="p" class="form-control" formControlName="password"
                   [type]="showPw() ? 'text' : 'password'"
                   placeholder="Enter password" autocomplete="current-password">
            <button type="button" class="btn btn-outline-secondary"
                    (click)="showPw.set(!showPw())" [attr.aria-label]="showPw() ? 'Hide password' : 'Show password'">
              <i class="bi" [class.bi-eye]="!showPw()" [class.bi-eye-slash]="showPw()"></i>
            </button>
          </div>
        </div>

        @if (error()) {
          <div class="alert alert-danger py-2" role="alert">{{ error() }}</div>
        }

        <button class="btn btn-primary btn-lg w-100 mt-2" [disabled]="f.invalid || busy()">
          @if (busy()) {
            <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Signing in…
          } @else {
            Sign in as {{ role() === 'admin' ? 'Admin' : 'Agent' }}
          }
        </button>
      </form>
    </div>
  </div>`,
  styles: [`
    .login-page { min-height: 100vh; display: grid; grid-template-columns: 1fr; }
    @media (min-width: 992px) { .login-page { grid-template-columns: 1.1fr 1fr; } }

    .brand-panel { background: linear-gradient(160deg, #0f2a5c, #0a1e44 70%); color: #fff;
                   flex-direction: column; justify-content: space-between; padding: 48px; }
    .brand-top { display: flex; align-items: center; gap: 10px; }
    .brand-logo { width: 38px; height: 38px; border-radius: 10px; background: #1f5fd6; color: #fff;
                  display: grid; place-items: center; font-weight: 700; font-size: 1.1rem; }
    .brand-name { font-weight: 700; letter-spacing: .5px; font-size: 18px; }
    .brand-text { color: #c9d6f2; }
    .brand-text i { color: #5b9bff; }
    .brand-foot { color: #7f93b8; font-size: 12px; }

    .form-panel { display: flex; align-items: center; justify-content: center; padding: 24px; background: #f3f5f8; }
    .login-box { width: 100%; max-width: 400px; background: #fff; border: 1px solid #dfe4ec;
                 border-radius: 14px; padding: 32px; box-shadow: 0 8px 24px rgba(15,42,92,.08); }

    .input-group-text { background: #f1f3f6; color: #667085; }
    .form-control, .btn-outline-secondary { background-color: #fff; }
    .form-control::placeholder { color: #9aa4b5; }

    /* Admin / Agent sliding switch */
    .role-switch { position: relative; display: grid; grid-template-columns: 1fr 1fr; padding: 4px;
                   background: #eef1f6; border-radius: 10px; }
    .role-btn { position: relative; z-index: 1; border: 0; background: transparent; padding: 9px 0;
                font-weight: 600; font-size: 14px; color: #667085; border-radius: 8px; cursor: pointer;
                transition: color .2s; }
    .role-btn.active { color: #0f2a5c; }
    .role-btn:focus-visible { outline: 2px solid #1f5fd6; outline-offset: 2px; }
    .role-pill { position: absolute; top: 4px; bottom: 4px; left: 4px; width: calc(50% - 4px);
                 background: #fff; border-radius: 8px; box-shadow: 0 1px 4px rgba(15,42,92,.15);
                 transition: transform .25s ease; }
    .role-pill.right { transform: translateX(100%); }
    @media (prefers-reduced-motion: reduce) { .role-pill, .role-btn { transition: none; } }
  `]
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(Auth);
  private router = inject(Router);

  f = this.fb.nonNullable.group({ username: ['', Validators.required], password: ['', Validators.required] });
  error = signal('');
  busy = signal(false);
  showPw = signal(false);
  role = signal<LoginRole>('admin');

  setRole(r: LoginRole) {
    if (this.role() === r) return;
    this.role.set(r);
    this.error.set('');
    this.f.reset({ username: '', password: '' });
    this.showPw.set(false);
  }

  go() {
    if (this.f.invalid || this.busy()) return;
    this.busy.set(true); this.error.set('');
    const { username, password } = this.f.getRawValue();

    // NOTE: Auth.login must accept the role as a 3rd argument (see notes)
    this.auth.login(username, password, this.role()).subscribe({
      next: () => this.router.navigate([this.auth.isAgent() ? '/customers' : '/dashboard']),
      error: e => {
        this.error.set(e.error?.message ?? 'Could not sign in. Check the API is running.');
        this.busy.set(false);
      }
    });
  }
}