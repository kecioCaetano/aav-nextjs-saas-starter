'use client';

import { useState, type ComponentProps } from 'react';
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
  const [visible, setVisible] = useState(false);
  const actionLabel = t(visible ? 'hideField' : 'showField', { field: fieldLabel });

  return (
    <div className="flex items-center gap-2">
      <Input {...props} id={id} type={visible ? 'text' : 'password'} />
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-controls={id}
        aria-label={actionLabel}
        title={actionLabel}
        onClick={() => setVisible((previous) => !previous)}
      >
        {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </Button>
    </div>
  );
}
