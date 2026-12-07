import { describe, expect, it } from 'vitest';
import { safeHttpUrl } from './safeHttpUrl';

describe('safeHttpUrl', () => {
  it('returns null for empty / whitespace', () => {
    expect(safeHttpUrl(null)).toBeNull();
    expect(safeHttpUrl(undefined)).toBeNull();
    expect(safeHttpUrl('')).toBeNull();
    expect(safeHttpUrl('   ')).toBeNull();
  });

  it('allows http and https', () => {
    expect(safeHttpUrl('https://wupapa.ru/product/x')).toBe('https://wupapa.ru/product/x');
    expect(safeHttpUrl('http://localhost:3000/')).toBe('http://localhost:3000/');
  });

  it('rejects javascript / data / protocol-relative', () => {
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('data:text/html,hi')).toBeNull();
    expect(safeHttpUrl('//evil.example/phish')).toBeNull();
    expect(safeHttpUrl('ftp://files.example/a')).toBeNull();
  });

  it('rejects non-URL garbage', () => {
    expect(safeHttpUrl('not a url')).toBeNull();
  });
});
