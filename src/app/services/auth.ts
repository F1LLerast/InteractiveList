import {api, hosted} from './endpoints';
import { Injectable, computed, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

export interface User {
  id: string;
  nickname: string;
  email: string;
}

export interface RegisterData {
  nickname: string;
  email: string;
  password: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = api;
  private _currentUser = signal<User | null>(null);

  readonly currentUser = this._currentUser.asReadonly();
  readonly isLoggedIn = computed(() => this._currentUser() !== null);

  constructor(private http: HttpClient) {
    const raw = localStorage.getItem('user');
    if (raw) {
      try {
        this._currentUser.set(JSON.parse(raw) as User);
      } catch {
        localStorage.removeItem('user');
      }
    }
  }

  register(data: RegisterData): Observable<User> {
    return this.http.post<User>(`${this.api}/users/register`, data);
  }

  login(data: { email: string; password: string }): Observable<User> {
    return this.http
      .post<User>(`${this.api}/users/login`, data)
      .pipe(tap((user) => this.setUser(user)));
  }

  setUser(user: User): void {
    this._currentUser.set(user);
    localStorage.setItem('user', JSON.stringify(user));
  }

  logout(): void {
    if (hosted) this.http.post('/api/users/logout', {}).subscribe({error: () => {}});
    this._currentUser.set(null);
    localStorage.removeItem('user');
  }
}
