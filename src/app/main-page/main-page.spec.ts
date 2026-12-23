import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { MainPage } from './main-page';
import { AuthService } from '../services/auth';

it('validates, cancels and retries creation without duplicate cards', async () => {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });
  const auth = TestBed.inject(AuthService);
  auth.setUser({ id: 'u1', nickname: 'Test', email: 'test@example.org' });
  const fixture = TestBed.createComponent(MainPage);
  const http = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  http.expectOne(req => req.method === 'GET').flush([]);
  await fixture.whenStable();
  const page = fixture.nativeElement as HTMLElement;
  const dialog = page.querySelector('dialog')!;
  // jsdom lacks the native dialog methods.
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; };
  const submit = dialog.querySelector<HTMLButtonElement>('[type=submit]')!;
  const open = page.querySelector<HTMLButtonElement>('.btn-create')!;
  const fill = (name: string, value: string) => {
    const input = dialog.querySelector<HTMLInputElement>('[name=' + name + ']')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  open.click();
  await fixture.whenStable();
  fill('name', '   ');
  await fixture.whenStable();
  expect(submit.disabled).toBe(true);
  dialog.querySelector<HTMLButtonElement>('[type=button]')!.click();
  expect(dialog.open).toBe(false);
  http.verify();
  open.click();
  await fixture.whenStable();
  fill('name', '  Лира  ');
  fill('race', 'Эльф');
  fill('charClass', 'Бард');
  await fixture.whenStable();
  submit.click();
  const url = 'http://localhost:3001/characters';
  http.expectOne(url).flush({}, { status: 500, statusText: 'Error' });
  await fixture.whenStable();
  expect(dialog.open).toBe(true);
  expect(dialog.querySelector('[role=alert]')).toBeTruthy();
  submit.click();
  submit.click();
  const request = http.expectOne(url);
  expect(request.request.method).toBe('POST');
  expect(request.request.body).toMatchObject({
    name: 'Лира', race: 'Эльф', charClass: 'Бард', userId: 'u1', level: 1,
  });
  request.flush({ ...request.request.body, id: '1' });
  await fixture.whenStable();
  expect(dialog.open).toBe(false);
  expect(page.querySelector('.character-card')?.textContent).toContain('Лира');
  expect(page.querySelectorAll('.character-card').length).toBe(1);
  http.verify();
  auth.logout();
});
