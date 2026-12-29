import type {Column} from '../../components/ui/DataTable';
import {StatusLabel} from '../../components/ui/StatusLabel';
import {formatCurrency,toPersianDigits} from '../../utils/format';
type Row={code:string;title:string;party:string;startDate:string;endDate:string;amount:number;owner:string;reviewStatus:string;expiryDaysLeft:number};
export function contractColumns<T extends Row>(settings:{currencyUnit:'تومان'|'ریال'}):Column<T>[] {
return [
            { key: 'code', header: 'کد قرارداد', render: (r) => <span className="font-mono">{r.code}</span> },
            { key: 'title', header: 'عنوان قرارداد', render: (r) => <span className="font-semibold">{r.title}</span> },
            { key: 'party', header: 'طرف قرارداد', render: (r) => r.party },
            { key: 'dates', header: 'شروع و پایان', render: (r) => <span className="tabular-nums">{r.startDate} تا {r.endDate}</span> },
            { key: 'amount', header: 'مبلغ قرارداد', sortable: true, sortValue: (r) => r.amount, render: (r) => <span className="font-semibold tabular-nums">{formatCurrency(r.amount, settings.currencyUnit)}</span> },
            { key: 'owner', header: 'مسئول پرونده', render: (r) => r.owner },
            { key: 'status', header: 'وضعیت بررسی', render: (r) => <StatusLabel label={r.reviewStatus} /> },
            {
              key: 'expiry',
              header: 'هشدار انقضا',
              render: (r) =>
                r.expiryDaysLeft < 0 ? <span className="text-rose-500">منقضی شده</span> : r.expiryDaysLeft <= 30 ? (
                  <span className="text-xs font-semibold text-[#D64545] dark:text-[#F26B6B] tabular-nums">
                    {toPersianDigits(r.expiryDaysLeft)} روز مانده
                  </span>
                ) : (
                  <span className="text-xs text-[#667085] tabular-nums">{toPersianDigits(r.expiryDaysLeft)} روز</span>
                ),
            },
          ];
}
