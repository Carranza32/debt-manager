import { obtenerObligacionesRecurrentes } from '@/app/actions/recurring-expenses';
import { ObligacionesClient } from '@/components/obligaciones-client';

export const metadata = {
  title: 'Facturas Recurrentes | Debt Manager',
};

export default async function ObligacionesPage() {
  const expenses = await obtenerObligacionesRecurrentes();
  return <ObligacionesClient initialExpenses={expenses} />;
}
