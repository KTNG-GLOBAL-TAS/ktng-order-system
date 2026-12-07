'use client';

/** «Distributors»: the standard distributor and the others, their reference discount and orders. */
import { Pencil, Plus, Truck } from 'lucide-react';
import { useLedger } from '../context';
import { Badge, Btn, EmptyState, Panel, RowBtn, T, cx } from '../ui';
import { Hint, SampleBadge, ToolBar } from './shared';

export default function DistributorsTab() {
  const { L, state, distList, canWrite, open } = useLedger();
  const ds = distList();
  const newButton = canWrite && (
    <Btn variant="primary" icon={Plus} onClick={() => open({ kind: 'dist' })}>
      {L('distNew')}
    </Btn>
  );

  return (
    <>
      <ToolBar center actions={newButton}>
        <Hint>{L('hintDists')}</Hint>
      </ToolBar>
      {!ds.length ? (
        <EmptyState icon={Truck} title={L('dEmptyT')} text={L('dEmptyP')}>
          {newButton}
        </EmptyState>
      ) : (
        <Panel title={L('dCount', { n: ds.length })} icon={Truck} iconCls="text-cyan-400">
          <div className={T.wrap}>
            <table className={T.table}>
              <thead>
                <tr className={T.headRow}>
                  <th className={T.th}>{L('dist')}</th>
                  <th className={T.th}>{L('cType')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cRefrate')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cOrders')}</th>
                  <th className={T.th}>{L('memo')}</th>
                  {canWrite && <th className={T.th} aria-label={L('edit')} />}
                </tr>
              </thead>
              <tbody className={T.body}>
                {ds.map(d => (
                  <tr key={d.id} className={T.row}>
                    <td className={cx(T.td, 'font-bold text-slate-200 min-w-[180px]')}>
                      {d.name}
                      <SampleBadge on={d.sample} />
                    </td>
                    <td className={T.td}>{d.isStandard ? <Badge tone="acc">{L('stdDist')}</Badge> : <Badge tone="neutral">{L('general')}</Badge>}</td>
                    <td className={cx(T.td, T.num)}>{typeof d.refRate === 'number' && isFinite(d.refRate) ? d.refRate.toFixed(2) + '%' : '—'}</td>
                    <td className={cx(T.td, T.num)}>{state.orders.filter(o => o.distributorId === d.id).length}</td>
                    <td className={cx(T.td, 'text-slate-500')}>{d.note}</td>
                    {canWrite && (
                      <td className={cx(T.td, 'text-right')}>
                        <RowBtn icon={Pencil} title={L('dEditT')} onClick={() => open({ kind: 'dist', id: d.id })} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </>
  );
}
