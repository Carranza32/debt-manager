-- ============================================================
-- RPC: registrar_pago
-- Permite registrar un abono a una deuda de forma atómica y consistente.
-- ============================================================

CREATE OR REPLACE FUNCTION registrar_pago(
  p_debt_id UUID,
  p_monto NUMERIC,
  p_fecha DATE,
  p_nota TEXT DEFAULT ''
) RETURNS VOID AS $$
DECLARE
  v_user_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'No autorizado. Se requiere sesión activa.';
  END IF;

  -- 1. Insertar el registro de pago
  INSERT INTO payments (debt_id, user_id, monto, fecha, nota)
  VALUES (p_debt_id, v_user_id, p_monto, p_fecha, NULLIF(p_nota, ''));

  -- 2. Reducir el saldo actual de la deuda asegurando que no baje de 0
  UPDATE debts
  SET saldo_actual = GREATEST(saldo_actual - p_monto, 0)
  WHERE id = p_debt_id AND user_id = v_user_id;

  -- 3. Si el saldo llegó a 0, marcar la deuda como inactiva (liquidada)
  UPDATE debts
  SET activa = FALSE
  WHERE id = p_debt_id AND user_id = v_user_id AND saldo_actual = 0;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
