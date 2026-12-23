import {api} from '../services/endpoints';
import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { Character } from '../services/characters';
import { AuthService } from '../services/auth';

type Hero = Pick<Character, 'id' | 'userId' | 'name' | 'race' | 'charClass' | 'level'
  | 'background' | 'alignment' | 'abilities' | 'speed' | 'ac'> & { author: string; maxHp: number };

@Component({
  selector: 'app-tavern',
  imports: [RouterLink],
  templateUrl: './tavern.html',
  styleUrl: './tavern.css',
})
export class Tavern implements OnInit {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  readonly heroes = signal<Hero[]>([]);
  readonly selected = signal<Hero | null>(null);
  readonly author = signal<Hero | null>(null);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly stats = [
    ['str', 'Сила'], ['dex', 'Ловкость'], ['con', 'Телосложение'],
    ['int', 'Интеллект'], ['wis', 'Мудрость'], ['cha', 'Харизма'],
  ] as const;
  readonly visible = computed(() => {
    const by = this.author();
    return by ? this.heroes().filter(h => h.userId === by.userId) : this.heroes();
  });

  ngOnInit() { this.load(); }

  load() {
    this.loading.set(true);
    this.failed.set(false);
    this.http.get<Hero[]>(api + '/tavern').subscribe({
      next: heroes => {
        this.heroes.set(heroes);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }
}
