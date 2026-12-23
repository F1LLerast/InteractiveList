import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { lastValueFrom } from 'rxjs';

const DB_URL = 'http://localhost:3001';

@Injectable()
export class UsersService {
  constructor(private readonly http: HttpService) {}

  async register(data: { nickname: string; email: string; password: string }) {
    const check = await lastValueFrom(
      this.http.get(`${DB_URL}/users`, { params: { email: data.email } }),
    );

    if (check.data.length > 0) {
      throw new ConflictException('Пользователь с таким email уже существует');
    }

    const created = await lastValueFrom(
      this.http.post(`${DB_URL}/users`, data),
    );

    return created.data;
  }

  async login(data: { email: string; password: string }) {
    const res = await lastValueFrom(
      this.http.get(`${DB_URL}/users`, { params: { email: data.email } }),
    );

    const user = res.data[0];
    if (!user || user.password !== data.password) {
      throw new UnauthorizedException('Неверный email или пароль');
    }

    const { password, ...safeUser } = user;
    return safeUser;
  }
}
