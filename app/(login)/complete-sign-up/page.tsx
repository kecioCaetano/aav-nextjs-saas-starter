import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { AuthHeader } from '../AuthHeader';
import { CompleteSignupForm } from './CompleteSignupForm';

export const metadata = { robots: { index: false, follow: false } };

export default async function CompleteSignupPage() {
  const t = await getTranslations('SignupVerification');

  return (
    <main className="min-h-[100dvh] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <AuthHeader />
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        <p>{t('description')}</p>
        <CompleteSignupForm />
        <Link href="/sign-up" className="text-sm underline">{t('startAgain')}</Link>
      </div>
    </main>
  );
}
