import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { Characters } from './characters';

describe('Characters', () => {
  let service: Characters;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideRouter([])],});
    service = TestBed.inject(Characters);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
