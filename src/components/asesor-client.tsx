'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowRight,
  CalendarBlank,
  CaretRight,
  CheckCircle,
  CircleNotch,
  Lightbulb,
  Sparkle,
  Warning,
} from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

interface AsesorClientProps {
  initialRecommendations: any[];
}

export default function AsesorClient({
  initialRecommendations,
}: AsesorClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [history, setHistory] = useState<any[]>(initialRecommendations);
  const [activeAdvice, setActiveAdvice] = useState<any | null>(
    initialRecommendations.length > 0 ? initialRecommendations[0] : null
  );

  const handleGenerate = () => {
    startTransition(async () => {
      const toastId = toast.loading(
        'Analizando tus ingresos, deudas y gastos...'
      );
      try {
        const response = await fetch('/api/asesor/generar', {
          method: 'POST',
        });

        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.error || 'Error al generar diagnóstico');
        }

        const data = await response.json();
        toast.success('Diagnóstico financiero listo', { id: toastId });

        const newRecord = {
          id: `temp-${Date.now()}`,
          tipo: 'priorizacion_deuda',
          contenido: data,
          created_at: new Date().toISOString(),
        };

        setHistory((prev) => [newRecord, ...prev]);
        setActiveAdvice(newRecord);
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'No se pudo generar el diagnóstico', {
          id: toastId,
        });
      }
    });
  };

  const selectActiveFromHistory = (advice: any) => {
    setActiveAdvice(advice);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const content = activeAdvice?.contenido;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground text-display">
            Asesor
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Diagnóstico personalizado basado en tus deudas, ingresos y gastos reales.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={isPending}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer disabled:opacity-60 self-start sm:self-auto"
        >
          {isPending ? (
            <>
              <CircleNotch weight="bold" className="h-4 w-4 animate-spin" />
              <span>Analizando...</span>
            </>
          ) : (
            <>
              <Sparkle weight="fill" className="h-4 w-4" />
              <span>Generar diagnóstico</span>
            </>
          )}
        </button>
      </div>

      {activeAdvice && content ? (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Main Diagnosis Column */}
          <div className="lg:col-span-8 space-y-6">
            <article className="apple-frost-hero overflow-hidden">
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-accent-foreground">
                        Prioridad recomendada
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(activeAdvice.created_at).toLocaleDateString(
                          'es-SV',
                          {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          }
                        )}
                      </span>
                    </div>
                    <h2 className="text-2xl font-bold text-foreground text-title pt-1">
                      {content.deuda_prioritaria || 'Sin deudas pendientes'}
                    </h2>
                  </div>

                  <Link
                    href="/deudas"
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-surface-secondary px-3.5 text-xs font-semibold text-foreground hover:bg-surface-tertiary apple-press self-start"
                  >
                    <span>Ir a Deudas</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <p className="text-sm text-foreground/90 leading-relaxed">
                  {content.razonamiento}
                </p>

                {/* Risk Alerts */}
                {Array.isArray(content.alertas) && content.alertas.length > 0 && (
                  <div className="space-y-2 pt-2">
                    {content.alertas.map((alerta: string, idx: number) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2.5 rounded-xl bg-destructive/10 border border-destructive/20 px-4 py-3 text-xs text-destructive"
                      >
                        <Warning weight="fill" className="h-4 w-4 shrink-0 mt-0.5" />
                        <p className="leading-relaxed">{alerta}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {content.resumen_general && (
                <div className="border-t border-border bg-surface-secondary/50 px-5 sm:px-6 py-3.5 flex items-center gap-2 text-xs font-medium text-success">
                  <CheckCircle weight="duotone" className="h-4 w-4 shrink-0" />
                  <span>{content.resumen_general}</span>
                </div>
              )}
            </article>

            {/* Actionable Tips */}
            {Array.isArray(content.consejos) && content.consejos.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-base font-semibold text-foreground text-title flex items-center gap-2">
                  <Lightbulb weight="duotone" className="h-4 w-4 text-warning" />
                  <span>Oportunidades de recorte</span>
                </h2>

                <div className="grid gap-4 sm:grid-cols-2">
                  {content.consejos.map((c: any, idx: number) => (
                    <div
                      key={idx}
                      className="apple-frost p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <h3 className="text-sm font-semibold text-foreground">
                          {c.titulo}
                        </h3>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {c.detalle}
                        </p>
                      </div>

                      {c.impacto_estimado && (
                        <div className="pt-3 border-t border-border flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">
                            Impacto estimado
                          </span>
                          <span className="rounded-full bg-emerald-500/12 px-2.5 py-0.5 font-semibold text-success text-numeric">
                            {c.impacto_estimado}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* History Sidebar */}
          <aside className="lg:col-span-4 space-y-3">
            <h2 className="text-base font-semibold text-foreground text-title">
              Historial de diagnósticos
            </h2>

            {history.length <= 1 ? (
              <div className="apple-frost p-5 text-xs text-muted-foreground leading-relaxed">
                Aquí aparecerán tus diagnósticos anteriores para comparar tu evolución cuando cambien tus ingresos o deudas.
              </div>
            ) : (
              <div className="apple-frost divide-y divide-border overflow-hidden max-h-[460px] overflow-y-auto">
                {history.map((adv) => {
                  const isActive = activeAdvice?.id === adv.id;
                  return (
                    <button
                      key={adv.id}
                      type="button"
                      onClick={() => selectActiveFromHistory(adv)}
                      className={cn(
                        'w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer',
                        isActive
                          ? 'bg-accent'
                          : 'hover:bg-surface-secondary/50'
                      )}
                    >
                      <div className="min-w-0">
                        <p
                          className={cn(
                            'text-xs font-semibold truncate',
                            isActive ? 'text-primary' : 'text-foreground'
                          )}
                        >
                          {adv.contenido?.deuda_prioritaria || 'Diagnóstico'}
                        </p>
                        <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                          <CalendarBlank className="h-3 w-3" />
                          <span>
                            {new Date(adv.created_at).toLocaleDateString(
                              'es-SV',
                              {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              }
                            )}
                          </span>
                        </p>
                      </div>
                      <CaretRight weight="bold" className="h-4 w-4 text-muted-foreground shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      ) : (
        <div className="apple-frost-hero p-12 text-center space-y-4 max-w-xl mx-auto">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-primary">
            <Sparkle weight="duotone" className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold text-foreground">
              Obtén un diagnóstico financiero
            </h2>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
              Analizaremos tus deudas, tasas, quincenas y hábitos de consumo para darte una ruta clara paso a paso.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isPending}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer disabled:opacity-60"
          >
            {isPending ? (
              <>
                <CircleNotch weight="bold" className="h-4 w-4 animate-spin" />
                <span>Analizando...</span>
              </>
            ) : (
              <>
                <Sparkle weight="fill" className="h-4 w-4" />
                <span>Generar primer diagnóstico</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
