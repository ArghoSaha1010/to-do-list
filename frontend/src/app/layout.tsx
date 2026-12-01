import type { Metadata } from 'next';
import { ThemeProvider } from '@/components/ThemeProvider';
import './styles.css';

export const metadata: Metadata = {
  title: 'Work Log',
  description: 'A calm place to organize your work and keep things moving.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body><ThemeProvider>{children}</ThemeProvider></body></html>;
}
