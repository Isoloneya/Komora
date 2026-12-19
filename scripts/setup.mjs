import { copyFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = process.cwd();
const envExample = resolve(root, '.env.example');
const envTarget = resolve(root, '.env');

if (existsSync(envExample) && !existsSync(envTarget)) {
  copyFileSync(envExample, envTarget);
  console.log('✓ Створено .env на основі .env.example. Заповніть значення Supabase.');
} else {
  console.log('• Файл .env вже існує.');
}

console.log('→ Встановлення залежностей монорепозиторію...');
execSync('npm install', { stdio: 'inherit' });

console.log('→ Збірка спільного пакета @komora/shared...');
execSync('npm run build:shared', { stdio: 'inherit' });

console.log('\n✓ Налаштування завершено! Заповніть .env та запустіть `npm run web` або `npm run mobile`.');
