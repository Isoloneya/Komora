'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home,
  LogOut,
  Menu,
  Package,
  ShoppingCart,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '@/lib/hooks/useAuth';
import { useHouseholds } from '@/lib/hooks/useHouseholds';
import { ConfigWarning } from './ConfigWarning';

interface HouseholdShellProps {
  householdId: string;
  children: React.ReactNode;
}

export function HouseholdShell({ householdId, children }: HouseholdShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading: authLoading, signOut, isConfigured } = useAuth();
  const { households, loading: hhLoading } = useHouseholds();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const updateOnline = () => setIsOffline(!navigator.onLine);
    updateOnline();
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, []);

  useEffect(() => {
    if (!authLoading && isConfigured && !user) {
      router.replace('/login');
    }
  }, [authLoading, isConfigured, user, router]);

  // Доступ до чужого домогосподарства -> перенаправлення на список (AC-13)
  useEffect(() => {
    if (!authLoading && !hhLoading && isConfigured && user) {
      const hasAccess = households.some((h) => h.id === householdId);
      if (!hasAccess) {
        router.replace('/households?denied=1');
      }
    }
  }, [authLoading, hhLoading, isConfigured, user, households, householdId, router]);

  const currentHousehold = households.find((h) => h.id === householdId);

  const navItems = [
    {
      href: `/households/${householdId}/lists`,
      label: 'Списки покупок',
      icon: ShoppingCart,
      active: pathname.startsWith(`/households/${householdId}/lists`),
    },
    {
      href: `/households/${householdId}/pantry`,
      label: 'Комора',
      icon: Package,
      active: pathname.startsWith(`/households/${householdId}/pantry`),
    },
    {
      href: `/households/${householdId}/members`,
      label: 'Учасники',
      icon: Users,
      active: pathname.startsWith(`/households/${householdId}/members`),
    },
  ];

  const handleSignOut = async () => {
    await signOut();
    router.replace('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="mb-6 flex items-center justify-between">
          <Link href="/households" className="flex items-center gap-2 text-lg font-bold text-emerald-700">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
              K
            </span>
            Komora
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 md:hidden"
            aria-label="Закрити меню"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Перемикач домогосподарства (AC-03) */}
        <div className="mb-6">
          <label
            htmlFor="household-switcher"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-500"
          >
            Домогосподарство
          </label>
          <select
            id="household-switcher"
            value={householdId}
            onChange={(e) => {
              setMobileMenuOpen(false);
              router.push(`/households/${e.target.value}/lists`);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
          >
            {households.length === 0 ? (
              <option value={householdId}>{currentHousehold?.name ?? 'Завантаження...'}</option>
            ) : (
              households.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.role === 'owner' ? 'Власник' : 'Учасник'})
                </option>
              ))
            )}
          </select>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  item.active
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
          <Link
            href="/households"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <Home className="h-4 w-4" />
            Усі домогосподарства
          </Link>
        </nav>
      </div>

      <div className="border-t border-slate-200 pt-4">
        {user && (
          <p className="mb-2 truncate text-xs text-slate-500" title={user.email ?? ''}>
            {user.email}
          </p>
        )}
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-700"
        >
          <LogOut className="h-4 w-4" />
          Вийти
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white md:block">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile header */}
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100"
            aria-label="Відкрити меню"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="truncate font-semibold text-slate-900">
            {currentHousehold?.name ?? 'Komora'}
          </span>
          <div className="w-8" />
        </header>

        {isOffline && (
          <div className="flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-xs font-medium text-white">
            <WifiOff className="h-4 w-4" />
            Ви працюєте офлайн. Зміни збережуться в черзі та синхронізуються після відновлення мережі.
          </div>
        )}

        <main className="mx-auto w-full max-w-5xl flex-1 p-4 sm:p-6 lg:p-8">
          <ConfigWarning />
          {children}
        </main>
      </div>
    </div>
  );
}
