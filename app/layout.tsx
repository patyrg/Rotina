import type { Metadata, Viewport } from 'next';
import { Fraunces, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-fraunces',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Caderno — Planner Pessoal Minimalista',
  description:
    'Planner pessoal minimalista e sem julgamentos para hábitos, treinos, estudos, estante de livros, marmitas e visão.',
  openGraph: {
    title: 'Caderno — Planner Pessoal Minimalista',
    description:
      'Planner pessoal minimalista e sem julgamentos para hábitos, treinos, estudos, estante de livros, marmitas e visão.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Caderno — Planner Pessoal Minimalista',
    description:
      'Planner pessoal minimalista e sem julgamentos para hábitos, treinos, estudos, estante de livros, marmitas e visão.',
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F6F3EE' },
    { media: '(prefers-color-scheme: dark)', color: '#1C1D1B' },
  ],
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="pt-BR"
      className={`${fraunces.variable} ${plusJakarta.variable}`}
      suppressHydrationWarning
    >
      <body
        className="min-h-screen bg-[#F6F3EE] text-[#262422] dark:bg-[#1C1D1B] dark:text-[#EDE8DF] antialiased selection:bg-[#B85D43]/20 selection:text-[#8E412B] dark:selection:bg-[#D1785E]/25 dark:selection:text-[#F2CFC4]"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
