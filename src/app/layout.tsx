import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { SettingsProvider } from '@/components/SettingsProvider';
import { AppShell } from '@/components/AppShell';
import { BiometricLock } from '@/components/BiometricLock';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Ledgerly — Every Loan. Every Payment. Every Detail.',
  description:
    'Personal lending and repayment management platform with independent QAR and INR accounts.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="antialiased">
        <SettingsProvider>
          <BiometricLock>
            <AppShell>{children}</AppShell>
          </BiometricLock>
        </SettingsProvider>
      </body>
    </html>
  );
}
