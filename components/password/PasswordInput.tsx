'use client';

import { useState } from 'react';
import type { ComponentProps } from 'react';
import { useTranslations } from 'next-intl';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type PasswordInputProps = Omit<ComponentProps<typeof Input>, 'id' | 'type'> & {
  id: string;
  fieldLabel: string;
};

export function PasswordInput({
  id,
  fieldLabel,
  ...props
}: PasswordInputProps) {
  const t = useTranslations('PasswordVisibility');
  const [isVisible, setIsVisible] = useState(false);
  const actionLabel = t(isVisible ? 'hideField' : 'showField', { field: fieldLabel });

  return (
    <div className="flex items-center gap-2">
      <Input {...props} id={id} type={isVisible ? 'text' : 'password'} />
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-controls={id}
        aria-label={actionLabel}
        title={actionLabel}
        onClick={() => setIsVisible((previous) => !previous)}
      >
        {isVisible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </Button>
    </div>
  );
}
