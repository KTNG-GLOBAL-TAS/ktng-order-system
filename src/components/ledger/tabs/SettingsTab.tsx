'use client';

/** «Settings»: VAT, default markups, rounding, tolerance; how results are judged; import from the catalog; sample data. */
import { useEffect, useState } from 'react';
import { DatabaseZap, FlaskConical, Save, ShieldCheck, SlidersHorizontal, Trash2 } from 'lucide-react';
import type { LedgerConfig } from '@/lib/ledger/calc';
import { useLedger } from '../context';
import { parseNumber } from '../format';
import { Badge, Btn, Field, inputCls, Panel, T, cx } from '../ui';
import { loadSampleData, RulesExplainer } from './shared';

type Form = Record<keyof LedgerConfig, string>;
const KEYS: (keyof LedgerConfig)[] = ['vatRate', 'distRate', 'consRate', 'roundUnit', 'tol'];
const toForm = (c: LedgerConfig): Form => ({ vatRate: String(c.vatRate), distRate: String(c.distRate), consRate: String(c.consRate), roundUnit: String(c.roundUnit), tol: String(c.tol) });

export default function SettingsTab() {
  const ctx = useLedger();
  const { L, cfg, state, canWrite, call, refresh, toast, fail, confirm } = ctx;
  const [form, setForm] = useState<Form>(() => toForm(cfg));
  const [dirty, setDirty] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    if (!dirty) setForm(toForm(cfg));
  }, [cfg, dirty]);

  const labels: Record<keyof LedgerConfig, string> = { vatRate: L('sVat'), distRate: L('sDr'), consRate: L('sCr'), roundUnit: L('sRu'), tol: L('sTol') };

  const save = async () => {
    const c = Object.fromEntries(KEYS.map(k => [k, parseNumber(form[k], k !== 'roundUnit')])) as unknown as LedgerConfig;
    if (Object.values(c).some(v => !isFinite(v) || v < 0)) return setErr(L('sErrNum'));
    if (!(c.roundUnit >= 1)) return setErr(L('sErrRu'));
    setErr('');
    setBusy('save');
    try {
      await call('PUT', '/config', c);
      setDirty(false);
      await refresh();
      toast(L('sSaved'));
    } catch (e) {
      fail(e);
    } finally {
      setBusy('');
    }
  };

  const importCatalog = async () => {
    setBusy('import');
    try {
      const r = await call('POST', '/import', { unit: L('impUnit'), note: L('impNote') });
      await refresh();
      toast(r.products || r.distributors ? L('impDone', { p: r.products, d: r.distributors }) : L('impNone'));
    } catch (e) {
      fail(e);
    } finally {
      setBusy('');
    }
  };

  const loadSample = async () => {
    setBusy('sample');
    await loadSampleData(ctx);
    setBusy('');
  };

  const clearSample = async () => {
    if (!(await confirm(L('sampleClear'), L('sampleConfirm'), L('del')))) return;
    setBusy('clear');
    try {
      await call('DELETE', '/sample');
      await refresh();
      toast(L('sampleCleared'));
    } catch (e) {
      fail(e);
    } finally {
      setBusy('');
    }
  };

  const hasSample = [...state.products, ...state.distributors, ...state.orders, ...state.changes, ...state.prices].some(x => (x as { sample?: boolean }).sample);
  const tol = cfg.tol;
  const criteria: { tone: 'bad' | 'warn'; label: string; text: string }[] = [
    { tone: 'bad', label: L('stMissing'), text: L('critMissing') },
    { tone: 'bad', label: L('stOver'), text: L('critOver') },
    { tone: 'warn', label: L('stDev'), text: L('critDev', { t: tol }) },
    { tone: 'warn', label: L('stRef'), text: L('critRef', { t: tol }) },
  ];

  return (
    <>
      <Panel title={L('setTitle')} sub={L('setSub')} icon={SlidersHorizontal}>
        <div className="p-5 sm:p-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 items-end">
            {KEYS.map(k => (
              <Field key={k} label={labels[k]}>
                <input
                  className={cx(inputCls, 'tabular-nums')}
                  inputMode={k === 'roundUnit' ? 'numeric' : 'decimal'}
                  value={form[k]}
                  disabled={!canWrite}
                  onChange={e => {
                    setDirty(true);
                    setForm(f => ({ ...f, [k]: e.target.value }));
                  }}
                />
              </Field>
            ))}
          </div>
          {err && <p className="text-xs font-semibold text-red-400">{err}</p>}
          {canWrite && (
            <Btn variant="primary" icon={Save} busy={busy === 'save'} onClick={save}>
              {L('sSave')}
            </Btn>
          )}
        </div>
      </Panel>

      <RulesExplainer />

      <Panel title={L('critTitle')} icon={ShieldCheck} iconCls="text-emerald-400">
        <div className={T.wrap}>
          <table className={T.table}>
            <tbody className={T.body}>
              {criteria.map(c => (
                <tr key={c.label} className={T.row}>
                  <td className={cx(T.td, 'w-56 whitespace-nowrap')}>
                    <Badge tone={c.tone}>{c.label}</Badge>
                  </td>
                  <td className={cx(T.td, 'text-slate-300 leading-relaxed')}>{c.text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      {canWrite && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title={L('impTitle')} icon={DatabaseZap} iconCls="text-cyan-400">
            <div className="p-5 sm:p-6 space-y-4">
              <p className="text-xs text-slate-400 leading-relaxed">{L('impHint')}</p>
              <Btn icon={DatabaseZap} busy={busy === 'import'} onClick={importCatalog}>
                {L('impBtn')}
              </Btn>
            </div>
          </Panel>
          <Panel title={L('sampleTitle')} icon={FlaskConical} iconCls="text-amber-400">
            <div className="p-5 sm:p-6 space-y-4">
              <p className="text-xs text-slate-400 leading-relaxed">{L('sampleClearHint')}</p>
              <div className="flex flex-wrap gap-3">
                <Btn icon={FlaskConical} busy={busy === 'sample'} onClick={loadSample}>
                  {L('sampleLoad')}
                </Btn>
                <Btn variant="danger" icon={Trash2} busy={busy === 'clear'} disabled={!hasSample} onClick={clearSample}>
                  {L('sampleClear')}
                </Btn>
              </div>
            </div>
          </Panel>
        </div>
      )}
    </>
  );
}
