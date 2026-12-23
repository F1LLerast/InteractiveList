import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { routes } from './app.routes';
import { AuthService } from './services/auth';
import { App } from './app';

it('switches layouts and guards both character routes', async () => {
  TestBed.configureTestingModule({
    providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(App);
  const auth = TestBed.inject(AuthService);
  const router = TestBed.inject(Router);
  const http = TestBed.inject(HttpTestingController);
  const page = fixture.nativeElement as HTMLElement;
  auth.logout();
  fixture.detectChanges();
  for (const url of ['/main', '/character/1', '/tavern']) {
    await router.navigateByUrl(url);
    fixture.detectChanges();
    expect(router.url).toBe('/login');
    expect(page.querySelector('app-auth-layout form')).toBeTruthy();
    expect(page.querySelector('app-header')).toBeNull();
  }
  await router.navigateByUrl('/register');
  fixture.detectChanges();
  expect(page.querySelector('app-auth-layout app-register')).toBeTruthy();
  auth.setUser({ id: 'u1', nickname: 'Test', email: 'test@example.org' });
  await router.navigateByUrl('/main');
  fixture.detectChanges();
  http.expectOne(req => req.params.get('userId') === 'u1').flush([]);
  expect(page.querySelectorAll('app-main-layout app-header').length).toBe(1);
  await router.navigateByUrl('/character/1');
  fixture.detectChanges();
  http.expectOne('http://localhost:3001/characters/1').flush({userId:'other'});
  await fixture.whenStable();
  expect(router.url).toBe('/main');
  http.expectOne(req => req.params.get('userId') === 'u1').flush([]);
  expect(page.querySelector('app-main-layout header')).toBeTruthy();
  expect(page.querySelector('app-footer')?.textContent).toContain('Литвиновичем А.С.');
  await router.navigateByUrl('/tavern');
  fixture.detectChanges();
  http.expectOne('http://localhost:3000/tavern').flush([
    { id: 'a', name: 'Лира', author: 'Иван', userId: 'other', abilities: { str: 14 } },
    { id: 'b', name: 'Бор', author: 'Тест', userId: 'u1' },
  ]);
  fixture.detectChanges();
  expect(page.querySelectorAll('article').length).toBe(2);
  page.querySelector<HTMLButtonElement>('.author')!.click();
  fixture.detectChanges();
  expect(page.querySelectorAll('article').length).toBe(1);
  expect(page.querySelector('article a')).toBeNull();
  const dialog = page.querySelector('dialog')!;
  dialog.showModal = () => { dialog.open = true; };
  page.querySelector<HTMLButtonElement>('.actions button')!.click();
  fixture.detectChanges();
  expect(dialog.textContent).toContain('Лира');
  expect(dialog.textContent).toContain('14');
  expect(dialog.querySelector('input, textarea, select')).toBeNull();
  auth.logout();
  http.verify();
});
