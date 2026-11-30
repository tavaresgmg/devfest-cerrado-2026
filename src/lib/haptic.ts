// Vibração curta onde o navegador permite (Android). O iPhone não expõe háptico para a web
export const buzz = (pattern: number | number[] = 8) => navigator.vibrate?.(pattern);
