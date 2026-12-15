import { describe, it, expect } from 'vitest';
import {
  normalizeBirthInput, formatBirthDigits, partsToDigits, digitsToParts, birthDigitsError, birthReadable,
} from '../birth-date';

describe('생년월일 한 칸 입력', () => {
  it('숫자만 남기고 8자리까지', () => {
    expect(normalizeBirthInput('19950314')).toBe('19950314');
    expect(normalizeBirthInput('1995031499')).toBe('19950314');
    expect(normalizeBirthInput('1995.03.1')).toBe('1995031');
  });
  it('구분자가 있으면 월·일을 두 자리로 채운다', () => {
    expect(normalizeBirthInput('1995-3-14')).toBe('19950314');
    expect(normalizeBirthInput('1995. 3. 4')).toBe('19950304');
    expect(normalizeBirthInput('1995.3.14')).toBe('19950314');
    expect(normalizeBirthInput('1995.03.14')).toBe('19950314');
    expect(normalizeBirthInput('1995년 12월 1일')).toBe('19951201');
  });
  it('보여 줄 때 점을 넣는다', () => {
    expect(formatBirthDigits('')).toBe('');
    expect(formatBirthDigits('1995')).toBe('1995');
    expect(formatBirthDigits('19950')).toBe('1995.0');
    expect(formatBirthDigits('199503')).toBe('1995.03');
    expect(formatBirthDigits('1995031')).toBe('1995.03.1');
    expect(formatBirthDigits('19950314')).toBe('1995.03.14');
  });
  it('폼 상태와 오간다', () => {
    expect(partsToDigits({ year: '1995', month: '3', day: '14' })).toBe('19950314');
    expect(partsToDigits({ year: '1995', month: '', day: '' })).toBe('1995');
    expect(partsToDigits({ year: '', month: '3', day: '14' })).toBe('');
    expect(digitsToParts('19950304')).toEqual({ year: '1995', month: '3', day: '4' });
    expect(digitsToParts('199503')).toEqual({ year: '1995', month: '3', day: '' });
  });
  it('칸을 떠날 때 검사', () => {
    const today = new Date(2026, 11, 15);
    expect(birthDigitsError('19950314', 'solar', { today })).toBeNull();
    expect(birthDigitsError('', 'solar', { today })).toMatch(/8자리/);
    expect(birthDigitsError('199503', 'solar', { today })).toMatch(/모두/);
    expect(birthDigitsError('19951314', 'solar', { today })).toMatch(/01~12/);
    expect(birthDigitsError('19950230', 'solar', { today })).toMatch(/28일까지/);
    expect(birthDigitsError('20000229', 'solar', { today })).toBeNull();
    expect(birthDigitsError('19950230', 'lunar', { today })).toBeNull();
    expect(birthDigitsError('19950231', 'lunar', { today })).toMatch(/30일/);
    expect(birthDigitsError('18700101', 'solar', { today })).toMatch(/1880/);
    expect(birthDigitsError('18990101', 'solar', { today, minYear: 1900 })).toMatch(/1900/);
    expect(birthDigitsError('20270101', 'solar', { today })).toMatch(/오늘보다/);
  });
  it('확인 문구', () => {
    expect(birthReadable('19950314', 'solar')).toBe('1995년 3월 14일 (양력)');
    expect(birthReadable('19950314', 'lunar', true)).toBe('1995년 3월 14일 (음력 윤달)');
    expect(birthReadable('1995', 'solar')).toBeNull();
  });
});
