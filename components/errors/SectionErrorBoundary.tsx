'use client';

import { catchError } from 'next/error';
import type { ErrorInfo } from 'next/error';
import { ErrorNotice } from '@/components/errors/ErrorNotice';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type SectionErrorProps = { title: string };

function SectionError({ title }: SectionErrorProps, { retry }: ErrorInfo) {
  return (
    <Card className="mb-10">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ErrorNotice onRetry={retry} />
      </CardContent>
    </Card>
  );
}

/** Keeps the rest of the page usable when one card fails. */
export const SectionErrorBoundary = catchError(SectionError);
