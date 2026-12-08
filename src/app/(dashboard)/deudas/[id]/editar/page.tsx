'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { CircleNotch } from '@phosphor-icons/react';

export default function EditarDeudaPage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id;

  useEffect(() => {
    if (id) {
      router.replace(`/deudas/${id}?editar=true`);
    }
  }, [id, router]);

  return (
    <div className="flex h-64 items-center justify-center">
      <CircleNotch weight="bold" className="h-6 w-6 animate-spin text-primary" />
    </div>
  );
}
