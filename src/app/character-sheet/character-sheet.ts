import { AuthService } from '../services/auth';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Character, Characters} from '../services/characters';

type AbilityKey = keyof Character['abilities'];
type Attack = Character['attacks'][number];

const XP_THRESHOLDS = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000,
  85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000,
];

@Component({
  selector: 'app-character-sheet',
  imports: [FormsModule],
  templateUrl: './character-sheet.html',
  styleUrl: './character-sheet.css',
})
export class CharacterSheet implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly charactersService = inject(Characters);

  protected readonly character = signal<Character | null>(null);
  protected readonly savedStatus = signal<'idle' | 'saving' | 'saved' | 'error'>('idle');
  protected readonly rollMessage = signal('');

  protected readonly activeTab = signal<
    'attacks' | 'abilities' | 'equipment' | 'personality' | 'spells' | 'notes'
  >('attacks');

  protected readonly abilitiesList: { key: AbilityKey; label: string }[] = [
    { key: 'str', label: 'СИЛА' },
    { key: 'dex', label: 'ЛОВКОСТЬ' },
    { key: 'con', label: 'ТЕЛОСЛОЖЕНИЕ' },
    { key: 'int', label: 'ИНТЕЛЛЕКТ' },
    { key: 'wis', label: 'МУДРОСТЬ' },
    { key: 'cha', label: 'ХАРИЗМА' },
  ];

  protected readonly abilityColumns: AbilityKey[][] = [
    ['str', 'con', 'int', 'cha'],
    ['dex', 'wis'],
  ];

  protected readonly skillsByAbility: Record<AbilityKey, { key: string; label: string }[]> = {
    str: [{ key: 'athletics', label: 'Атлетика' }],
    dex: [
      { key: 'acrobatics', label: 'Акробатика' },
      { key: 'sleightOfHand', label: 'Ловкость рук' },
      { key: 'stealth', label: 'Скрытность' },
    ],
    con: [],
    int: [
      { key: 'investigation', label: 'Анализ' },
      { key: 'history', label: 'История' },
      { key: 'arcana', label: 'Магия' },
      { key: 'nature', label: 'Природа' },
      { key: 'religion', label: 'Религия' },
    ],
    wis: [
      { key: 'perception', label: 'Восприятие' },
      { key: 'survival', label: 'Выживание' },
      { key: 'medicine', label: 'Медицина' },
      { key: 'insight', label: 'Проницательность' },
      { key: 'animalHandling', label: 'Уход за животными' },
    ],
    cha: [
      { key: 'performance', label: 'Выступление' },
      { key: 'intimidation', label: 'Запугивание' },
      { key: 'deception', label: 'Обман' },
      { key: 'persuasion', label: 'Убеждение' },
    ],
  };

  protected readonly spellAbilityOptions = [
    { value: 'none', label: 'Не заклинатель' },
    { value: 'int', label: 'Интеллект' },
    { value: 'wis', label: 'Мудрость' },
    { value: 'cha', label: 'Харизма' },
  ];

  // ---------- Производные ----------

  protected readonly level = computed(() => this.character()?.level ?? 1);

  protected readonly proficiencyBonus = computed(() => {
    const lvl = Math.min(20, Math.max(1, this.level()));
    return Math.floor((lvl - 1) / 4) + 2;
  });

  protected readonly xpInfo = computed(() => {
    const lvl = Math.min(20, Math.max(1, this.level()));
    const xp = this.character()?.xp ?? 0;
    const currentThreshold = XP_THRESHOLDS[lvl - 1];
    const nextThreshold = lvl < 20 ? XP_THRESHOLDS[lvl] : currentThreshold;
    const nextLevel = lvl < 20 ? lvl + 1 : 20;

    if (lvl >= 20) return { text: 'Максимальный уровень', percent: 100 };

    const needed = nextThreshold - currentThreshold;
    const gained = Math.max(0, xp - currentThreshold);
    const percent = Math.min(100, Math.round((gained / needed) * 100));
    return { text: `${gained} / ${needed} опыта до ${nextLevel} уровня`, percent };
  });

  protected mod(ability: AbilityKey): number {
    const score = this.character()?.abilities[ability] ?? 10;
    return Math.floor((score - 10) / 2);
  }

  protected formatMod(value: number): string {
    return value >= 0 ? `+${value}` : `${value}`;
  }

  protected abilityLabel(key: AbilityKey): string {
    return this.abilitiesList.find((a) => a.key === key)?.label ?? key.toUpperCase();
  }

  protected saveBonus(ability: AbilityKey): number {
    const prof = this.character()?.saveProfs[ability] ?? false;
    return this.mod(ability) + (prof ? this.proficiencyBonus() : 0);
  }

  protected skillLevel(skillKey: string): 0 | 1 | 2 {
    const raw = this.character()?.skillProfs[skillKey];
    if (raw === true) return 1;
    if (typeof raw === 'number') return Math.max(0, Math.min(2, raw)) as 0 | 1 | 2;
    return 0;
  }

  protected skillBonus(ability: AbilityKey, skillKey: string): number {
    return this.mod(ability) + this.skillLevel(skillKey) * this.proficiencyBonus();
  }

  protected initiative = computed(() => this.mod('dex'));

  protected passivePerception = computed(() => 10 + this.skillBonus('wis', 'perception'));
  protected passiveInsight = computed(() => 10 + this.skillBonus('wis', 'insight'));
  protected passiveInvestigation = computed(() => 10 + this.skillBonus('int', 'investigation'));

  protected hpPercent = computed(() => {
    const c = this.character();
    if (!c || c.hp.max <= 0) return 0;
    return Math.max(0, Math.min(100, Math.round((c.hp.current / c.hp.max) * 100)));
  });

  // ---------- Заклинания ----------

  protected readonly spellAbilityMod = computed(() => {
    const sa = this.character()?.spellAbility;
    if (!sa || sa === 'none') return null;
    return this.mod(sa as AbilityKey);
  });

  protected readonly spellSaveDCText = computed(() => {
    const m = this.spellAbilityMod();
    if (m === null) return '—';
    return String(8 + this.proficiencyBonus() + m);
  });

  protected readonly spellAttackBonusText = computed(() => {
    const m = this.spellAbilityMod();
    if (m === null) return '—';
    return this.formatMod(this.proficiencyBonus() + m);
  });

  protected readonly spellSlotsList = computed(() => {
    const c = this.character();
    if (!c) return [] as { key: string; level: number; total: number; spent: number }[];
    return Object.entries(c.spellSlots)
      .map(([key, val]) => ({
        key,
        level: parseInt(key.replace(/\D/g, ''), 10) || 0,
        total: val.total,
        spent: val.spent,
      }))
      .sort((a, b) => a.level - b.level);
  });

  // ---------- Монеты / физика ----------

  protected readonly totalGold = computed(() => {
    const c = this.character();
    if (!c) return 0;
    const { mm = 0, sm = 0, em = 0, zm = 0, pm = 0 } = c.coins;
    return +(mm * 0.01 + sm * 0.1 + em * 0.5 + zm * 1 + pm * 10).toFixed(2);
  });

  protected jumpLong = computed(() => this.character()?.abilities.str ?? 10);
  protected jumpHigh = computed(() => 3 + this.mod('str'));
  protected carryCapacity = computed(() => (this.character()?.abilities.str ?? 10) * 15);
  protected pushPull = computed(() => (this.character()?.abilities.str ?? 10) * 30);

  // ---------- Жизненный цикл ----------

  private readonly auth = inject(AuthService);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    this.charactersService.getCharacter(id).subscribe({
      next: (char) => {
        if (!char || char.userId !== this.auth.currentUser()?.id) {
          this.router.navigate(['/main']);
          return;
        }
        this.character.set(char);
      },
      error: () => this.router.navigate(['/main']),
    });
  }

  // ---------- Базовый апдейт ----------

  protected update(patch: (c: Character) => Partial<Character>): void {
    const current = this.character();
    if (!current || !current.id) return;
    const updated = { ...current, ...patch(current) };
    this.character.set(updated);
    this.autoSave(updated);
  }

  // ---------- Сеттеры для шаблона ----------

  protected setPublicInTavern(value: boolean): void {
    this.update(() => ({ isPublicInTavern: value }));
  }

  protected setName(value: string): void {
    this.update(() => ({ name: value }));
  }

  protected setCharClass(value: string): void {
    this.update(() => ({ charClass: value }));
  }

  protected setRace(value: string): void {
    this.update(() => ({ race: value }));
  }

  protected setBackground(value: string): void {
    this.update(() => ({ background: value }));
  }

  protected setAlignment(value: string): void {
    this.update(() => ({ alignment: value }));
  }

  protected setLevel(value: number | string): void {
    const v = Math.min(20, Math.max(1, Math.floor(Number(value) || 1)));
    this.update(() => ({ level: v }));
  }

  protected setXp(value: number | string): void {
    const v = Math.max(0, Math.floor(Number(value) || 0));
    this.update(() => ({ xp: v }));
  }

  protected setAc(value: number | string): void {
    const v = Math.max(0, Math.floor(Number(value) || 0));
    this.update(() => ({ ac: v }));
  }

  protected setSpeed(value: number | string): void {
    const v = Math.max(0, Math.floor(Number(value) || 0));
    this.update(() => ({ speed: v }));
  }

  protected setOtherProfs(value: string): void {
    this.update(() => ({ otherProfs: value }));
  }

  protected setExhaustion(value: number | string): void {
    const v = Math.max(0, Math.min(6, Math.floor(Number(value) || 0)));
    this.update(() => ({ exhaustion: v }));
  }

  protected setHitDice(value: string): void {
    this.update(() => ({ hitDice: value }));
  }

  protected setHpCurrent(value: number | string): void {
    const v = Math.max(0, Math.floor(Number(value) || 0));
    this.update((c) => ({ hp: { ...c.hp, current: v } }));
  }

  protected setHpMax(value: number | string): void {
    const v = Math.max(0, Math.floor(Number(value) || 0));
    this.update((c) => ({ hp: { ...c.hp, max: v } }));
  }

  protected setHpTemp(value: number | string): void {
    const v = Math.max(0, Math.floor(Number(value) || 0));
    this.update((c) => ({ hp: { ...c.hp, temp: v } }));
  }

  protected setAttacksNotes(value: string): void {
    this.update(() => ({ attacksNotes: value }));
  }

  protected setClassRaceFeatures(value: string): void {
    this.update(() => ({ classRaceFeatures: value }));
  }

  protected setFeats(value: string): void {
    this.update(() => ({ feats: value }));
  }

  protected setInventory(value: string): void {
    this.update(() => ({ inventory: value }));
  }

  protected setPersonalityTraits(value: string): void {
    this.update(() => ({ personalityTraits: value }));
  }

  protected setIdeals(value: string): void {
    this.update(() => ({ ideals: value }));
  }

  protected setBonds(value: string): void {
    this.update(() => ({ bonds: value }));
  }

  protected setFlaws(value: string): void {
    this.update(() => ({ flaws: value }));
  }

  protected setBackstory(value: string): void {
    this.update(() => ({ backstory: value }));
  }

  protected setSpellAbility(value: string): void {
    this.update(() => ({ spellAbility: value }));
  }

  protected setSpellsNotes(value: string): void {
    this.update(() => ({ spellsNotes: value }));
  }

  protected setGoals(value: string): void {
    this.update(() => ({ goals: value }));
  }

  protected setNotes(value: string): void {
    this.update(() => ({ notes: value }));
  }

  // ---------- Характеристики / навыки ----------

  protected setAbility(ability: AbilityKey, value: number): void {
    const clamped = Math.min(30, Math.max(0, Math.floor(Number(value) || 0)));
    this.update((c) => ({ abilities: { ...c.abilities, [ability]: clamped } }));
  }

  protected toggleSaveProf(ability: AbilityKey): void {
    this.update((c) => ({ saveProfs: { ...c.saveProfs, [ability]: !c.saveProfs[ability] } }));
  }

  protected cycleSkillProf(skillKey: string): void {
    const next = (this.skillLevel(skillKey) + 1) % 3;
    this.update((c) => ({ skillProfs: { ...c.skillProfs, [skillKey]: next } }));
  }

  protected rollD20(bonus: number, label: string): void {
    const die = Math.floor(Math.random() * 20) + 1;
    const total = die + bonus;
    this.rollMessage.set(`${label}: 🎲 ${die} ${this.formatMod(bonus)} = ${total}`);
    setTimeout(() => {
      if (this.rollMessage().startsWith(label)) this.rollMessage.set('');
    }, 3500);
  }

  // ---------- Бой ----------

  protected toggleInspiration(): void {
    this.update((c) => ({ inspiration: !c.inspiration }));
  }

  protected takeDamage(): void {
    const raw = prompt('Сколько урона?');
    if (raw === null) return;
    const dmg = Math.max(0, Math.floor(Number(raw) || 0));
    if (dmg === 0) return;
    this.update((c) => {
      let remaining = dmg;
      let temp = c.hp.temp;
      if (temp > 0) {
        const absorbed = Math.min(temp, remaining);
        temp -= absorbed;
        remaining -= absorbed;
      }
      const current = Math.max(0, c.hp.current - remaining);
      return { hp: { ...c.hp, temp, current } };
    });
  }

  protected heal(): void {
    const raw = prompt('Сколько лечения?');
    if (raw === null) return;
    const amount = Math.max(0, Math.floor(Number(raw) || 0));
    if (amount === 0) return;
    this.update((c) => ({ hp: { ...c.hp, current: Math.min(c.hp.max, c.hp.current + amount) } }));
  }

  protected longRest(): void {
    this.update((c) => {
      const spellSlots: Record<string, { total: number; spent: number }> = {};
      for (const key of Object.keys(c.spellSlots)) {
        spellSlots[key] = { total: c.spellSlots[key].total, spent: 0 };
      }
      return {
        hp: { ...c.hp, current: c.hp.max, temp: 0 },
        exhaustion: Math.max(0, c.exhaustion - 1),
        deathSaves: { successes: 0, failures: 0 },
        spellSlots,
      };
    });
  }

  protected rollDeathSave(): void {
    const die = Math.floor(Math.random() * 20) + 1;
    let text = '';
    this.update((c) => {
      const ds = { ...c.deathSaves };
      if (die === 20) {
        ds.successes = Math.min(3, ds.successes + 2);
        text = `Спасбросок от смерти: 🎲 20 — критический успех!`;
      } else if (die === 1) {
        ds.failures = Math.min(3, ds.failures + 2);
        text = `Спасбросок от смерти: 🎲 1 — критический провал!`;
      } else if (die >= 10) {
        ds.successes = Math.min(3, ds.successes + 1);
        text = `Спасбросок от смерти: 🎲 ${die} — успех`;
      } else {
        ds.failures = Math.min(3, ds.failures + 1);
        text = `Спасбросок от смерти: 🎲 ${die} — провал`;
      }
      return { deathSaves: ds };
    });
    this.rollMessage.set(text);
    setTimeout(() => this.rollMessage.set(''), 3500);
  }

  // ---------- Владения ----------

  protected toggleArmorProf(key: keyof Character['armorProfs']): void {
    this.update((c) => ({ armorProfs: { ...c.armorProfs, [key]: !c.armorProfs[key] } }));
  }

  protected toggleWeaponProf(key: keyof Character['weaponProfs']): void {
    this.update((c) => ({ weaponProfs: { ...c.weaponProfs, [key]: !c.weaponProfs[key] } }));
  }

  // ---------- Атаки ----------

  protected addAttack(): void {
    const newAtk: Attack = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2),
      name: '',
      ability: 'str',
      proficient: false,
      damage: '',
    };
    this.update((c) => ({ attacks: [...c.attacks, newAtk] }));
  }

  protected removeAttack(id: string): void {
    this.update((c) => ({ attacks: c.attacks.filter((a) => a.id !== id) }));
  }

  protected updateAttack(id: string, field: keyof Attack, value: any): void {
    this.update((c) => ({
      attacks: c.attacks.map((a) => (a.id === id ? { ...a, [field]: value } : a)),
    }));
  }

  protected attackBonus(atk: Attack): number {
    const abilityKey = (atk.ability || 'str') as AbilityKey;
    const abilityMod = this.mod(abilityKey);
    return abilityMod + (atk.proficient ? this.proficiencyBonus() : 0);
  }

  // ---------- Монеты ----------

  protected updateCoin(coin: keyof Character['coins'], value: number): void {
    const v = Math.max(0, Math.floor(Number(value) || 0));
    this.update((c) => ({ coins: { ...c.coins, [coin]: v } }));
  }

  // ---------- Заклинания ----------

  protected updateSpellSlot(key: string, field: 'total' | 'spent', value: number): void {
    const v = Math.max(0, Math.floor(Number(value) || 0));
    this.update((c) => {
      const cur = c.spellSlots[key] ?? { total: 0, spent: 0 };
      return { spellSlots: { ...c.spellSlots, [key]: { ...cur, [field]: v } } };
    });
  }

  // ---------- Экспорт ----------

  protected exportJson(): void {
    const c = this.character();
    if (!c) return;
    const blob = new Blob([JSON.stringify(c, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${c.name || 'character'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ---------- Автосохранение / навигация ----------

  private pending?: Character;
  private saving = false;
  private statusTimer?: ReturnType<typeof setTimeout>;

  protected autoSave(char: Character): void {
    if (this.saving) {
      this.pending = char;
      return;
    }
    clearTimeout(this.statusTimer);
    this.saving = true;
    this.savedStatus.set('saving');
    const finish = (ok: boolean) => {
      this.saving = false;
      const next = this.pending;
      this.pending = undefined;
      if (next) return this.autoSave(next);
      this.savedStatus.set(ok ? 'saved' : 'error');
      if (ok) this.statusTimer = setTimeout(() => this.savedStatus.set('idle'), 1500);
    };
    this.charactersService.updateCharacter(char.id, char).subscribe({
      next: () => finish(true),
      error: () => finish(false),
    });
  }

  protected goBack(): void {
    this.router.navigate(['/main']);
  }
}
