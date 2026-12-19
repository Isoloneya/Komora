import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Komora — Спільні списки покупок і комора',
  description: 'Спільні списки покупок у реальному часі та облік домашніх продуктових запасів',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk">
      <body>{children}</body>
    </html>
  );
}
