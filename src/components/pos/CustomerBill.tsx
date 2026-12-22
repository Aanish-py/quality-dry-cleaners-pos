import type { CSSProperties } from 'react';

export type BillItem = { qty: number; name: string; service: string; rate: number };

export type Bill = {
  billNo: string | number;
  customerName: string;
  date: string; // e.g. "22/12/2026"
  readyDate: string; // e.g. "26/12/2026"
  items: BillItem[];
  status: 'UNPAID' | 'PARTIAL' | 'PAID';
  totalAmount?: number;
  shopName?: string;
  shopAddress?: string;
  shopPhone?: string;
};

const INK = '#3d2b35';
const RED = '#b5123f';
const LINE = '#8d7b85';
const PAPER = '#fffdfb';
const FONT = 'var(--font-nunito), Nunito, sans-serif';
const SCRIPT = "var(--font-playfair), 'Playfair Display', Georgia, serif";

const DEFAULT_SHOP_NAME = 'Quality Dry Cleaners';
const DEFAULT_SHOP_PHONE = '98509 69858';
const DEFAULT_SHOP_ADDRESS = 'Shop No. 17, Riddhi Enclave, Viman Nagar, Pune - 411 014.';

const TERMS = [
  'Check all pockets before handing over your clothes.',
  'Stains, tears or burn marks on clothes may be missed by mistake when we receive them.',
  "We cannot guarantee that any stain will come out. Stained clothes are accepted at the customer's risk.",
  'We are not responsible for colour, embroidery, prints or buttons.',
  'Clothes will not be handed over without the receipt. If you lose it and someone else collects your clothes with it, we are not responsible.',
  'Your clothes may be ready late due to unavoidable reasons such as power cuts or machine breakdown.',
  'We are not responsible for clothes not collected within 3 months.',
  'Canvas fusing may come loose, for example in coats, jackets, shirt collars and cuffs.',
  'No colour guarantee on any garment.'
];

const cell: CSSProperties = {
  borderRight: `1px solid ${LINE}`,
  padding: '5px 6px',
  verticalAlign: 'top'
};
const lastCell: CSSProperties = { padding: '5px 6px', textAlign: 'right', verticalAlign: 'top' };
const head: CSSProperties = {
  borderRight: `1px solid ${LINE}`,
  borderBottom: `1px solid ${LINE}`,
  padding: '4px 6px'
};
const underline: CSSProperties = { borderBottom: `1px solid ${LINE}` };

export function BillPaper({ bill }: { bill: Bill }) {
  const computedTotal = bill.items.reduce((sum, i) => sum + i.qty * i.rate, 0);
  const total = bill.totalAmount ?? computedTotal;
  const paid = bill.status === 'PAID';

  const rawShopName = (bill.shopName || '').trim() || DEFAULT_SHOP_NAME;
  const [firstWord, ...restWords] = rawShopName.split(/\s+/);
  const restTitle = restWords.join(' ').toUpperCase();
  const phoneText = (bill.shopPhone || '').trim() || DEFAULT_SHOP_PHONE;
  const addrText = (bill.shopAddress || '').trim() || DEFAULT_SHOP_ADDRESS;

  return (
    <div style={{ border: `1.5px solid ${LINE}`, background: PAPER, color: INK, fontFamily: FONT }}>
      <div style={{ textAlign: 'right', padding: '6px 10px 0', fontSize: 12, fontWeight: 800 }}>
        Mob.: {phoneText}
      </div>
      <div style={{ textAlign: 'center', padding: '0 8px' }}>
        <span style={{ fontFamily: SCRIPT, fontStyle: 'italic', fontWeight: 700, fontSize: 32 }}>
          {firstWord}
        </span>
        {restTitle ? (
          <>
            {' '}
            <span style={{ fontSize: 14, fontWeight: 800, letterSpacing: 1 }}>{restTitle}</span>
          </>
        ) : null}
      </div>
      <div
        style={{
          margin: '2px 8px 0',
          padding: '4px 0',
          background: '#f4edf0',
          textAlign: 'center',
          fontSize: 11,
          fontWeight: 700
        }}
      >
        {addrText}
      </div>

      <div
        style={{
          padding: '8px 10px',
          fontSize: 12,
          fontWeight: 700,
          display: 'flex',
          flexDirection: 'column',
          gap: 6
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: 8
          }}
        >
          <span style={{ ...underline, flex: 1 }}>
            Name: <b>{bill.customerName}</b>
          </span>
          <span>
            Bill No.: <b style={{ fontSize: 20, color: RED, letterSpacing: 2 }}>{bill.billNo}</b>
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <span style={{ ...underline, flex: 1 }}>
            Date: <b>{bill.date}</b>
          </span>
          <span style={underline}>
            Approx Del. Date: <b>{bill.readyDate}</b>
          </span>
        </div>
      </div>

      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          tableLayout: 'fixed',
          borderTop: `1px solid ${LINE}`,
          fontSize: 12,
          fontWeight: 700
        }}
      >
        <thead>
          <tr style={{ fontSize: 11 }}>
            <th style={{ ...head, width: 34 }}>Qty.</th>
            <th style={head}>Particulars</th>
            <th style={{ ...head, width: 50 }}>Rate</th>
            <th style={{ ...head, borderRight: 0, width: 64 }}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {bill.items.map((item, index) => (
            <tr key={index}>
              <td style={{ ...cell, textAlign: 'center' }}>{item.qty}</td>
              <td style={cell}>{`${item.name} (${item.service})`}</td>
              <td style={{ ...cell, textAlign: 'right' }}>{item.rate}</td>
              <td style={lastCell}>{item.qty * item.rate}</td>
            </tr>
          ))}
          {/* empty ruled space, like the paper bill */}
          <tr style={{ height: 30 }}>
            <td style={cell} />
            <td style={cell} />
            <td style={cell} />
            <td />
          </tr>
        </tbody>
        <tfoot>
          <tr style={{ borderTop: `1px solid ${LINE}`, fontSize: 16 }}>
            <td
              colSpan={3}
              style={{
                borderRight: `1px solid ${LINE}`,
                padding: '6px 8px',
                textAlign: 'right',
                fontWeight: 800
              }}
            >
              Total
            </td>
            <td style={{ padding: 6, textAlign: 'right', fontWeight: 800 }}>₹{total}</td>
          </tr>
        </tfoot>
      </table>

      <div
        style={{
          borderTop: `1px solid ${LINE}`,
          padding: '7px 10px',
          background: paid ? '#e3f2ec' : '#fdecef',
          color: paid ? '#0b6b4d' : '#8f0e32',
          textAlign: 'center',
          fontSize: 14,
          fontWeight: 800,
          letterSpacing: 1
        }}
      >
        {bill.status}
      </div>
    </div>
  );
}

export function BillTerms({ fontSize = 11 }: { fontSize?: number }) {
  return (
    <div
      style={{
        border: `1.5px solid ${LINE}`,
        background: PAPER,
        color: INK,
        fontFamily: FONT,
        padding: '12px 14px'
      }}
    >
      <h2 style={{ margin: '0 0 6px', textAlign: 'center', fontSize: 14, fontWeight: 800 }}>
        Please note
      </h2>
      <ol
        style={{
          margin: 0,
          paddingLeft: 18,
          listStyle: 'decimal',
          fontSize,
          lineHeight: 1.45,
          fontWeight: 600
        }}
      >
        {TERMS.map((term) => (
          <li key={term}>{term}</li>
        ))}
      </ol>
      <div style={{ marginTop: 8, textAlign: 'center', fontSize: 12, fontWeight: 800 }}>
        Timings: 10:00 AM – 2:00 PM · 5:00 – 9:00 PM
        <br />
        Thursday Closed
      </div>
    </div>
  );
}

/** The copy that goes to the customer: bill plus terms. */
export default function CustomerBill({ bill }: { bill: Bill }) {
  return (
    <div
      style={{
        width: 420,
        maxWidth: '100%',
        boxSizing: 'border-box',
        padding: 14,
        background: '#fff',
        display: 'flex',
        flexDirection: 'column',
        gap: 12
      }}
    >
      <BillPaper bill={bill} />
      <BillTerms />
    </div>
  );
}
