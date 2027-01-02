import Image from 'next/image';
import Link from 'next/link';
import { LanguageSwitcher } from '@/components/preferences/LanguageSwitcher';
import { FontScaleSwitcher } from '@/components/preferences/FontScaleSwitcher';

export function AuthHeader() {
  return (
    <header className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)_minmax(0,1.2fr)] items-center gap-2 sm:gap-4 [&_select]:w-full">
      <Link href="/" className="focus-ring min-w-0 rounded-sm">
        <Image
          src="/images/proller-logo.svg"
          alt="Proller"
          width={150}
          height={32}
          className="h-auto w-full max-w-[150px] dark:hidden"
        />
        <Image
          src="/images/proller-logo-dark.svg"
          alt="Proller"
          width={150}
          height={32}
          className="hidden h-auto w-full max-w-[150px] dark:block"
        />
      </Link>
      <div className="min-w-0 break-words">
        <LanguageSwitcher />
      </div>
      <div className="min-w-0 break-words">
        <FontScaleSwitcher />
      </div>
    </header>
  );
}
