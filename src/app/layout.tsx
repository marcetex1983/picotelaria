
import type {Metadata} from 'next';
import Image from 'next/image';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import bilugatesLogo from '@/app/b_bilugates_logo.png';
import picoFundo from '@/app/pico_fundo.jpg';
import { headers } from 'next/headers';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Picotelaria APP',
  description: 'Gerencie seus clientes e produtos da Picotelaria',
  icons: {
    icon: '/logo_picotelaria.png',
  },
};

export default async function RootLayout({ // Changed to async function
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headersList = headers(); // headers() can now be used directly
  const nextUrlHeader = headersList.get('next-url') || '';
  let pathname = '';

  // next-url might be a full URL or just a pathname
  if (nextUrlHeader) {
    if (nextUrlHeader.startsWith('/')) {
      pathname = nextUrlHeader;
    } else {
      try {
        pathname = new URL(nextUrlHeader).pathname;
      } catch (e) {
        console.warn('Could not parse next-url as a full URL:', nextUrlHeader, e);
        // Fallback if it's a malformed URL but might be usable as a path
        if (nextUrlHeader.includes('/') && !nextUrlHeader.includes('://')) {
             const pathParts = nextUrlHeader.split('/');
             if (pathParts.length > 1 && pathParts[0] === '') { // Check if it looks like /path
                pathname = nextUrlHeader;
             }
        }
      }
    }
  }

  const isLoginPage = pathname === '/login';

  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=PT+Sans:wght@400;700&display=swap" rel="stylesheet" />
        <link rel="icon" href="/logo_picotelaria.png" sizes="any" />
      </head>
      <body className="font-body antialiased">
        <div
          style={{ backgroundImage: `url(${picoFundo.src})` }}
          className="fixed inset-0 z-[-1] bg-cover bg-center opacity-10"
        />
        <div className="relative z-0 flex flex-col min-h-screen">
          <div className={cn({ 'flex-grow': !isLoginPage })}> {/* Conditional flex-grow */}
            {children}
          </div>
          <Toaster />
          <footer className="py-4 px-6 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
            <Image src={bilugatesLogo} alt="Bilugates AI Studio Logo" width={20} height={20} className="object-contain" style={{ height: 'auto' }} />
            <span>2025 | Bilugates AI STUDIO</span>
          </footer>
          <p className="pb-4 text-xs text-muted-foreground text-center max-w-md mx-auto">
            Provérbios 16:3: "Consagre ao Senhor tudo o que você faz, e os seus planos serão bem-sucedidos"
          </p>
        </div>
      </body>
    </html>
  );
}
