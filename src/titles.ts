// Compare Arabic and Latin titles loosely: no diacritics, unified letter forms, no leading "ال".
export function normalizeTitle(value: string) {
  return value.toLowerCase().normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640\u0300-\u036f]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').split(' ').filter(Boolean).map(w => w.replace(/^(و?)ال(?=\p{L}{2})/u, '$1')).join(' ')
}
