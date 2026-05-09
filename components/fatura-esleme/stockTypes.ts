/** Stok tipi enum (Item / ItemGroup `ItemType` alanı, 1–6). */
export const STOCK_TYPE_OPTIONS = [
  { value: 1, label: 'Hammadde' },
  { value: 2, label: 'Yarı mamüller' },
  { value: 3, label: 'Ürün' },
  { value: 4, label: 'Hizmet' },
  { value: 5, label: 'Sarf malzemesi' },
  { value: 6, label: 'Demirbaş' },
] as const;

export type StockTypeEnum = (typeof STOCK_TYPE_OPTIONS)[number]['value'];
