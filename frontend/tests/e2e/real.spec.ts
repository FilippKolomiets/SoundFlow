import {randomUUID} from 'node:crypto';
import {expect, test} from '@playwright/test';

test('registers, plays real audio, saves favorites and a playlist, and signs in again', async ({
  page, context,
}) => {
  const email = `e2e-${randomUUID()}@example.com`;
  const password = 'browser-integration-test-902';
  const displayName = 'SoundFlow E2E';
  const playlist = `Проверка ${randomUUID().slice(0, 8)}`;

  await page.goto('/register');
  await page.getByLabel('Имя пользователя').fill(displayName);
  await page.getByLabel('Электронная почта').fill(email);
  await page.locator('#reg-password').fill(password);
  await page.getByLabel('Подтверждение пароля', {exact: true}).fill(password);
  await page.getByRole('button', {name: 'Зарегистрироваться'}).click();
  await expect(page).toHaveURL('/');
  expect((await context.cookies()).find(cookie => cookie.name === 'sf_access')?.httpOnly).toBe(true);

  await page.getByRole('link', {name: 'Каталог', exact: true}).first().click();
  await expect(page).toHaveURL('/catalog');
  await page.getByRole('link', {name: 'Поиск', exact: true}).first().click();
  await page.getByLabel('Поисковый запрос').fill('Арка');
  const track = page.getByRole('link', {name: 'Арка на рассвете', exact: true});
  await track.first().click();
  await expect(page.getByRole('heading', {name: 'Арка на рассвете'})).toBeVisible();

  const stream = page.waitForResponse(response => /\/api\/v1\/tracks\/\d+\/stream$/.test(response.url()));
  const audio = page.waitForResponse(response => /\/api\/v1\/tracks\/\d+\/audio$/.test(response.url()));
  const history = page.waitForResponse(response =>
    response.request().method() === 'PUT' && response.url().includes('/users/me/history/'));
  await page.getByRole('button', {name: /Воспроизвести/}).first().click();
  expect((await stream).status()).toBe(200);
  expect([200, 206]).toContain((await audio).status());
  expect((await history).status()).toBe(200);
  await expect(page.getByRole('button', {name: /Пауза/}).first()).toBeVisible();

  await page.getByRole('button', {name: 'В избранное', exact: true}).click();
  await page.getByRole('link', {name: 'Избранное', exact: true}).first().click();
  await expect(page.getByText('Арка на рассвете').first()).toBeVisible();

  await page.goto('/playlists');
  await page.getByRole('button', {name: /Создать плейлист/}).first().click();
  await page.getByLabel('Название').fill(playlist);
  await page.getByRole('dialog').getByRole('button', {name: 'Создать', exact: true}).click();
  await expect(page.getByText(playlist, {exact: true})).toBeVisible();

  await page.getByRole('link', {name: 'Избранное', exact: true}).first().click();
  await page.getByRole('button', {name: /Действия|Дополнительные действия/}).first().click();
  await page.getByText('Добавить в плейлист', {exact: true}).click();
  const dialog = page.getByRole('dialog', {name: 'Добавить в плейлист'});
  await dialog.getByRole('button', {name: new RegExp(playlist)}).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('link', {name: 'История', exact: true}).first().click();
  await expect(page.getByText('Арка на рассвете').first()).toBeVisible();

  await page.getByRole('button', {name: 'Выйти из аккаунта'}).click();
  await expect.poll(async () => (await context.cookies()).some(cookie => cookie.name === 'sf_access'))
    .toBe(false);
  await page.goto('/login');
  await page.getByLabel('Электронная почта').fill(email);
  await page.getByLabel('Пароль', {exact: true}).fill(password);
  await page.getByRole('button', {name: 'Войти', exact: true}).click();
  await expect(page.getByRole('button', {name: 'Выйти из аккаунта'})).toBeVisible();
  await page.goto('/playlists');
  await page.getByText(playlist, {exact: true}).click();
  await expect(page.getByText('Арка на рассвете').first()).toBeVisible();
});

test('renews an expired browser session across tabs with one refresh', async ({page, context}) => {
  const base = '/api/v1';
  const csrf = await (await page.request.get(base + '/auth/csrf')).json();
  const response = await page.request.post(base + '/auth/register', {
    headers: {'X-CSRF-Token': csrf.csrf_token},
    data: {
      username: 'Refresh E2E', email: `refresh-${randomUUID()}@example.com`,
      password: 'browser-refresh-test-379',
    },
  });
  expect(response.status()).toBe(201);
  const oldRefresh = (await context.cookies()).find(cookie => cookie.name === 'sf_refresh')?.value;
  await context.clearCookies({name: 'sf_access'});
  const secondTab = await context.newPage();
  const refresh = context.waitForEvent('response', r => r.url().endsWith('/auth/refresh'));
  let refreshCount = 0;
  context.on('request', request => {
    if (request.url().endsWith('/auth/refresh')) refreshCount += 1;
  });
  await Promise.all([page.goto('/profile'), secondTab.goto('/profile')]);
  expect((await refresh).status()).toBe(204);
  for (const tab of [page, secondTab]) {
    await expect(tab.getByRole('heading', {name: 'Профиль'})).toBeVisible();
  }
  expect(refreshCount).toBe(1);
  expect((await context.cookies()).find(cookie => cookie.name === 'sf_refresh')?.value)
    .not.toBe(oldRefresh);
});
