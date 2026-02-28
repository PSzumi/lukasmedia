'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { t } from '@/lib/i18n';

interface SidebarProps {
  role: 'admin' | 'sales';
  userName?: string;
}

const adminLinks = [
  { href: '/admin', label: t['nav.dashboard'] },
  { href: '/admin/contracts', label: t['nav.contracts'] },
  { href: '/admin/reservations', label: t['nav.reservations'] },
  { href: '/admin/salespeople', label: t['nav.salespeople'] },
];

const salesLinks = [
  { href: '/panel', label: t['nav.dashboard'] },
  { href: '/panel/contracts', label: t['nav.myContracts'] },
  { href: '/panel/reservations', label: t['nav.myReservations'] },
];

export default function Sidebar({ role, userName }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const links = role === 'admin' ? adminLinks : salesLinks;

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  }

  return (
    <aside className="w-64 bg-gray-900 text-white min-h-screen flex flex-col">
      <div className="p-4 border-b border-gray-700">
        <h2 className="text-lg font-bold">CT Media Group</h2>
        <p className="text-sm text-gray-400 mt-1">
          {role === 'admin' ? t['role.admin'] : userName || t['role.sales']}
        </p>
      </div>

      <nav className="flex-1 p-4">
        <ul className="space-y-1">
          {links.map(link => {
            const isActive = pathname === link.href;
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={`block px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-gray-700 text-white'
                      : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="p-4 border-t border-gray-700">
        <button
          onClick={handleLogout}
          className="w-full px-3 py-2 text-sm text-gray-300 hover:text-white hover:bg-gray-800 rounded-md transition-colors text-left"
        >
          {t['button.logout']}
        </button>
      </div>
    </aside>
  );
}
