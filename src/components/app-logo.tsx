import Image from 'next/image';
import logoPicotelaria from '@/app/logo_picotelaria.png'; // Importar a imagem

export function AppLogo() {
  return (
    <div className="flex items-center justify-center shrink-0">
      <Image
        src={logoPicotelaria} // Usar a imagem importada
        alt="Picotelaria Logo"
        width={120}
        height={40}
        priority
        className="object-contain"
        style={{ height: 'auto' }}
      />
    </div>
  );
}
