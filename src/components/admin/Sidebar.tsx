'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

interface SidebarProps {
  role: 'admin' | 'sales';
  userName?: string;
}

const adminLinks = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/contracts', label: 'Umowy' },
  { href: '/admin/reservations', label: 'Rezerwacje' },
  { href: '/admin/salespeople', label: 'Handlowcy' },
];

const salesLinks = [
  { href: '/panel', label: 'Dashboard' },
  { href: '/panel/contracts', label: 'Moje umowy' },
  { href: '/panel/reservations', label: 'Moje rezerwacje' },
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
          {role === 'admin' ? 'Administrator' : userName || 'Handlowiec'}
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
          Wyloguj się
        </button>
      </div>
    </aside>
  );
}
