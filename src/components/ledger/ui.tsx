'use client';

/**
 * Price & discount ledger — the building blocks of its screens, made of the order system's own classes
 * (glass-panel / glass-input / btn-primary / btn-secondary from globals.css and the Tailwind patterns of the admin
 * and seller pages: tables of «Компании», modals and the delete confirmation of «Акции», toasts and KPI cards of the
 * seller console). Nothing here has colours or fonts of its own.
 */
import { useEffect, useRef, type ReactNode, type ButtonHTMLAttributes, type ComponentType } from 'react';
import { AlertCircle, Check, Info, Loader2, X, AlertTriangle } from 'lucide-react';
import { useTranslation } from '@/i18n/context';
import type { LedgerVariant } from './types';

type Icon = ComponentType<{ className?: string }>;

export const cx = (...parts: (string | false | null | undefined)[]): string => parts.filter(Boolean).join(' ');

/* ───────────── form controls ───────────── */

export const inputCls = 'w-full rounded-xl px-4 py-2.5 text-xs glass-input';
export const selectCls = 'w-full rounded-xl px-4 py-2.5 text-xs glass-input focus:bg-slate-900';
export const dateCls = 'w-full rounded-xl px-4 py-2.5 text-xs glass-input [color-scheme:dark]';
/** Compact controls inside a table row (order lines). */
export const cellInputCls = 'w-full rounded-lg px-3 py-2 text-xs glass-input';
export const labelCls = 'text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5';

export function Field({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block min-w-0', className)}>
      <span className={labelCls}>{label}</span>
      {children}
    </label>
  );
}

export function Checkbox({ checked, onChange, children, disabled }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; disabled?: boolean }) {
  return (
    <label className={cx('flex items-start gap-2.5 text-xs font-semibold text-slate-300', disabled ? 'opacity-60' : 'cursor-pointer')}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={e => onChange(e.target.checked)}
        className="mt-0.5 rounded border-slate-700 bg-slate-800 text-primary-focus h-4 w-4 flex-shrink-0"
      />
      <span className="min-w-0">{children}</span>
    </label>
  );
}

/* ───────────── buttons ───────────── */

type BtnVariant = 'primary' | 'secondary' | 'danger';

export function Btn({
  variant = 'secondary',
  icon: IconCmp,
  busy,
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; icon?: Icon; busy?: boolean }) {
  const look =
    variant === 'primary'
      ? 'btn-primary'
      : variant === 'danger'
        ? 'rounded-xl font-bold bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-all'
        : 'btn-secondary';
  return (
    <button
      type="button"
      {...rest}
      disabled={rest.disabled || busy}
      className={cx(look, 'inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed', className)}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : IconCmp ? <IconCmp className="h-4 w-4" /> : null}
      {children != null && <span>{children}</span>}
    </button>
  );
}

/** The small bordered buttons of a table row (edit / delete in «Компании»), here with a short label. */
export function RowBtn({
  icon: IconCmp,
  danger,
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: Icon; danger?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      aria-label={rest['aria-label'] ?? (typeof rest.title === 'string' ? rest.title : undefined)}
      className={cx(
        'inline-flex items-center gap-1.5 rounded-lg border text-[10px] font-bold transition-all whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed',
        children != null ? 'px-2.5 py-1.5' : 'p-1.5',
        danger
          ? 'border-red-500/20 bg-red-500/10 text-red-400 hover:bg-red-500/20'
          : 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white',
        className
      )}
    >
      {IconCmp && <IconCmp className="h-3.5 w-3.5" />}
      {children != null && <span>{children}</span>}
    </button>
  );
}

/* ───────────── badges, banners, toast ───────────── */

export type Tone = 'ok' | 'warn' | 'bad' | 'acc' | 'info' | 'neutral';

const BADGE: Record<Tone, string> = {
  ok: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  warn: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  bad: 'bg-red-500/10 text-red-400 border-red-500/20',
  acc: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
  info: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  neutral: 'bg-slate-800 text-slate-400 border-slate-700',
};

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap', BADGE[tone], className)}>
      {children}
    </span>
  );
}

const BANNER: Record<'ok' | 'warn' | 'bad' | 'info', { cls: string; icon: Icon }> = {
  ok: { cls: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400', icon: Check },
  warn: { cls: 'border-amber-500/25 bg-amber-500/10 text-amber-400', icon: AlertTriangle },
  bad: { cls: 'border-red-500/25 bg-red-500/10 text-red-400', icon: AlertCircle },
  info: { cls: 'border-indigo-500/25 bg-indigo-500/10 text-indigo-300', icon: Info },
};

export function Banner({ tone, children, action }: { tone: 'ok' | 'warn' | 'bad' | 'info'; children: ReactNode; action?: ReactNode }) {
  const b = BANNER[tone];
  const IconCmp = b.icon;
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={cx('rounded-xl border p-4 text-xs sm:text-sm flex items-center gap-3', b.cls)}>
      <IconCmp className="h-5 w-5 flex-shrink-0" />
      <span className="flex-1 min-w-0">{children}</span>
      {action}
    </div>
  );
}

export function Toast({ message, kind }: { message: string; kind: 'ok' | 'bad' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cx(
        'fixed top-6 right-6 z-[70] max-w-[calc(100vw-3rem)] rounded-2xl border px-4 py-3 text-xs font-bold shadow-2xl flex items-center gap-2 animate-fade-in',
        kind === 'ok' ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400' : 'border-red-500/30 bg-red-500/15 text-red-400'
      )}
    >
      {kind === 'ok' ? <Check className="h-4 w-4 flex-shrink-0" /> : <AlertCircle className="h-4 w-4 flex-shrink-0" />}
      <span>{message}</span>
    </div>
  );
}

/* ───────────── panels, tables, cards ───────────── */

export function Panel({
  title,
  sub,
  icon: IconCmp,
  iconCls = 'text-indigo-400',
  right,
  children,
  className,
}: {
  title?: ReactNode;
  sub?: ReactNode;
  icon?: Icon;
  iconCls?: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx('glass-panel rounded-3xl overflow-hidden border border-white/5', className)}>
      {title != null && (
        <div className="px-5 sm:px-6 py-4 border-b border-white/5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="font-bold text-slate-200 text-sm flex items-center gap-2">
            {IconCmp && <IconCmp className={cx('h-4 w-4', iconCls)} />}
            <span>{title}</span>
          </h3>
          {sub != null && <span className="text-[11px] font-semibold text-slate-500">{sub}</span>}
          {right != null && <div className="ml-auto flex items-center gap-2">{right}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Table classes of «Компании»: header row, body rows, cells; `num` right-aligns figures in tabular digits. */
export const T = {
  wrap: 'overflow-x-auto',
  table: 'w-full text-left border-collapse',
  headRow: 'border-b border-white/5 bg-slate-950/40 text-[10px] text-slate-400 uppercase tracking-wider font-extrabold',
  th: 'py-3.5 px-3 first:pl-5 last:pr-5 whitespace-nowrap',
  body: 'divide-y divide-white/5 text-xs',
  row: 'hover:bg-white/5 transition-all text-slate-300',
  td: 'py-3 px-3 first:pl-5 last:pr-5 align-top',
  num: 'text-right tabular-nums whitespace-nowrap',
  foot: 'border-t border-white/10 bg-slate-950/40 text-xs font-extrabold text-slate-200',
  sub: 'block text-[10px] font-semibold text-slate-500 tabular-nums whitespace-nowrap mt-0.5',
  code: 'font-mono text-slate-400 font-semibold',
  nestedHeadRow: 'border-b border-white/5 bg-slate-900/50 text-[10px] text-slate-500 uppercase tracking-wider font-extrabold',
};

const KPI_TONE: Record<string, { border: string; icon: string }> = {
  indigo: { border: 'border-l-indigo-500', icon: 'text-indigo-400' },
  cyan: { border: 'border-l-cyan-500', icon: 'text-cyan-400' },
  emerald: { border: 'border-l-emerald-500', icon: 'text-emerald-400' },
  amber: { border: 'border-l-amber-500', icon: 'text-amber-400' },
  primary: { border: 'border-l-primary', icon: 'text-primary' },
};

/** The KPI card of the seller console and the admin overview. */
export function Kpi({ label, value, sub, icon: IconCmp, tone }: { label: ReactNode; value: ReactNode; sub?: ReactNode; icon: Icon; tone: keyof typeof KPI_TONE }) {
  const k = KPI_TONE[tone];
  return (
    <div className={cx('glass-panel rounded-2xl p-5 border-l-4 min-w-0', k.border)}>
      <div className="flex justify-between items-start gap-2 text-slate-400">
        <span className="text-[10px] font-bold uppercase tracking-wider leading-snug">{label}</span>
        <IconCmp className={cx('h-4 w-4 flex-shrink-0', k.icon)} />
      </div>
      <span className="block mt-2 text-xl font-extrabold text-slate-100 tabular-nums truncate">{value}</span>
      {sub != null && <span className="block mt-1 text-[10px] text-slate-500 font-semibold tabular-nums">{sub}</span>}
    </div>
  );
}

/** A row of small figures (the metrics block of «Акции»), used for previews in the dialogs. */
const STATS_COLS: Record<number, string> = { 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-4', 6: 'sm:grid-cols-3 lg:grid-cols-6' };

export function Stats({ items }: { items: { label: ReactNode; value: ReactNode; tone?: 'default' | 'accent' }[] }) {
  return (
    <div className={cx('grid grid-cols-2 gap-2', STATS_COLS[items.length] || 'sm:grid-cols-4')}>
      {items.map((it, i) => (
        <div key={i} className="rounded-xl bg-slate-950/40 border border-white/5 px-3 py-2.5 min-w-0 flex flex-col justify-between gap-1">
          <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500 leading-snug">{it.label}</div>
          <div className={cx('text-sm font-extrabold tabular-nums truncate', it.tone === 'accent' ? 'text-primary-focus' : 'text-slate-100')}>{it.value}</div>
        </div>
      ))}
    </div>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <div className="flex h-64 w-full flex-col items-center justify-center text-foreground">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p className="mt-4 text-xs font-semibold text-slate-400">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: IconCmp, title, text, children }: { icon: Icon; title: ReactNode; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="glass-panel rounded-3xl border border-white/5 p-10 sm:p-12 text-center">
      <IconCmp className="h-10 w-10 text-slate-600 mx-auto mb-3" />
      <p className="text-sm text-slate-300 font-bold">{title}</p>
      {text != null && <p className="text-xs text-slate-500 mt-1.5 max-w-xl mx-auto leading-relaxed">{text}</p>}
      {children != null && <div className="mt-5 flex flex-wrap items-center justify-center gap-3">{children}</div>}
    </div>
  );
}

/* ───────────── modals ───────────── */

export function Modal({
  title,
  icon: IconCmp,
  wide,
  onClose,
  children,
  footer,
}: {
  title: ReactNode;
  icon?: Icon;
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useTranslation();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const first = box.current?.querySelector<HTMLElement>('[data-autofocus], input:not([type=checkbox]), select, textarea');
    const timer = setTimeout(() => first?.focus(), 30);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        className={cx('glass-panel rounded-3xl w-full flex flex-col max-h-[calc(100vh-2rem)] min-w-0', wide ? 'max-w-5xl' : 'max-w-xl')}
      >
        <div className="flex items-center justify-between gap-3 px-6 pt-6 pb-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2 min-w-0">
            {IconCmp && <IconCmp className="h-5 w-5 text-primary flex-shrink-0" />}
            <span className="truncate">{title}</span>
          </h3>
          <button type="button" onClick={onClose} className="p-1 hover:bg-white/5 rounded-lg transition-colors flex-shrink-0" aria-label={t('common.close')}>
            <X className="h-5 w-5 text-slate-400" />
          </button>
        </div>
        <div className="px-6 pb-5 overflow-y-auto space-y-4 min-w-0">{children}</div>
        {footer != null && <div className="px-6 py-4 border-t border-white/5 flex flex-wrap items-center gap-3">{footer}</div>}
      </div>
    </div>
  );
}

/** The delete confirmation of «Акции». */
export function ConfirmDialog({
  title,
  message,
  okLabel,
  cancelLabel,
  danger = true,
  onAnswer,
}: {
  title: string;
  message: string;
  okLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onAnswer: (yes: boolean) => void;
}) {
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ok.current?.focus();
  }, []);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in" onMouseDown={e => e.target === e.currentTarget && onAnswer(false)}>
      <div role="alertdialog" aria-modal="true" aria-label={title} className="glass-panel rounded-2xl p-6 w-full max-w-sm">
        <h3 className="text-base font-bold text-white mb-2">{title}</h3>
        <p className="text-sm text-slate-400 mb-5 leading-relaxed">{message}</p>
        <div className="flex gap-3">
          <button type="button" onClick={() => onAnswer(false)} className="btn-secondary flex-1 px-4 py-2 text-sm">
            {cancelLabel}
          </button>
          <button
            ref={ok}
            type="button"
            onClick={() => onAnswer(true)}
            className={cx(
              'flex-1 px-4 py-2 rounded-xl text-sm font-semibold transition-colors',
              danger ? 'bg-red-500/20 text-red-400 border border-red-500/20 hover:bg-red-500/30' : 'btn-primary'
            )}
          >
            {okLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ───────────── the console's own accents ───────────── */

/** Segmented navigation (the status filter of the seller console / the mobile admin menu), in the console's colour. */
export function Segmented<K extends string>({
  items,
  active,
  onSelect,
  variant,
  label,
}: {
  items: { key: K; label: string; icon: Icon }[];
  active: K;
  onSelect: (k: K) => void;
  variant: LedgerVariant;
  label: string;
}) {
  const on = variant === 'seller' ? 'bg-cyan-600 text-white shadow-glass-sm' : 'bg-primary text-white shadow-glass-sm';
  return (
    <div role="tablist" aria-label={label} className="flex w-fit max-w-full items-center gap-1 bg-slate-950/40 p-1.5 rounded-xl border border-white/5 overflow-x-auto select-none">
      {items.map(({ key, label: text, icon: IconCmp }) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={key === active}
          onClick={() => onSelect(key)}
          className={cx(
            'flex items-center gap-1.5 px-3 py-2 text-[11px] font-bold rounded-lg transition-all whitespace-nowrap',
            key === active ? on : 'text-slate-400 hover:text-white hover:bg-white/5'
          )}
        >
          <IconCmp className="h-3.5 w-3.5" />
          <span>{text}</span>
        </button>
      ))}
    </div>
  );
}
