'use client';

/** The dated base price history of one product; a price entered directly can be deleted, one from a bulk change is cancelled with it. */
import { History, Trash2 } from 'lucide-react';
import { useLedger } from '../context';
import { Badge, Btn, Modal, RowBtn, T, cx } from '../ui';

export default function HistoryDialog({ productId }: { productId: string }) {
  const { L, state, products, fmt, fp, vat, canWrite, call, refresh, toast, fail, close, confirm } = useLedger();
  const p = products[productId];
  if (!p) return null;
  const list = state.prices
    .filter(x => x.productId === productId)
    .sort((a, b) => b.validFrom.localeCompare(a.validFrom) || (b.createdAt || '').localeCompare(a.createdAt || ''));

  const remove = async (priceId: string) => {
    if (!(await confirm(L('rDelT'), L('rDelM'), L('del')))) return;
    try {
      await call('DELETE', '/prices/' + priceId);
      await refresh();
      toast(L('deleted'));
    } catch (e) {
      fail(e);
    }
  };

  return (
    <Modal wide icon={History} title={L('hTitle', { p: `${p.code} ${p.name}` })} onClose={close} footer={<><span className="flex-1" /><Btn onClick={close}>{L('close')}</Btn></>}>
      <div className="rounded-xl border border-white/5 overflow-hidden">
        <div className={T.wrap}>
          <table className={T.table}>
            <thead>
              <tr className={T.nestedHeadRow}>
                <th className={T.th}>{L('cFrom')}</th>
                <th className={cx(T.th, 'text-right')}>{L('lvStd')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cVat')}</th>
                <th className={cx(T.th, 'text-right')}>{L('cGross')}</th>
                <th className={cx(T.th, 'text-right')}>{L('rChg')}</th>
                <th className={T.th}>{L('cSrc')}</th>
                {canWrite && <th className={T.th} aria-label={L('del')} />}
              </tr>
            </thead>
            <tbody className={T.body}>
              {list.map((x, i) => {
                const older = list[i + 1];
                const ch = x.changeId ? state.changes.find(c => c.id === x.changeId) : null;
                return (
                  <tr key={x.id} className={T.row}>
                    <td className={cx(T.td, 'tabular-nums whitespace-nowrap')}>{x.validFrom}</td>
                    <td className={cx(T.td, T.num, 'font-bold text-slate-100')}>{fmt(x.supplyNet)}</td>
                    <td className={cx(T.td, T.num, 'text-slate-400')}>{fmt(vat(x.supplyNet))}</td>
                    <td className={cx(T.td, T.num)}>{fmt(x.supplyNet + vat(x.supplyNet))}</td>
                    <td className={cx(T.td, T.num)}>{older ? fp(x.supplyNet / older.supplyNet - 1) : '—'}</td>
                    <td className={cx(T.td, 'min-w-[180px]')}>
                      {ch ? (
                        <>
                          <Badge tone={ch.dir === 'down' ? 'ok' : 'bad'}>{L(ch.dir === 'down' ? 'down' : 'up')}</Badge> <span className="text-slate-300">{ch.title}</span>
                        </>
                      ) : (
                        <span className="text-slate-300">{x.note || L('direct')}</span>
                      )}
                    </td>
                    {canWrite && (
                      <td className={cx(T.td, 'text-right')}>
                        {!x.changeId && (
                          <RowBtn danger icon={Trash2} onClick={() => remove(x.id)}>
                            {L('del')}
                          </RowBtn>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-[11px] text-slate-500 font-semibold">{L('hHint')}</p>
    </Modal>
  );
}
