import { obtenerQuincenas } from '@/app/actions/paychecks';
import { IngresosClient } from '@/components/ingresos-client';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Ingresos | DeudZero',
};

export default async function IngresosPage() {
  const paychecks = await obtenerQuincenas();
  return <IngresosClient initialPaychecks={paychecks} />;
}
