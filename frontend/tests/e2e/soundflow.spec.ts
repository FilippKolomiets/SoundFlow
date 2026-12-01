import {expect, test} from '@playwright/test';

test.describe('SoundFlow E2E', () => {
  test('navigates catalog, searches with URL params, and plays track across routes', async ({page}) => {
    await page.goto('/');
    await expect(page.getByRole('link', {name: 'SoundFlow'})).toBeVisible();

    // Start playback on Home
    const firstPlayButton = page.getByRole('button', {name: 'Воспроизвести Дневной винил'});
    await firstPlayButton.click();

    // Navigate to Catalog and verify player persists
    await page.getByRole('link', {name: 'Каталог', exact: true}).click();
    await expect(page).toHaveURL(/\/catalog/);
    await expect(page.getByRole('heading', {name: 'Каталог'})).toBeVisible();
    await expect(page.getByLabel('Музыкальный плеер').getByRole('button', {name: 'Пауза'}))
      .toBeVisible();

    // Search and check URL persistence
    await page.getByRole('link', {name: 'Поиск', exact: true}).click();
    await expect(page).toHaveURL(/\/search/);
    const searchInput = page.getByLabel('Поисковый запрос');
    await searchInput.fill('Арка');
    await expect(page).toHaveURL(/q=%D0%90%D1%80%D0%BA%D0%B0/);
    await expect(page.getByRole('link', {name: 'Арка на рассвете', exact: true})).toBeVisible();
  });

  test('logs in via ready account and manages favorites', async ({page}) => {
    await page.goto('/login');
    await page.getByRole('button', {name: 'Войти в готовый аккаунт'}).click();

    await expect(page).toHaveURL('/');
    await page.getByRole('link', {name: 'Избранное'}).click();
    await expect(page).toHaveURL('/library/likes');
    await expect(page.getByRole('heading', {name: 'Избранное'})).toBeVisible();
  });
});
