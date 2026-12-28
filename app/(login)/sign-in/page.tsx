import { Suspense } from 'react';
import { Login } from '../Login';

export default function SignInPage() {
  return (
    <Suspense>
      <Login mode="signin" />
    </Suspense>
  );
}
