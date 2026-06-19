'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { clearToken } from '@/lib/api';

export default function PmLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();

  const links = [
    { href: '/pm/it-workspace', label: 'Work Items' },
    { href: '/pm/releases', label: 'Releases' },
    { href: '/pm/score', label: 'Score' },
  ];

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">SpotOn Project Engine</div>
        <nav className="nav">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              style={{ fontWeight: path.startsWith(l.href) ? 700 : undefined }}
            >
              {l.label}
            </Link>
          ))}
          <button
            onClick={() => {
              clearToken();
              router.push('/login');
            }}
          >
            Logout
          </button>
        </nav>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
