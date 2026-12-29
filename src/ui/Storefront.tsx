// Магазин снаружи: за стеклом те же товары, что потом стоят на полке.
const WINDOW = [[0, 1, 2, 6, 8, 9], [11, 12, 13, 21, 23, 38]];
const STRIPE = 20, STRIPES = 14;

export const Storefront = () => (
  <svg class="front" viewBox="0 0 360 190" role="img" aria-label="Магазин «Продукты на Садовой»">
    <path d="M0 181h360v9H0z" fill="#c7d3e8" />
    <path d="M26 20h308v161H26z" fill="#fff" />
    <rect x="16" y="10" width="328" height="12" rx="4" fill="#c7d3e8" />
    <rect x="40" y="29" width="280" height="31" rx="7" fill="#174bc7" />
    <text x="180" y="50.4" text-anchor="middle" font-size="17.5" font-weight="700" fill="#fff">Продукты на Садовой</text>

    <rect x="40" y="88" width="204" height="86" rx="4" fill="#dcebff" />
    {WINDOW.map((row, y) => (
      <g key={y}>
        {row.map((i, k) => <use key={i} href={`#g${i}`} x={46 + k * 33} y={y ? 138 : 98} width="28" height="30.8" />)}
        <path d={`M40 ${y ? 169 : 129}h204v4H40z`} fill="#a9bbdb" />
      </g>
    ))}
    <path d="M66 88h22l-40 86H40v-30zM112 88h10l-40 86H72z" fill="#fff" opacity=".28" />
    <rect x="40" y="88" width="204" height="86" rx="4" fill="none" stroke="#121e35" stroke-width="3" />

    <rect x="260" y="88" width="60" height="93" rx="4" fill="#121e35" />
    <rect x="267" y="95" width="46" height="79" rx="2" fill="#dcebff" />
    <path d="M285 95h12l-30 56v-22z" fill="#fff" opacity=".45" />
    <rect x="304" y="130" width="3.6" height="20" rx="1.8" fill="#121e35" />
    <rect x="269.5" y="107" width="41" height="15" rx="3.5" fill="#fff" />
    <text x="290" y="117.6" text-anchor="middle" font-size="8.6" font-weight="700" fill="#174bc7">Открыто</text>

    {Array.from({ length: STRIPES }, (_, k) => (
      <path key={k} d={`M${40 + k * STRIPE} 66h${STRIPE}v17a${STRIPE / 2} ${STRIPE / 2} 0 0 1-${STRIPE} 0z`} fill={k % 2 ? '#fff' : '#3f74e6'} stroke="#121e35" stroke-opacity=".1" />
    ))}
    <path d="M36 62h288v6H36z" fill="#174bc7" />
  </svg>
);
