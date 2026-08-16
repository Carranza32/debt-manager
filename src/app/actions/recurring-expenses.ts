'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { RecurringFrequency } from '@/types/finance';

async function getAuthUser() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    throw new Error('No autorizado. Debes iniciar sesión.');
  }
  return { supabase, userId: user.id };
}

export async function obtenerObligacionesRecurrentes() {
  try {
    const { supabase, userId } = await getAuthUser();
    const { data, error } = await supabase
      .from('recurring_expenses')
      .select('*')
      .eq('user_id', userId)
      .order('dia_vencimiento', { ascending: true });

    if (error) {
      console.warn(`[Supabase Warn] Tabla recurring_expenses: ${error.message}`);
      return [];
    }
    return data || [];
  } catch (err: any) {
    console.warn(`[Supabase Auth Warn] ${err.message}`);
    return [];
  }
}

export async function crearObligacionRecurrente(data: {
  nombre: string;
  monto: number;
  dia_vencimiento: number;
  frecuencia: RecurringFrequency;
  category_id?: string | null;
  es_esencial?: boolean;
}) {
  const { supabase, userId } = await getAuthUser();

  const { error } = await supabase.from('recurring_expenses').insert({
    user_id: userId,
    nombre: data.nombre,
    monto: data.monto,
    dia_vencimiento: data.dia_vencimiento,
    frecuencia: data.frecuencia,
    category_id: data.category_id || null,
    es_esencial: data.es_esencial ?? true,
    activa: true,
  });

  if (error) {
    if (error.message.includes('Could not find the table') || error.code === 'PGRST205' || error.code === '42P01') {
      throw new Error(`La tabla 'recurring_expenses' aún no ha sido creada en Supabase. Por favor ejecuta el script de migración SQL en el SQL Editor de tu proyecto Supabase.`);
    }
    throw new Error(`Error al crear obligación recurrente: ${error.message}`);
  }

  revalidatePath('/');
  revalidatePath('/obligaciones');
}

export async function actualizarObligacionRecurrente(
  id: string,
  data: {
    nombre: string;
    monto: number;
    dia_vencimiento: number;
    frecuencia: RecurringFrequency;
    category_id?: string | null;
    es_esencial?: boolean;
    activa: boolean;
  }
) {
  const { supabase, userId } = await getAuthUser();

  const { error } = await supabase
    .from('recurring_expenses')
    .update({
      nombre: data.nombre,
      monto: data.monto,
      dia_vencimiento: data.dia_vencimiento,
      frecuencia: data.frecuencia,
      category_id: data.category_id || null,
      es_esencial: data.es_esencial ?? true,
      activa: data.activa,
    })
    .eq('id', id)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Error al actualizar obligación recurrente: ${error.message}`);
  }

  revalidatePath('/');
  revalidatePath('/obligaciones');
}

export async function eliminarObligacionRecurrente(id: string) {
  const { supabase, userId } = await getAuthUser();

  const { error } = await supabase
    .from('recurring_expenses')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Error al eliminar obligación recurrente: ${error.message}`);
  }

  revalidatePath('/');
  revalidatePath('/obligaciones');
}
