import { obtenerObligacionesRecurrentes } from '@/app/actions/recurring-expenses';
import { ObligacionesClient } from '@/components/obligaciones-client';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Facturas fijas | DeudZero',
};

export default async function ObligacionesPage() {
  const expenses = await obtenerObligacionesRecurrentes();
  return <ObligacionesClient initialExpenses={expenses} />;
}
