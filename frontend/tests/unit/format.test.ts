import {describe, expect, it} from 'vitest';
import {formatDuration, formatTotalDuration, isSafeMediaUrl, pluralizeTracks} from '@/src/shared/utils/format';

describe('format utilities', () => {
  it('formats track durations in mm:ss and hh:mm:ss', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(3661)).toBe('1:01:01');
    expect(formatDuration(-5)).toBe('0:00');
  });

  it('formats total playlist duration', () => {
    expect(formatTotalDuration(0)).toBe('0 мин');
    expect(formatTotalDuration(180)).toBe('3 мин');
    expect(formatTotalDuration(3900)).toBe('1 ч 5 мин');
  });

  it('pluralizes Russian track counts correctly', () => {
    expect(pluralizeTracks(1)).toBe('1 трек');
    expect(pluralizeTracks(3)).toBe('3 трека');
    expect(pluralizeTracks(11)).toBe('11 треков');
    expect(pluralizeTracks(22)).toBe('22 трека');
  });

  it('blocks unsafe javascript/data URLs', () => {
    expect(isSafeMediaUrl('javascript:alert(1)')).toBeNull();
    expect(isSafeMediaUrl('data:text/html,xss')).toBeNull();
    expect(isSafeMediaUrl('/src/assets/images/cover.jpg')).toBe('/src/assets/images/cover.jpg');
    expect(isSafeMediaUrl('https://cdn.soundflow.app/cover.jpg')).toBe('https://cdn.soundflow.app/cover.jpg');
  });
});
