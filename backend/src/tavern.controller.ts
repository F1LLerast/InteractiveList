import { Controller, Get } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

export interface Entry {
  id: string;
  userId: string;
  isPublicInTavern: boolean;
  name: string;
  race: string;
  charClass: string;
  level: number;
  background: string;
  alignment: string;
  abilities: Record<string, number>;
  ac: number;
  hp: { max: number };
  speed: number;
}

@Controller('tavern')
export class TavernController {
  constructor(private readonly http: HttpService) {}

  @Get()
  async list() {
    const db = 'http://localhost:3001';
    const [characters, users] = await Promise.all([
      firstValueFrom(
        this.http.get<Entry[]>(db + '/characters?isPublicInTavern=true'),
      ),
      firstValueFrom(
        this.http.get<{ id: string; nickname: string }[]>(db + '/users'),
      ),
    ]);
    const names = new Map(users.data.map((user) => [user.id, user.nickname]));
    return characters.data
      .filter((c) => c.isPublicInTavern === true)
      .map((c) => publicHero(c, names.get(c.userId)));
  }
}

export function publicHero(c: Entry, nickname?: string) {
  const {
    id,
    userId,
    name,
    race,
    charClass,
    level,
    background,
    alignment,
    ac,
    speed,
  } = c;
  const { str, dex, con, int, wis, cha } = c.abilities;
  return {
    id,
    userId,
    name,
    race,
    charClass,
    level,
    background,
    alignment,
    ac,
    speed,
    author: nickname || 'Игрок',
    maxHp: c.hp.max,
    abilities: { str, dex, con, int, wis, cha },
  };
}
