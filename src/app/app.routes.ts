import { Tavern } from './tavern/tavern';
import { Routes } from '@angular/router';
import { Auth } from './auth/auth'
import { Register } from './register/register'
import { MainPage } from './main-page/main-page';
import { CharacterSheet } from './character-sheet/character-sheet';
import { authGuardGuard } from './guards/auth-guard-guard';
import { AuthLayout } from './layouts/auth-layout';
import { MainLayout } from './layouts/main-layout';

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  {
    path: '',
    component: AuthLayout,
    children: [
      { path: 'login', component: Auth },
      { path: 'register', component: Register },
    ],
  },
  {
    path: '',
    component: MainLayout,
    canActivateChild: [authGuardGuard],
    children: [
      { path: 'tavern', component: Tavern },
      { path: 'main', component: MainPage },
      { path: 'character/:id', component: CharacterSheet },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
