"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import { useForm, Controller, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, CheckCircle2, XCircle, AlertTriangle } from "lucide-react";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { reservaPendienteSchema, type ReservaPendienteFormValues } from "@/lib/schemas/reservas";
import { crearReservaPendiente } from "@/lib/actions/reservas";
import { ClienteSearch, type ClienteOption } from "@/components/clientes/ClienteSearch";
import { DateRangePicker, type BlockedRange } from "@/components/reservas/DateRangePicker";

// ── Types ─────────────────────────────────────────────────────────────────────

interface QuintaOption {
  id:               string;
  nombre:           string;
  colorHex:         string;
  capacidadAdultos: number;
  capacidadNinos:   number;
}

interface ReservaPendienteFormProps {
  quintas:       QuintaOption[];
  clientes:      ClienteOption[];
  defaultValues?: Partial<ReservaPendienteFormValues>;
}

// ── Field helpers ─────────────────────────────────────────────────────────────

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className="mb-1.5 block text-xs font-medium text-gray-700">
      {children} {required && <span className="text-red-500">*</span>}
    </label>
  );
}

function FieldError({ msg }: { msg?: string }) {
  return msg ? <p className="mt-1 text-xs text-red-500">{msg}</p> : null;
}

const inputBase =
  "w-full rounded-lg border px-3 py-2 text-sm text-gray-900 placeholder-gray-400 outline-none transition focus:ring-2 focus:ring-offset-0";
const inputCls = (err?: string) =>
  cn(
    inputBase,
    err
      ? "border-red-400 focus:ring-red-200"
      : "border-gray-300 focus:border-gray-400 focus:ring-gray-200",
  );

// ── Component ─────────────────────────────────────────────────────────────────

export function ReservaPendienteForm({
  quintas,
  clientes: initialClientes,
  defaultValues,
}: ReservaPendienteFormProps) {
  const router = useRouter();

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ReservaPendienteFormValues>({
    resolver:      zodResolver(reservaPendienteSchema),
    defaultValues: { tieneMascota: false, ...defaultValues },
  });

  const [disponibilidad, setDisponibilidad] = useState<
    null | "checking" | "disponible" | "ocupado"
  >(null);
  const [conflictoInfo, setConflictoInfo] = useState<string | null>(null);
  const [blockedRanges, setBlockedRanges] = useState<BlockedRange[]>([]);

  const [quintaId, fechaInicio, fechaFin] = watch(["quintaId", "fechaInicio", "fechaFin"]);

  const selectedQuinta = quintas.find((q) => q.id === quintaId);
  const quintaColor    = selectedQuinta?.colorHex ?? "#9ca3af";
  const maxPersonas    = selectedQuinta?.capacidadAdultos ?? 20;

  // ── Fetch blocked ranges when quinta changes ───────────────────────────────

  useEffect(() => {
    if (!quintaId) { setBlockedRanges([]); return; }

    const desde = new Date(Date.now() - 365 * 86400000).toISOString();
    const hasta = new Date(Date.now() + 365 * 86400000).toISOString();
    const params = new URLSearchParams({ quintaId, desde, hasta });

    fetch(`/api/reservas?${params}`)
      .then((r) => r.json())
      .then((data: { fechaInicio: string; fechaFin: string }[]) => {
        setBlockedRanges(
          data.map((r) => ({
            start: r.fechaInicio.substring(0, 10),
            end:   r.fechaFin.substring(0, 10),
          })),
        );
      })
      .catch(() => setBlockedRanges([]));
  }, [quintaId]);

  // ── Disponibilidad check ──────────────────────────────────────────────────

  const checkDisponibilidad = useCallback(
    async (qId: string, fi: string, ff: string) => {
      if (!qId || !fi || !ff) { setDisponibilidad(null); return; }
      setDisponibilidad("checking");
      setConflictoInfo(null);
      try {
        const params = new URLSearchParams({ quintaId: qId, desde: fi, hasta: ff });
        const res    = await fetch(`/api/reservas/disponibilidad?${params}`);
        const data   = await res.json();
        if (data.disponible) {
          setDisponibilidad("disponible");
        } else {
          setDisponibilidad("ocupado");
          const c   = data.conflicto;
          const fi2 = format(parseISO(c.fechaInicio), "d/MM/yy", { locale: es });
          const ff2 = format(parseISO(c.fechaFin),    "d/MM/yy", { locale: es });
          setConflictoInfo(`Ocupada por ${c.clienteNombre} (${fi2} – ${ff2})`);
        }
      } catch {
        setDisponibilidad(null);
      }
    },
    [],
  );

  useEffect(() => {
    const t = setTimeout(() => {
      if (quintaId && fechaInicio && fechaFin) {
        checkDisponibilidad(quintaId, fechaInicio, fechaFin);
      } else {
        setDisponibilidad(null);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [quintaId, fechaInicio, fechaFin, checkDisponibilidad]);

  // ── Submit ────────────────────────────────────────────────────────────────

  // Si la validación falla, avisar siempre (antes el botón "no hacía nada")
  const onInvalid = (errs: FieldErrors<ReservaPendienteFormValues>) => {
    const first = Object.values(errs)[0] as { message?: string } | undefined;
    toast.error(first?.message || "Revisá los datos: hay campos incompletos o inválidos.");
  };

  const enviando = useRef(false);

  const onSubmit = async (data: ReservaPendienteFormValues) => {
    if (enviando.current) return;
    if (disponibilidad === "ocupado") {
      toast.error("Las fechas seleccionadas están ocupadas.");
      return;
    }
    enviando.current = true;
    try {
      const result = await crearReservaPendiente(data);
      if (result.success) {
        toast.success("Reserva pendiente creada");
        router.push(`/reservas/${"data" in result ? result.data.id : ""}`);
      } else {
        toast.error(result.error);
      }
    } catch {
      toast.error("No se pudo guardar. Revisá tu conexión o volvé a iniciar sesión e intentá de nuevo.");
    } finally {
      enviando.current = false;
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6">

      {/* Warning banner */}
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p className="text-sm text-amber-800">
          Esta reserva bloqueará las fechas seleccionadas hasta que sea confirmada o cancelada.
        </p>
      </div>

      {/* ── 1. Quinta ──────────────────────────────────────────────── */}
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="mb-4 text-sm font-semibold text-gray-900">Quinta</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {quintas.map((q) => (
            <label
              key={q.id}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border-2 p-4 transition",
                quintaId === q.id
                  ? "border-gray-900 bg-gray-50"
                  : "border-gray-200 hover:border-gray-300",
              )}
            >
              <input type="radio" value={q.id} {...register("quintaId")} className="sr-only" />
              <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full" style={{ backgroundColor: q.colorHex }} />
              <div>
                <p className="text-sm font-semibold text-gray-900">{q.nombre}</p>
                <p className="mt-0.5 text-xs text-gray-500">
                  {q.capacidadAdultos} adultos{q.capacidadNinos > 0 ? ` · ${q.capacidadNinos} niños` : ""}
                </p>
              </div>
              {quintaId === q.id && (
                <CheckCircle2 className="ml-auto h-4 w-4 shrink-0 text-gray-900" />
              )}
            </label>
          ))}
        </div>
        <FieldError msg={errors.quintaId?.message} />
      </section>

      {/* ── 2. Cliente ─────────────────────────────────────────────── */}
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="mb-4 text-sm font-semibold text-gray-900">Cliente</h2>
        <Controller
          name="clienteId"
          control={control}
          render={({ field }) => (
            <ClienteSearch
              value={field.value ?? ""}
              onChange={field.onChange}
              initialClientes={initialClientes}
              error={errors.clienteId?.message}
            />
          )}
        />
      </section>

      {/* ── 3. Fechas (range picker) ────────────────────────────────── */}
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="mb-4 text-sm font-semibold text-gray-900">Fechas</h2>

        <input type="hidden" {...register("fechaInicio")} />
        <input type="hidden" {...register("fechaFin")} />

        <DateRangePicker
          startDate={fechaInicio ?? ""}
          endDate={fechaFin ?? ""}
          onChange={(start, end) => {
            setValue("fechaInicio", start, { shouldValidate: !!start });
            setValue("fechaFin",    end,   { shouldValidate: !!end });
          }}
          quintaColor={quintaColor}
          blockedRanges={blockedRanges}
          error={errors.fechaInicio?.message ?? errors.fechaFin?.message}
        />

        {disponibilidad && (
          <div
            className={cn(
              "mt-3 flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm",
              disponibilidad === "checking"   && "bg-gray-50 text-gray-500",
              disponibilidad === "disponible" && "bg-green-50 text-green-700",
              disponibilidad === "ocupado"    && "bg-red-50 text-red-700",
            )}
          >
            {disponibilidad === "checking"   && <Loader2 className="h-4 w-4 shrink-0 animate-spin" />}
            {disponibilidad === "disponible" && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            {disponibilidad === "ocupado"    && <XCircle className="h-4 w-4 shrink-0" />}
            <span>
              {disponibilidad === "checking"   && "Verificando disponibilidad…"}
              {disponibilidad === "disponible" && "Fechas disponibles"}
              {disponibilidad === "ocupado"    && `Fechas ocupadas · ${conflictoInfo}`}
            </span>
          </div>
        )}
      </section>

      {/* ── 4–5. Personas y mascota ─────────────────────────────────── */}
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="mb-4 text-sm font-semibold text-gray-900">Detalles</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label>Cantidad de personas</Label>
            <select
              {...register("cantidadPersonas", { setValueAs: (v) => (v === "" || v == null ? null : Number(v)) })}
              className={inputCls(errors.cantidadPersonas?.message)}
            >
              <option value="">— Seleccioná —</option>
              {Array.from({ length: maxPersonas }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>{n} persona{n !== 1 ? "s" : ""}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-3 pt-6">
            <Controller
              name="tieneMascota"
              control={control}
              render={({ field }) => (
                <input
                  id="tieneMascotaPendiente"
                  type="checkbox"
                  checked={field.value ?? false}
                  onChange={(e) => field.onChange(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-900"
                />
              )}
            />
            <label htmlFor="tieneMascotaPendiente" className="cursor-pointer select-none text-sm text-gray-700">
              ¿Trae mascota?
            </label>
          </div>
        </div>
      </section>

      {/* ── 6. Notas ───────────────────────────────────────────────── */}
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="mb-4 text-sm font-semibold text-gray-900">Notas</h2>
        <textarea
          {...register("notas")}
          rows={3}
          placeholder="Observaciones, requerimientos especiales…"
          className={cn(inputCls(errors.notas?.message), "resize-none")}
        />
      </section>

      {/* ── Actions ────────────────────────────────────────────────── */}
      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="rounded-lg border border-gray-200 px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSubmitting || disponibilidad === "ocupado"}
          className="flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Crear reserva pendiente
        </button>
      </div>
    </form>
  );
}
