import { Suspense } from 'react';
import { Login } from '../Login';

export default function SignUpPage() {
  return (
    <Suspense>
      <Login mode="signup" />
    </Suspense>
  );
}
