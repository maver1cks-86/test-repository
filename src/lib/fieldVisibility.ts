export function isEmptyFieldValue(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
}

export function shouldShowField(value: unknown, showWhenEmpty: boolean): boolean {
  return showWhenEmpty || !isEmptyFieldValue(value);
}
