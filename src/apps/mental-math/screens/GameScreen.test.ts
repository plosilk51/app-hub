import { applyKey, parseInput } from './GameScreen';

const type = (keys: string[]) => keys.reduce((s, k) => applyKey(s, k as never), '');

describe('answer input', () => {
  it('types digits, backspace, and ignores leading zeros', () => {
    expect(type(['0', '4', '2'])).toBe('42');
    expect(type(['4', '2', 'back'])).toBe('4');
  });
  it('handles decimals and the minus key', () => {
    expect(type(['.', '5'])).toBe('0.5');
    expect(type(['1', '.', '.', '5'])).toBe('1.5');
    expect(type(['2', '5', '-'])).toBe('-25');
    expect(type(['-', '-'])).toBe('');
    expect(parseInput('-25')).toBe(-25);
    expect(parseInput('-')).toBeNull();
    expect(parseInput('0.')).toBe(0);
  });
  it('caps the length', () => expect(type(Array(12).fill('9'))).toHaveLength(8));
  it('takes a longer cap for memory numbers', () =>
    expect(Array(14).fill('7').reduce((s: string, k) => applyKey(s, k as never, 12), '')).toHaveLength(12));
});
