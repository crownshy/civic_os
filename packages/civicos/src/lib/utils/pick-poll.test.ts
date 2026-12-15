import { describe, expect, it } from 'vitest';
import { pickPoll } from './pick-poll';

describe('pickPoll', () => {
	it('answers -1 when no poll has a statement', () => {
		expect(pickPoll([{ hasStatement: false, remaining: 0 }])).toBe(-1);
		expect(pickPoll([])).toBe(-1);
	});

	it('never picks a poll without a statement on hand', () => {
		const candidates = [
			{ hasStatement: false, remaining: 50 },
			{ hasStatement: true, remaining: 1 }
		];

		expect(pickPoll(candidates, () => 0)).toBe(1);
		expect(pickPoll(candidates, () => 0.999)).toBe(1);
	});

	it('weights each poll by the statements it has left', () => {
		const candidates = [
			{ hasStatement: true, remaining: 3 },
			{ hasStatement: true, remaining: 1 }
		];

		expect(pickPoll(candidates, () => 0.5)).toBe(0);
		expect(pickPoll(candidates, () => 0.8)).toBe(1);
	});

	it('still offers the last statement of a poll Polis counts as empty', () => {
		expect(pickPoll([{ hasStatement: true, remaining: 0 }], () => 0.5)).toBe(0);
	});
});
