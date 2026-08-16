import { obtenerQuincenas } from '@/app/actions/paychecks';
import { IngresosClient } from '@/components/ingresos-client';

export const metadata = {
  title: 'Ingresos & Quincenas | Debt Manager',
};

export default async function IngresosPage() {
  const paychecks = await obtenerQuincenas();
  return <IngresosClient initialPaychecks={paychecks} />;
}
