// Сорок товаров, нарисованных из простых фигур. Поле 40×44, товар стоит на нижнем крае.

const shade = '<path d="M27 0h13v44H27z" fill="#0b1a33" opacity=".07"/>';
const clip = (id: string, shape: string, inner = ''): string =>
  `<clipPath id="c${id}">${shape}</clipPath><g clip-path="url(#c${id})">${inner}${shade}</g>`;
let n = 0;
/** Фигура, рисунок поверх неё и тень с правого бока. */
const solid = (d: string, fill: string, inner = ''): string =>
  clip(String(n++), `<path d="${d}"/>`, `<path d="${d}" fill="${fill}"/>${inner}`)
  + `<path d="${d}" fill="none" stroke="#0b1a33" stroke-opacity=".13" stroke-width=".9"/>`;

const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0): string => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const dot = (x: number, y: number, r: number, fill: string): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const line = (d: string, stroke: string, w = 1.6): string => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

const carton = (main: string, band: string, mark = ''): string =>
  solid('M8 14l5-9h14l5 9v28a1.6 1.6 0 0 1-1.6 1.6H9.6A1.6 1.6 0 0 1 8 42z', main, `${rect(8, 25, 24, 11, band)}${mark}`)
  + rect(12.5, 2.4, 15, 3.6, main, 1) + line('M8.4 14h23.2', 'rgba(11,26,51,.16)', 1);
const bottle = (liquid: string, cap: string, label: string, top = 5): string =>
  solid(`M16 ${top}h8v4c0 4 6 5 6 11v${26 - top}a2.6 2.6 0 0 1-2.6 2.6H12.6A2.6 2.6 0 0 1 10 41V${top + 15}c0-6 6-7 6-11z`, liquid, rect(8, 24, 24, 10, label))
  + rect(15, top - 3.6, 10, 4.2, cap, 1.2);
const cup = (main: string, lid: string, inner = ''): string =>
  solid('M9 17h22l-2.6 24a2.6 2.6 0 0 1-2.6 2.6H14.2A2.6 2.6 0 0 1 11.6 41z', main, inner) + rect(7, 12.6, 26, 5, lid, 1.6);
const bag = (main: string, inner = '', top = main): string =>
  solid('M9 8h22c0 8 2.4 16 2.4 33a2.6 2.6 0 0 1-2.6 2.6H9.2A2.6 2.6 0 0 1 6.6 41C6.6 24 9 16 9 8z', main, inner) + rect(8, 4.6, 24, 4.4, top, 1);
const box = (main: string, inner = '', y = 11): string =>
  solid(`M7 ${y + 1.6}A1.6 1.6 0 0 1 8.6 ${y}h22.8a1.6 1.6 0 0 1 1.6 1.6V42a1.6 1.6 0 0 1-1.6 1.6H8.6A1.6 1.6 0 0 1 7 42z`, main, inner);
const loaf = (crust: string, cut: string): string =>
  solid('M4.6 29.6C2.4 21 9 16.6 20 16.6S37.6 21 35.4 29.6V41a2.6 2.6 0 0 1-2.6 2.6H7.2A2.6 2.6 0 0 1 4.6 41z', crust, line('M12 22.5l3 5M19 21l3 5M26 22.5l3 5', cut, 2));
const round = (x: number, y: number, r: number, fill: string): string =>
  solid(`M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0z`, fill);
const grains = (fill: string): string => `<ellipse cx="20" cy="29" rx="8.4" ry="8" fill="#fff"/><ellipse cx="20" cy="30.4" rx="7" ry="5.8" fill="${fill}"/>`;

/** В том же порядке, что и GOODS. */
export const ICONS: string[] = [
  carton('#fff', '#3f7de0', `${line('M14 30.6c2-2 4 2 6 0s4-2 6 0', '#fff', 2)}`),                                        // молоко
  carton('#e7f4ea', '#58b06c', dot(20, 30.5, 3.2, '#fff')),                                                              // кефир
  cup('#fff', '#ee5f86', `${rect(8, 26, 24, 9, '#fbd3de')}${dot(20, 30.4, 3.4, '#e8365f')}${line('M20 27v-1.6', '#3d9950', 1.6)}`), // йогурт
  box('#fff', `${rect(7, 24, 26, 12, '#4a90d9')}${dot(20, 30, 3.6, '#fff')}`, 20),                                       // творог
  cup('#f3f7ff', '#4f7fd6', rect(8, 27, 24, 8, '#4f7fd6')),                                                              // сметана
  box('#ffe08a', `${rect(7, 31, 26, 5, '#f2b632')}${line('M12 27.6h10', '#c98d12', 1.8)}`, 23),                          // масло сливочное
  solid('M4 43.6V31.4L29 18.6c4 1.2 7 5 7 11.4v13.6z', '#ffd257', `${dot(14, 37, 2.8, '#eeb02c')}${dot(25, 32, 3.4, '#eeb02c')}${dot(28, 40, 2.2, '#eeb02c')}`), // сыр
  `${[9, 20, 31].map(x => `<ellipse cx="${x}" cy="27.4" rx="5" ry="6.6" fill="#f6d9b8"/>`).join('')}${solid('M2.6 30h34.8l-2 11a3 3 0 0 1-3 2.6H7.6a3 3 0 0 1-3-2.6z', '#a9b7c9', line('M14.4 33v7M25.6 33v7', '#93a3b8', 1.4))}`, // яйца
  loaf('#e9b872', '#c98d45'),                                                                                            // хлеб белый
  loaf('#8d5a35', '#6b4124'),                                                                                            // хлеб ржаной
  `<g transform="rotate(-38 20 29)">${solid('M1 30.5C1 25 8 22.5 20 22.5S39 25 39 30.5 32 38 20 38 1 36 1 30.5z', '#e2a65a', line('M9 26l3 5M16 25l3 5.4M23 25l3 5.4M30 26l2.6 4.4', '#bd7f34', 1.8))}</g>`, // батон
  `<path d="M7 17c1 14 8 23.4 23 24.4 3 .2 5-1.4 4.6-3.2-.3-1.2-1.6-1.6-3-2C21.6 33 16 26 14.6 16.4c-.3-2-1-3.4-3.6-3.2S7 15 7 17z" fill="#ffd23f"/><path d="M13 15.6c1.8 10 8 18 18 21.4" fill="none" stroke="#dfae1e" stroke-width="1.6" stroke-linecap="round"/><path d="M8.6 14.6l.4-4 3-.4 1 3.6z" fill="#7a5a1c"/>`, // бананы
  `${round(20, 31, 12.4, '#dd3b3b')}<path d="M20 20.4c0-3 1-5.4 3-6.8" fill="none" stroke="#7a4a21" stroke-width="2" stroke-linecap="round"/><path d="M22.6 15.6c3-3.4 7-3 8.4-2-1.4 3.4-5.4 4.4-8.4 2z" fill="#4caf50"/><circle cx="15.4" cy="27" r="2.6" fill="#fff" opacity=".35"/>`, // яблоки
  `${round(20, 32, 11.6, '#e8452c')}<path d="M20 21.6l-6.6 1.6 4 2.6-1 4 3.6-2.8 3.6 2.8-1-4 4-2.6z" fill="#3f9b46"/><path d="M20 22v-3.4" stroke="#3f9b46" stroke-width="2" stroke-linecap="round"/>`, // помидоры
  `<g transform="rotate(-24 20 31)">${solid('M3 27.6c0-4 4-6 17-6s17 2 17 6-4 6-17 6-17-2-17-6z', '#57a639', line('M9 25.6h4M18 28.6h4M27 25.6h4M12 30.4h3M25 30.6h3', '#3f7f27', 1.6))}</g><g transform="rotate(-8 20 38)">${solid('M4 38.4c0-3.6 4-5.2 16-5.2s16 1.6 16 5.2-4 5.2-16 5.2-16-1.6-16-5.2z', '#6cbb49', line('M10 37h4M19 40h4M28 37h3', '#4c9331', 1.6))}</g>`, // огурцы
  `<ellipse cx="13" cy="35.4" rx="10" ry="8" fill="#c99a5b"/><ellipse cx="28" cy="36" rx="9.4" ry="7.5" fill="#b98848"/><ellipse cx="21" cy="26.6" rx="9.6" ry="7.6" fill="#d6aa6c"/>${dot(18, 25, 1, '#a87a3e')}${dot(24, 28.4, 1, '#a87a3e')}${dot(10, 36, 1, '#9c7038')}${dot(30, 35, 1, '#96692f')}`, // картофель
  `<path d="M20 14c1.6 5.6 13 8.6 13 18.4C33 39.6 27 43.6 20 43.6S7 39.6 7 32.4C7 22.6 18.4 19.6 20 14z" fill="#d98b2b"/><path d="M20 17c-1 6-6 10-6 16.4 0 4 2 8 4 10M20 17c1 6 6 10 6 16.4 0 4-2 8-4 10" fill="none" stroke="#b36d18" stroke-width="1.4"/><path d="M20 15l-1.4-4M20 15l1.8-4.6" stroke="#b9a06a" stroke-width="1.8" stroke-linecap="round"/>`, // лук
  solid('M4 21a3 3 0 0 1 3-3h26a3 3 0 0 1 3 3v19.6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z', '#fbe4dd', [10, 16.7, 23.4, 30].map(x => `<rect x="${x - 2.7}" y="21.6" width="5.4" height="18.6" rx="2.7" fill="#e07a5f"/>`).join('')), // сосиски
  `<g transform="rotate(-20 20 32)">${solid('M3 32c0-5.6 2.6-8.6 6-8.6h22c3.4 0 6 3 6 8.6s-2.6 8.6-6 8.6H9c-3.4 0-6-3-6-8.6z', '#e48b9a', rect(12, 22, 10, 20, '#c9586e'))}<ellipse cx="31.5" cy="32" rx="4.6" ry="7.6" fill="#f7c4cc"/></g>`, // колбаса варёная
  `<path d="M14.6 31.6L6.4 39.8" stroke="#fff" stroke-width="5.4" stroke-linecap="round"/><path d="M14.6 31.6L6.4 39.8" stroke="#0b1a33" stroke-opacity=".13" stroke-width="6.4" stroke-linecap="round" fill="none"/><path d="M14.6 31.6L6.8 39.4" stroke="#fdf6ea" stroke-width="5" stroke-linecap="round"/>${dot(4.8, 37.4, 3, '#fdf6ea')}${dot(8.8, 41, 2.8, '#fdf6ea')}`
    + solid('M12.4 33.8c-3.4-6.4-.6-15.6 6.6-19.6 7-3.8 14.6-1.8 17.2 3.6 2.8 6-.8 13.2-7.2 16.2-5.6 2.6-10.8 3.2-13.4 2.8-1.6-.2-2.6-1.6-3.2-3z', '#f1b98a', line('M20 19.6c3-2.6 7.6-2.8 10-.6', '#fbdcbc', 2.2)), // курица
  bag('#4c8fd8', `${rect(5, 15, 30, 6, '#fff')}<ellipse cx="20" cy="31.5" rx="10" ry="8" fill="#e9f3ff"/>${[[15.5, 30], [23, 28.5], [20, 34.5], [26, 34]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="3.6" ry="2.8" fill="#f3dcb4" stroke="#d9b987" stroke-width=".8"/>`).join('')}`), // пельмени
  bottle('#bfe3ff', '#2f7de1', '#fff'),                                                                                  // вода 1,5
  solid('M15 6h10v5c8 1 10 5 10 11v18.6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V22c0-6 2-10 10-11z', '#aed9fb', `${rect(4, 24, 32, 10, '#fff')}${line('M10 29h20', '#2f7de1', 2)}`) + rect(14, 2.4, 12, 4.4, '#2f7de1', 1.2), // вода 5
  bottle('#ff9f3f', '#fff', '#fff3e0'),                                                                                  // газировка
  carton('#ffb52e', '#fff', `${dot(20, 30.4, 4, '#ff8a00')}${line('M20 27l1.6-1.6', '#3f9b46', 1.8)}`),           // сок
  bottle('#7a4422', '#f2c230', '#f7e3b0'),                                                                               // квас
  bottle('#d98a3a', '#3f9b46', '#eaf6e6', 9),                                                                            // чай холодный
  `<path d="M11 24h18l-6.6 18.2c-.8 2-4 2-4.8 0z" fill="#e2a65a"/><path d="M14.6 29l9.4 8M25.4 29l-9.4 8" stroke="#bd7f34" stroke-width="1.2"/><path d="M8.6 23.6c0-3 2-4.4 3.4-4.8C12 13 15 9.6 20 9.6s8 3.4 8 9.2c1.4.4 3.4 1.8 3.4 4.8 0 1.6-1.4 2.4-3 2.4H11.6c-1.6 0-3-.8-3-2.4z" fill="#fff4e4"/><path d="M23 11c3 1.6 4 4.4 3.6 8.4" fill="none" stroke="#f0d9b8" stroke-width="1.8" stroke-linecap="round"/>`, // мороженое
  bottle('#f6cf3c', '#e9a400', '#fff'),                                                                                  // масло подсолнечное
  bag('#eef3fb', `${rect(5, 22, 30, 12, '#d23c4b')}${line('M12 28h16', '#fff', 2.2)}`, '#d7e2f3'),                      // сахар
  bag('#f5ead6', `${rect(5, 22, 30, 12, '#7d9f3a')}${line('M20 24.6v7M17 26.6l3 2 3-2', '#fff', 1.6)}`, '#e6d7bb'), // мука
  bag('#a5673f', grains('#7b4a2a')),                                                                                     // гречка
  bag('#e8534f', grains('#f4efe2')),                                                                                     // рис
  bag('#3f77c9', `<ellipse cx="20" cy="29" rx="8.4" ry="8" fill="#fff"/>${line('M15 26l3 2-1 3M21 24.6l3 1.6-1.4 3M17.6 33l3.4-1M23.6 32.6l2.6-1.8', '#e8b84a', 2.2)}`), // макароны
  box('#2f6b4f', `${rect(7, 20, 26, 13, '#f4ead2')}<path d="M15 24h8v3.6a4 4 0 0 1-8 0zM23 25h2.4v2H23" fill="#8a4b22"/>`, 13), // чай чёрный
  solid('M9 16h22v25a2.6 2.6 0 0 1-2.6 2.6H11.6A2.6 2.6 0 0 1 9 41z', '#6a3f22', rect(8, 24, 24, 11, '#f0c14b')) + rect(8, 10.6, 24, 6, '#2c2320', 1.6), // кофе
  `<g transform="rotate(-9 20 30)">${solid('M8 15.6h24v28H8z', '#6b3f8f', rect(8, 24, 24, 9, '#f3e3ff'))}<path d="M9.6 9.6h20.8v6.6H9.6z" fill="#7a4a28"/><path d="M16.6 9.6v6.6M23.6 9.6v6.6" stroke="#5a341a" stroke-width="1.2"/></g>`, // шоколад
  box('#f0b14a', `${dot(20, 29, 8, '#fff')}${dot(20, 29, 6.6, '#d79a52')}${dot(18, 27, 1.1, '#7a4a28')}${dot(22.6, 28.6, 1.1, '#7a4a28')}${dot(19.4, 31.6, 1.1, '#7a4a28')}`, 15), // печенье
  bag('#ffcc2e', `<path d="M11 27c4-6 14-6 18 0-3 7-15 7-18 0z" fill="#fff3c4"/>${line('M14 27c3-3 9-3 12 0', '#e3a51c', 1.6)}`, '#e8b012'), // чипсы
  box('#fff', `${rect(7, 14, 26, 8, '#f08a4b')}<ellipse cx="15" cy="35" rx="6" ry="4" fill="#efb866"/><ellipse cx="25.6" cy="35.6" rx="6" ry="4" fill="#e6a850"/><ellipse cx="20" cy="30" rx="6" ry="4" fill="#f4c47a"/>`, 14), // сырники
];
