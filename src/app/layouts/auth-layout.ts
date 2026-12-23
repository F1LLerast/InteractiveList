import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet],
  template: '<main class="auth-card"><router-outlet /></main>',
  styleUrl: './auth-layout.css',
})
export class AuthLayout {}
