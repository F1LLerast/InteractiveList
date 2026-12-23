import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { resolve } from 'node:path';
import { publicHero, type Entry } from './tavern.controller.js';

const web = resolve('dist/InteractiveList/browser');
const db = new DatabaseSync(process.env.DB_FILE || 'interactive.sqlite');
db.exec(`
  CREATE TABLE IF NOT EXISTS players(id TEXT PRIMARY KEY, nickname TEXT, email TEXT UNIQUE, salt TEXT, hash BLOB);
  CREATE TABLE IF NOT EXISTS heroes(id TEXT PRIMARY KEY, owner TEXT REFERENCES players(id), data TEXT);
  CREATE INDEX IF NOT EXISTS by_owner ON heroes(owner);
  CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, owner TEXT REFERENCES players(id), expires INTEGER);
`);
const derive = promisify(scrypt);
const sessionName = 'il_session';
const cookie = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: !!process.env.RENDER,
  path: '/api',
};
function token(req: Request) {
  return (
    req.headers.cookie?.match(
      /(?:^|; *)il_session=([a-f0-9]{64})(?:;|$)/,
    )?.[1] || ''
  );
}
function owner(req: Request) {
  const row = db
    .prepare('SELECT owner FROM sessions WHERE token=? AND expires>?')
    .get(token(req), Date.now());
  if (!row) throw new UnauthorizedException('Войдите снова');
  return String(row.owner);
}
type Login = { email: string; password: string; nickname?: string };
function emailOf(body: Login) {
  if (
    typeof body?.email !== 'string' ||
    body.email.length > 254 ||
    !/^\S+@\S+\.\S+$/.test(body.email.trim()) ||
    typeof body.password !== 'string' ||
    body.password.length < 6 ||
    body.password.length > 256
  ) {
    throw new BadRequestException('Проверьте почту и пароль');
  }
  return body.email.trim().toLowerCase();
}
function sheet(body: Entry, userId: string, id: string) {
  if (
    !body?.abilities ||
    !body.hp ||
    !['str', 'dex', 'con', 'int', 'wis', 'cha'].every((k) =>
      Number.isFinite(body.abilities[k]),
    ) ||
    ![
      body.name,
      body.race,
      body.charClass,
      body.background,
      body.alignment,
    ].every((x) => typeof x === 'string') ||
    JSON.stringify(body).length > 60000
  )
    throw new BadRequestException('Проверьте поля листа');
  return {
    ...body,
    id,
    userId,
    isPublicInTavern: body.isPublicInTavern === true,
  };
}
function read(id: string, user: string): Entry {
  const row = db
    .prepare('SELECT data FROM heroes WHERE id=? AND owner=?')
    .get(id, user);
  if (!row) throw new NotFoundException();
  return JSON.parse(String(row.data));
}

@Controller('api')
class Api {
  @Get('health') health() {
    return { ok: true };
  }

  @Post('users/register')
  async register(@Body() body: Login) {
    const email = emailOf(body);
    const nickname =
      typeof body.nickname === 'string' ? body.nickname.trim() : '';
    if (nickname.length < 3 || nickname.length > 60)
      throw new BadRequestException('Введите имя длиной от 3 до 60 символов');
    const id = randomUUID(),
      salt = randomBytes(16).toString('hex');
    const hash = await derive(body.password, salt, 64);
    const result = db
      .prepare('INSERT OR IGNORE INTO players VALUES(?,?,?,?,?)')
      .run(id, nickname, email, salt, hash as Buffer);
    if (!result.changes)
      throw new ConflictException('Пользователь с таким email уже существует');
    return { id, nickname, email };
  }

  @Post('users/login')
  async login(@Body() body: Login, @Res({ passthrough: true }) res: Response) {
    const email = emailOf(body);
    const user = db.prepare('SELECT * FROM players WHERE email=?').get(email);
    if (
      !user ||
      !timingSafeEqual(
        user.hash as Uint8Array,
        (await derive(body.password, String(user.salt), 64)) as Buffer,
      )
    )
      throw new UnauthorizedException('Неверный email или пароль');
    const key = randomBytes(32).toString('hex'),
      maxAge = 7 * 86400000;
    db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(
      key,
      user.id,
      Date.now() + maxAge,
    );
    res.cookie(sessionName, key, { ...cookie, maxAge });
    return { id: user.id, nickname: user.nickname, email };
  }

  @Post('users/logout')
  logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    db.prepare('DELETE FROM sessions WHERE token=?').run(token(req));
    res.clearCookie(sessionName, cookie);
    return { ok: true };
  }

  @Get('characters')
  list(@Req() req: Request) {
    return db
      .prepare('SELECT data FROM heroes WHERE owner=?')
      .all(owner(req))
      .map((r) => JSON.parse(String(r.data)));
  }

  @Post('characters')
  create(@Req() req: Request, @Body() body: Entry) {
    const user = owner(req);
    const hero = sheet(body, user, randomUUID());
    db.prepare('INSERT INTO heroes VALUES(?,?,?)').run(
      hero.id,
      user,
      JSON.stringify(hero),
    );
    return hero;
  }

  @Get('characters/:id')
  get(@Req() req: Request, @Param('id') id: string) {
    return read(id, owner(req));
  }

  @Patch('characters/:id')
  update(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: Partial<Entry>,
  ) {
    const user = owner(req);
    const hero = sheet({ ...read(id, user), ...body }, user, id);
    db.prepare('UPDATE heroes SET data=? WHERE owner=? AND id=?').run(
      JSON.stringify(hero),
      user,
      id,
    );
    return hero;
  }

  @Delete('characters/:id')
  remove(@Req() req: Request, @Param('id') id: string) {
    if (
      !db
        .prepare('DELETE FROM heroes WHERE owner=? AND id=?')
        .run(owner(req), id).changes
    )
      throw new NotFoundException();
    return { ok: true };
  }

  @Get('tavern')
  tavern(@Req() req: Request) {
    owner(req);
    return db
      .prepare(
        "SELECT h.data, p.nickname FROM heroes h JOIN players p ON p.id=h.owner WHERE json_extract(h.data,'$.isPublicInTavern')=1",
      )
      .all()
      .map((row) =>
        publicHero(JSON.parse(String(row.data)), String(row.nickname)),
      );
  }
}

@Controller()
class Pages {
  @Get(['/', 'login', 'register', 'main', 'tavern', 'character/:id'])
  page(@Res() res: Response) {
    res.sendFile(resolve(web, 'index.html'));
  }
}

@Module({ controllers: [Api, Pages] })
class HostedModule {}
const app = await NestFactory.create<NestExpressApplication>(HostedModule);
app.useStaticAssets(web);
app.use('/api', (req: Request, res: Response, next: () => void) => {
  res.setHeader('Cache-Control', 'no-store');
  if (
    req.method !== 'GET' &&
    req.headers.origin &&
    !['http://' + req.headers.host, 'https://' + req.headers.host].includes(
      req.headers.origin,
    )
  ) {
    res.sendStatus(403);
    return;
  }
  next();
});
await app.listen(Number(process.env.PORT || 10000), '0.0.0.0');

