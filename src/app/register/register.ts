import { Component } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth';

@Component({
  selector: 'app-register',
  imports: [FormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class Register {
  model = {
    nickname: '',
    email: '',
    password: '',
  };

  errorMessage = '';

  constructor(
    private auth: AuthService,
    private router: Router,
  ) {}

  onSubmit(form: NgForm): void {
    if (form.invalid) {
      return;
    }

    this.errorMessage = '';

    this.auth.register(this.model).subscribe({
      next: () => {
        this.model = { nickname: '', email: '', password: '' };
        this.router.navigate(['/login']);
      },
      error: (err) => {
        this.errorMessage = err.error?.message ?? 'Ошибка регистрации';
      },
    });
  }
}
