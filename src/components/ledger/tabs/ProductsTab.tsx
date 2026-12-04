'use client';

/** «Products & rules»: products, their own markups and fixed amounts, the base price in force today. */
import { Package, Pencil, Plus } from 'lucide-react';
import { useLedger } from '../context';
import { todayIso } from '../format';
import { Badge, Btn, Panel, RowBtn, T, cx } from '../ui';
import { EmptyGuide, Hint, SampleBadge, ToolBar } from './shared';

export default function ProductsTab() {
  const { L, prodList, priceAt, cfg, fmt, canWrite, open } = useLedger();
  const ps = prodList(true);
  const today = todayIso();
  const isNum = (v: unknown): v is number => typeof v === 'number' && isFinite(v);

  return (
    <>
      <ToolBar
        center
        actions={
          canWrite && (
            <Btn variant="primary" icon={Plus} onClick={() => open({ kind: 'product' })}>
              {L('productNew')}
            </Btn>
          )
        }
      >
        <Hint>{L('hintProducts')}</Hint>
      </ToolBar>
      {!ps.length ? (
        <EmptyGuide />
      ) : (
        <Panel title={L('prCount', { n: ps.length })} sub={L('prRules')} icon={Package} iconCls="text-emerald-400">
          <div className={T.wrap}>
            <table className={T.table}>
              <thead>
                <tr className={T.headRow}>
                  <th className={T.th}>{L('cCode')}</th>
                  <th className={T.th}>{L('cName')}</th>
                  <th className={T.th}>{L('cUnit')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cDr')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cCr')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cDf')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cCf')}</th>
                  <th className={cx(T.th, 'text-right')}>{L('cToday')}</th>
                  <th className={T.th}>{L('cState')}</th>
                  {canWrite && <th className={T.th} aria-label={L('edit')} />}
                </tr>
              </thead>
              <tbody className={T.body}>
                {ps.map(p => {
                  const pr = priceAt(p.id, today);
                  return (
                    <tr key={p.id} className={T.row}>
                      <td className={cx(T.td, T.code, 'whitespace-nowrap')}>{p.code}</td>
                      <td className={cx(T.td, 'font-semibold text-slate-200 min-w-[160px]')}>
                        {p.name}
                        <SampleBadge on={p.sample} />
                      </td>
                      <td className={T.td}>{p.unit}</td>
                      <td className={cx(T.td, T.num)}>{isNum(p.distRate) ? `${p.distRate}%` : <span className="text-slate-500">{L('pctDflt', { r: cfg.distRate })}</span>}</td>
                      <td className={cx(T.td, T.num)}>{isNum(p.consRate) ? `${p.consRate}%` : <span className="text-slate-500">{L('pctDflt', { r: cfg.consRate })}</span>}</td>
                      <td className={cx(T.td, T.num)}>{isNum(p.distFixed) ? fmt(p.distFixed) : '—'}</td>
                      <td className={cx(T.td, T.num)}>{isNum(p.consFixed) ? fmt(p.consFixed) : '—'}</td>
                      <td className={cx(T.td, T.num, 'font-bold text-slate-100')}>{pr ? fmt(pr.supplyNet) : <Badge tone="bad">{L('none')}</Badge>}</td>
                      <td className={T.td}>{p.active === false ? <Badge tone="neutral">{L('inactive')}</Badge> : <Badge tone="ok">{L('active')}</Badge>}</td>
                      {canWrite && (
                        <td className={cx(T.td, 'text-right')}>
                          <RowBtn icon={Pencil} title={L('pEditT')} onClick={() => open({ kind: 'product', id: p.id })} />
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
