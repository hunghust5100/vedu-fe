import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Footer } from './Footer';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

export function AppShell() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-white text-[#202124]">
      <Header onMobileMenuToggle={() => setMobileMenuOpen((prev) => !prev)} />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar
          mobileOpen={mobileMenuOpen}
          onMobileClose={() => setMobileMenuOpen(false)}
        />

        <div className="flex flex-1 min-w-0 flex-col bg-white">
          <main className="flex-1 overflow-y-auto p-6">
            <div className="mx-auto max-w-[1280px]">
              <Outlet />
            </div>
          </main>
          <Footer />
        </div>
      </div>
    </div>
  );
}
