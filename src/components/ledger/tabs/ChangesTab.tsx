'use client';

/** «Price changes»: bulk increases / decreases from a date; cancelling one removes its prices and restores its fixed amounts. */
import { useState } from 'react';
import { Plus, TrendingUp, Undo2 } from 'lucide-react';
import { useLedger } from '../context';
import { Badge, Btn, EmptyState, Panel, RowBtn, T, cx } from '../ui';
import { Hint, SampleBadge, ToolBar } from './shared';
import { openChange } from './PricesTab';

export default function ChangesTab() {
  const ctx = useLedger();
  const { L, state, fmt, nameOf, canWrite, confirm, call, refresh, toast, fail } = ctx;
  const [busyId, setBusyId] = useState('');

  const list = [...state.changes].sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));

  const cancelChange = async (id: string) => {
    const c = state.changes.find(x => x.id === id);
    if (!c) return;
    const n = state.prices.filter(p => p.changeId === id).length;
    if (!(await confirm(L('ccT'), L('ccM', { t: c.title, d: c.date, n }), L('ccOk')))) return;
    setBusyId(id);
    try {
      await call('DELETE', '/changes/' + id);
      await refresh();
      toast(L('ccDone'));
    } catch (e) {
      fail(e);
    } finally {
      setBusyId('');
    }
  };

  const newButton = canWrite && (
    <Btn variant="primary" icon={Plus} onClick={() => openChange(ctx)}>
      {L('changeNew')}
    </Btn>
  );

  return (
    <>
      <ToolBar center actions={newButton}>
        <Hint>{L('hintChanges')}</Hint>
      </ToolBar>
      {!list.length ? (
        <EmptyState icon={TrendingUp} title={L('chEmptyT')} text={L('chEmptyP')}>
          {newButton}
        </EmptyState>
      ) : (
        <Panel title={L('chHist')} icon={TrendingUp} iconCls="text-amber-400">
          <div className={T.wrap}>
            <table className={T.table}>
              <thead>
                <tr className={T.headRow}>
                  <th className={T.th}>{L('cEff')}</th>
                  <th className={T.th}>{L('cTitle')}</th>
                  <th className={T.th}>{L('cType')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cChange')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cTargets')}</th>
                  <th className={T.th}>{L('cFixadj')}</th>
                  <th className={T.th}>{L('cCreated')}</th>
                  {canWrite && <th className={T.th} aria-label={L('cancel')} />}
                </tr>
              </thead>
              <tbody className={T.body}>
                {list.map(c => {
                  const cnt = state.prices.filter(p => p.changeId === c.id).length;
                  return (
                    <tr key={c.id} className={T.row}>
                      <td className={cx(T.td, 'tabular-nums whitespace-nowrap')}>{c.date}</td>
                      <td className={cx(T.td, 'font-semibold text-slate-200 min-w-[180px]')}>
                        {c.title}
                        <SampleBadge on={c.sample} />
                      </td>
                      <td className={T.td}>{c.dir === 'down' ? <Badge tone="ok">{L('down')}</Badge> : <Badge tone="bad">{L('up')}</Badge>}</td>
                      <td className={cx(T.td, T.num, 'font-bold text-slate-200')}>
                        {c.dir === 'down' ? '−' : '+'}
                        {c.method === 'pct' ? `${c.value}%` : `${fmt(c.value)} UZS`}
                      </td>
                      <td className={cx(T.td, T.num)}>{L('nItems', { n: cnt })}</td>
                      <td className={T.td}>{c.adjustFixed ? L('yes') : '—'}</td>
                      <td className={cx(T.td, 'text-slate-400 whitespace-nowrap')}>
                        {nameOf(c.createdBy)}
                        <span className={T.sub}>{(c.createdAt || '').slice(0, 10)}</span>
                      </td>
                      {canWrite && (
                        <td className={cx(T.td, 'text-right')}>
                          <RowBtn danger icon={Undo2} disabled={busyId === c.id} onClick={() => cancelChange(c.id)}>
                            {L('cancel')}
                          </RowBtn>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </>
  );
}
