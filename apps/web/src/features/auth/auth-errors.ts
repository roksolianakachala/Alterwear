const errorTexts: Record<string, string> = {
  invalid_credentials: 'Неправильна пошта або пароль.',
  email_not_confirmed: 'Підтвердьте пошту: ми надіслали на неї лист із посиланням.',
  user_already_exists: 'Ця пошта вже зареєстрована. Спробуйте увійти.',
  weak_password: 'Пароль надто простий. Додайте літери, цифри або зробіть його довшим.',
  same_password: 'Новий пароль має відрізнятися від старого.',
  reauthentication_needed: 'Для зміни пароля увійдіть ще раз.',
  over_request_rate_limit: 'Забагато спроб. Зачекайте кілька хвилин.',
  over_email_send_rate_limit: 'Забагато листів за короткий час. Спробуйте пізніше.',
};

export const authErrorText = (error: { code?: string }) => errorTexts[error.code ?? ''] ?? 'Щось пішло не так. Спробуйте ще раз.';

export const PASSWORD_HINT = 'Щонайменше 8 символів, серед них літера й цифра';
