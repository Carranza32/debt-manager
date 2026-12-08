'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { CircleNotch } from '@phosphor-icons/react';

export default function NuevaDeudaPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/deudas?nueva=true');
  }, [router]);

  return (
    <div className="flex h-64 items-center justify-center">
      <CircleNotch weight="bold" className="h-6 w-6 animate-spin text-primary" />
    </div>
  );
}
