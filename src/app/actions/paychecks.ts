'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { PaycheckFrequency } from '@/types/finance';

async function getAuthUser() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    throw new Error('No autorizado. Debes iniciar sesión.');
  }
  return { supabase, userId: user.id };
}

export async function obtenerQuincenas() {
  try {
    const { supabase, userId } = await getAuthUser();
    const { data, error } = await supabase
      .from('paychecks')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (error) {
      console.warn(`[Supabase Warn] Tabla paychecks: ${error.message}`);
      return [];
    }
    return data || [];
  } catch (err: any) {
    console.warn(`[Supabase Auth Warn] ${err.message}`);
    return [];
  }
}

export async function crearQuincena(data: {
  nombre: string;
  monto: number;
  dia_pago: number;
  frecuencia: PaycheckFrequency;
}) {
  const { supabase, userId } = await getAuthUser();

  const { error } = await supabase.from('paychecks').insert({
    user_id: userId,
    nombre: data.nombre,
    monto: data.monto,
    dia_pago: data.dia_pago,
    frecuencia: data.frecuencia,
    activa: true,
  });

  if (error) {
    if (error.message.includes('Could not find the table') || error.code === 'PGRST205' || error.code === '42P01') {
      throw new Error(`La tabla 'paychecks' aún no ha sido creada en Supabase. Por favor ejecuta el script de migración SQL en el SQL Editor de tu proyecto Supabase.`);
    }
    throw new Error(`Error al crear quincena: ${error.message}`);
  }

  revalidatePath('/');
  revalidatePath('/configuracion');
  revalidatePath('/ingresos');
}

export async function actualizarQuincena(
  id: string,
  data: {
    nombre: string;
    monto: number;
    dia_pago: number;
    frecuencia: PaycheckFrequency;
    activa: boolean;
  }
) {
  const { supabase, userId } = await getAuthUser();

  const { error } = await supabase
    .from('paychecks')
    .update({
      nombre: data.nombre,
      monto: data.monto,
      dia_pago: data.dia_pago,
      frecuencia: data.frecuencia,
      activa: data.activa,
    })
    .eq('id', id)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Error al actualizar quincena: ${error.message}`);
  }

  revalidatePath('/');
  revalidatePath('/configuracion');
  revalidatePath('/ingresos');
}

export async function eliminarQuincena(id: string) {
  const { supabase, userId } = await getAuthUser();

  const { error } = await supabase
    .from('paychecks')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Error al eliminar quincena: ${error.message}`);
  }

  revalidatePath('/');
  revalidatePath('/configuracion');
  revalidatePath('/ingresos');
}
