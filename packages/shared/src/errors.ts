/**
 * Зіставлення помилок Supabase SDK та мережі з повідомленнями українською (AC-06, AC-13)
 */
export interface SupabaseLikeError {
  message?: string;
  code?: string;
  status?: number;
}

export function mapSupabaseError(error: unknown): string {
  if (!error) return 'Сталася невідома помилка';

  const err = error as SupabaseLikeError;
  const code = err.code ?? '';
  const msg = (err.message ?? '').toLowerCase();

  if (msg.includes('failed to fetch') || msg.includes('network') || msg.includes('offline')) {
    return 'Відсутнє зʼєднання з мережею. Зміни збережено в черзі та буде надіслано після відновлення.';
  }

  if (msg.includes('invalid login credentials')) {
    return 'Невірна електронна пошта або пароль.';
  }
  if (msg.includes('user already registered') || msg.includes('already been registered')) {
    return 'Користувач із такою електронною поштою вже зареєстрований.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Підтвердіть електронну пошту за посиланням із листа.';
  }
  if (msg.includes('password should be at least')) {
    return 'Пароль занадто короткий. Мінімум 6 символів.';
  }

  // PostgreSQL / RLS / RPC error codes
  if (code === '42501' || msg.includes('row-level security') || msg.includes('permission denied')) {
    return 'Недостатньо прав для виконання цієї дії.';
  }
  if (code === '23505') {
    return 'Такий запис уже існує.';
  }
  if (code === '23514') {
    return 'Дані не відповідають правилам валідації.';
  }
  if (code === '23503') {
    return 'Повʼязаний запис не знайдено або було видалено.';
  }
  if (code === 'PGRST116') {
    return 'Запис не знайдено або доступ заборонено.';
  }

  // Custom RPC exceptions
  if (msg.includes('invite_invalid') || msg.includes('invite_expired')) {
    return 'Запрошення недійсне або його строк дії закінчився.';
  }
  if (msg.includes('item_not_found')) {
    return 'Товар не знайдено. Можливо, його вже змінив інший учасник.';
  }
  if (msg.includes('not_household_member')) {
    return 'Ви не є учасником цього домогосподарства.';
  }

  return err.message || 'Не вдалося виконати операцію. Спробуйте ще раз.';
}
