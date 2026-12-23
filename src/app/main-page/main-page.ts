import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Character, Characters } from '../services/characters';
import { FormsModule, NgForm } from '@angular/forms';

@Component({
  selector: 'app-main-page',
  imports: [FormsModule],
  templateUrl: './main-page.html',
  styleUrl: './main-page.css',
})
export class MainPage implements OnInit {
  private readonly charactersService = inject(Characters);

  protected readonly characters = signal<Character[]>([]);
  protected readonly loading = signal(true);
  protected readonly creating = signal(false);
  protected readonly createError = signal('');
  protected readonly loadError = signal(false);

  private readonly router = inject(Router);

  onOpen(id: string): void {
    this.router.navigate(['/character', id]);
  }

  ngOnInit(): void {
    this.loadCharacters();
  }

  loadCharacters(): void {
    this.loading.set(true);
    this.loadError.set(false);
    this.charactersService.getMyCharacters().subscribe({
      next: (list) => {
        this.characters.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.loadError.set(true);
      },
    });
  }

  openDialog(dialog: HTMLDialogElement, form: NgForm): void {
    this.createError.set('');
    form.resetForm({ name: '', race: 'Человек', charClass: 'Воин' });
    dialog.showModal();
  }

  onCreate(dialog: HTMLDialogElement, form: NgForm): void {
    if (!form.valid || this.creating()) return;
    const { name, race, charClass } = form.value;
    this.creating.set(true);
    this.createError.set('');
    this.charactersService.create({
      name: name.trim(),
      race: race.trim(),
      charClass: charClass.trim(),
    }).subscribe({
      next: (created) => {
        this.characters.update((list) => [...list, created]);
        this.creating.set(false);
        dialog.close();
      },
      error: () => {
        this.creating.set(false);
        this.createError.set('Не удалось создать персонажа. Проверьте подключение к серверу и повторите попытку.');
      },
    });
  }

  onDelete(id: string): void {
    this.charactersService.deleteCharacter(id).subscribe({
      next: () => {
        this.characters.update((list) => list.filter((c) => c.id !== id));
      },
      error: (err) => console.error('Ошибка удаления персонажа:', err),
    });
  }
}
