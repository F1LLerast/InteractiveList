import {charactersApi} from './endpoints';
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AuthService } from './auth';

export interface Character {
  id: string;
  userId: string;
  name: string;
  charClass: string;
  race: string;
  background: string;
  alignment: string;
  level: number;
  xp: number;
  isPublicInTavern: boolean;

  abilities: { str: number; dex: number; con: number; int: number; wis: number; cha: number };
  saveProfs: { str: boolean; dex: boolean; con: boolean; int: boolean; wis: boolean; cha: boolean };
  skillProfs: Record<string, number | boolean>;
  armorProfs: { light: boolean; medium: boolean; heavy: boolean; shield: boolean };
  weaponProfs: { simple: boolean; martial: boolean };
  otherProfs: string;

  ac: number;
  speed: number;
  inspiration: boolean;
  exhaustion: number;
  hitDice: string;
  hp: { current: number; max: number; temp: number };
  deathSaves: { successes: number; failures: number };

  attacks: Array<{ id: string; name: string; ability: string; proficient: boolean; damage: string }>;
  attacksNotes: string;
  classRaceFeatures: string;
  feats: string;

  coins: { mm: number; sm: number; em: number; zm: number; pm: number };
  inventory: string;

  personalityTraits: string;
  ideals: string;
  bonds: string;
  flaws: string;
  backstory: string;

  spellAbility: string;
  spellSlots: Record<string, { total: number; spent: number }>;
  spellsNotes: string;

  goals: string;
  notes: string;
}

@Injectable({
  providedIn: 'root',
})
export class Characters {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly apiUrl = charactersApi;

  private getCurrentUserId(): string {
    return this.auth.currentUser()?.id ?? '';
  }

  getMyCharacters() {
    const userId = this.getCurrentUserId();
    return this.http.get<Character[]>(this.apiUrl, { params: { userId } });
  }

  create({ name, race, charClass }: Pick<Character, 'name' | 'race' | 'charClass'>) {
    const userId = this.getCurrentUserId();

    const character: Omit<Character, 'id'> = {
      userId,
      name,
      charClass,
      race,
      background: 'Солдат',
      alignment: 'Нейтральный',
      level: 1,
      xp: 0,
      isPublicInTavern: false,
      abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
      saveProfs: { str: false, dex: false, con: false, int: false, wis: false, cha: false },
      skillProfs: {},
      armorProfs: { light: false, medium: false, heavy: false, shield: false },
      weaponProfs: { simple: false, martial: false },
      otherProfs: '',
      ac: 10,
      speed: 30,
      inspiration: false,
      exhaustion: 0,
      hitDice: '1к8',
      hp: { current: 10, max: 10, temp: 0 },
      deathSaves: { successes: 0, failures: 0 },
      attacks: [],
      attacksNotes: '',
      classRaceFeatures: '',
      feats: '',
      coins: { mm: 0, sm: 0, em: 0, zm: 0, pm: 0 },
      inventory: '',
      personalityTraits: '',
      ideals: '',
      bonds: '',
      flaws: '',
      backstory: '',
      spellAbility: 'none',
      spellSlots: {
        '1': { total: 0, spent: 0 },
        '2': { total: 0, spent: 0 },
        '3': { total: 0, spent: 0 },
        '4': { total: 0, spent: 0 },
        '5': { total: 0, spent: 0 },
        '6': { total: 0, spent: 0 },
        '7': { total: 0, spent: 0 },
        '8': { total: 0, spent: 0 },
        '9': { total: 0, spent: 0 },
      },
      spellsNotes: '',
      goals: '',
      notes: '',
    };

    return this.http.post<Character>(this.apiUrl, character);
  }

  deleteCharacter(id: string) {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }

  getCharacter(id: string) {
    return this.http.get<Character>(`${this.apiUrl}/${id}`);
  }

  updateCharacter(id: string, patch: Partial<Character>) {
    return this.http.patch<Character>(`${this.apiUrl}/${id}`, patch);
  }
}
