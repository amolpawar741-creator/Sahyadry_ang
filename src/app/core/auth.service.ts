import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { API_URL } from './env';

export type LoginRole = 'admin' | 'agent';

interface LoginResponse {
  token: string;
  fullName: string;
  expiresAt: string;
  role?: string;       // "Admin" | "Agent"  (returned by the API)
  agentId?: number;    // only for agents
}

@Injectable({ providedIn: 'root' })
export class Auth {
  private http = inject(HttpClient); private router = inject(Router);
  private timer?: any;

  token = signal<string | null>(sessionStorage.getItem('token'));   // sessionStorage: cleared when the tab closes
  name = signal<string>(sessionStorage.getItem('name') ?? '');
  role = signal<string>(sessionStorage.getItem('role') ?? 'Admin');
  agentId = signal<number | null>(
    sessionStorage.getItem('agentId') ? +sessionStorage.getItem('agentId')! : null);

  isAgent = computed(() => this.role() === 'Agent');
  isAdmin = computed(() => this.role() !== 'Agent');

  constructor() {
    // after a page refresh, restart the session-timeout timer from the stored expiry
    const exp = sessionStorage.getItem('expiresAt');
    if (this.token() && exp) this.startTimer(exp);
  }

  login(username: string, password: string, role: LoginRole = 'admin') {
    const path = role === 'agent' ? 'auth/agent-login' : 'auth/login';
    return this.http.post<LoginResponse>(`${API_URL}/${path}`, { username, password })
      .pipe(tap(r => {
        const userRole = r.role ?? (role === 'agent' ? 'Agent' : 'Admin');
        sessionStorage.setItem('token', r.token);
        sessionStorage.setItem('name', r.fullName);
        sessionStorage.setItem('role', userRole);
        sessionStorage.setItem('expiresAt', r.expiresAt);
        if (r.agentId != null) sessionStorage.setItem('agentId', String(r.agentId));
        else sessionStorage.removeItem('agentId');

        this.token.set(r.token); this.name.set(r.fullName);
        this.role.set(userRole); this.agentId.set(r.agentId ?? null);

        this.startTimer(r.expiresAt);
      }));
  }

  logout() {
    clearTimeout(this.timer);
    sessionStorage.clear();
    this.token.set(null); this.name.set(''); this.role.set('Admin'); this.agentId.set(null);
    this.router.navigate(['/login']);
  }

  // session timeout: log out when the token expires
  private startTimer(expiresAt: string) {
    clearTimeout(this.timer);
    const ms = new Date(expiresAt).getTime() - Date.now();
    if (ms <= 0) { this.logout(); return; }
    // setTimeout cannot handle delays above ~24.8 days
    this.timer = setTimeout(() => this.logout(), Math.min(ms, 2_147_000_000));
  }
}