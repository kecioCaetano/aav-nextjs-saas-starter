import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { AuthFrame } from '../AuthFrame';
import { CompleteSignupForm } from './CompleteSignupForm';

export const metadata = { robots: { index: false, follow: false } };

export default async function CompleteSignupPage() {
  const t = await getTranslations('SignupVerification');

  return (
    <AuthFrame title={t('title')}>
      <p className="mb-6 text-body-copy">{t('description')}</p>
      <CompleteSignupForm />
      <p className="mt-10 border-t border-hairline pt-5">
        <Link
          href="/sign-up"
          className="focus-ring rounded-sm text-sm font-semibold text-label underline underline-offset-4 hover:text-heading active:text-body-copy"
        >
          {t('startAgain')}
        </Link>
      </p>
    </AuthFrame>
  );
}
