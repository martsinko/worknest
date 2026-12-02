import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE = process.env.DEMO_BASE || 'http://localhost:3050';
const OUT = path.resolve('/Users/nazarij/labs/martsinko-labs/Відео/raw');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: OUT, size: { width: 1280, height: 720 } },
  locale: 'uk-UA'
});

await context.addInitScript(() => {
  const style = document.createElement('style');
  style.textContent = `
    #__demo_cursor {
      position: fixed; width: 16px; height: 16px; border-radius: 50%;
      background: #e11d48; border: 3px solid #fff; box-shadow: 0 0 0 2px rgba(225,29,72,.35);
      z-index: 2147483647; pointer-events: none; transform: translate(-50%, -50%);
      transition: opacity .2s ease; opacity: 0;
    }
    #__demo_caption {
      position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%);
      max-width: 1050px; padding: 13px 24px; border-radius: 12px;
      background: rgba(15, 36, 27, .92); color: #f4fbf6;
      font-family: Inter, "Segoe UI", Arial, sans-serif; font-size: 17px; line-height: 1.35;
      box-shadow: 0 10px 30px rgba(0,0,0,.28); z-index: 2147483647;
      pointer-events: none; text-align: center; transition: opacity .25s ease;
    }
  `;
  document.addEventListener('DOMContentLoaded', () => {
    document.head.appendChild(style);
    const cursor = document.createElement('div');
    cursor.id = '__demo_cursor';
    document.body.appendChild(cursor);
    window.addEventListener('mousemove', (event) => {
      cursor.style.opacity = '1';
      cursor.style.left = event.clientX + 'px';
      cursor.style.top = event.clientY + 'px';
    });
    window.__setDemoCaption = (text) => {
      let caption = document.getElementById('__demo_caption');
      if (!caption) {
        caption = document.createElement('div');
        caption.id = '__demo_caption';
        document.body.appendChild(caption);
      }
      caption.textContent = text;
    };
  });
});

const page = await context.newPage();

async function pause(ms) {
  await page.waitForTimeout(ms);
}

async function caption(text) {
  await page.evaluate((value) => window.__setDemoCaption?.(value), text);
}

async function go(url, text, wait = 2200) {
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await caption(text);
  await pause(wait + 5000);
}

async function move(x, y) {
  await page.mouse.move(x, y, { steps: 12 });
}

async function login(email, password) {
  await page.goto(BASE + '/login', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await page.fill('#email', email);
  await page.fill('#password', password);
  await move(640, 560);
  await page.click('button[type="submit"]');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(800);
}

// 1. Головна сторінка
await go('/', 'WorkNest — платформа бронювання робочих місць у коворкінгу', 3000);
await page.mouse.wheel(0, 520);
await move(900, 500);
await pause(2200);
await page.mouse.wheel(0, -520);
await move(640, 360);
await pause(1200);

// 2. Каталог і фільтри
await go('/workspaces', 'Каталог робочих місць: пошук і фільтри обробляються на сервері', 2600);
await page.selectOption('#location', '1');
await move(900, 360);
await page.click('button[type="submit"]');
await page.waitForLoadState('networkidle');
await page.waitForTimeout(1000);
await caption('Фільтр за локацією: показуються лише простори WorkNest Поділ');
await pause(2600);

// 3. Деталі простору
await go('/workspaces/2', 'Картка простору: опис, зручності, ціна за годину та відгуки', 3000);
await page.mouse.wheel(0, 380);
await pause(2200);
await page.mouse.wheel(0, 380);
await pause(2200);

// 4. Відвідувач
await go('/login', 'Вхід відвідувача за тестовим обліковим записом', 2000);
await login('visitor@worknest.ua', 'visitor123');
await caption('Особистий кабінет: лише власні бронювання, статуси та суми');
await pause(3200);
await page.mouse.wheel(0, 300);
await pause(2200);

// 5. 403
await go('/admin', 'Спроба відкрити адміністративну панель — сервер повертає 403', 3200);

// 6. Менеджер
await context.clearCookies();
await go('/login', 'Вхід менеджера локації «Поділ»', 1800);
await login('manager@worknest.ua', 'manager123');
await caption('Панель менеджера: статистика лише своєї локації');
await pause(3400);
await go('/admin/workspaces', 'Список робочих місць обмежений локацією менеджера', 3000);
await page.mouse.wheel(0, 320);
await pause(1800);
await go('/admin/workspaces/2/edit', 'Редагування дозволене лише в межах своєї локації', 3000);
await page.mouse.wheel(0, 350);
await pause(2200);

// 7. Адміністратор
await context.clearCookies();
await go('/login', 'Вхід адміністратора', 1800);
await login('admin@worknest.ua', 'admin123');
await caption('Панель адміністратора: усі довідники та статистика');
await pause(3400);
await page.mouse.wheel(0, 420);
await pause(2200);

// 8. Валідація
await go('/admin/workspaces/new', 'Форма створення без HTML-атрибута required', 2600);
await move(640, 640);
await page.click('button[type="submit"]');
await page.waitForLoadState('networkidle');
await page.waitForTimeout(700);
await caption('Серверна валідація: порожня назва не зберігається, поле підсвічене');
await pause(3400);
await page.mouse.wheel(0, 260);
await pause(1800);

// 9. Перевірка зв'язків
page.on('dialog', async (dialog) => dialog.accept());
await go('/admin/locations', 'Перевірка цілісності зв’язків перед видаленням', 2400);
await page.evaluate(() => {
  const form = document.querySelector('form[action*="/locations/1/delete"]');
  if (form) form.submit();
});
await page.waitForLoadState('networkidle');
await page.waitForTimeout(800);
await caption('Локацію з робочими місцями видалити неможливо — система пояснює причину');
await pause(3600);

// 10. REST API
await go('/api', 'REST API: документація, JWT-авторизація та коди відповідей', 3000);
await page.mouse.wheel(0, 420);
await pause(2200);
await go('/api/v1/workspaces?limit=2', 'JSON-відповідь API: дані та метаінформація пагінації', 9000);

await context.close();
await browser.close();
console.log('video dir:', OUT);
