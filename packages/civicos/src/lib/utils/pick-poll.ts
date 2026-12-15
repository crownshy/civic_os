/**
 * Which poll the mixed feed draws its next statement from: an index into
 * `candidates`, or -1 when every poll is out of statements.
 *
 * Weighted by statements left, so a big poll is not drained at the pace of a
 * small one and every question runs out at roughly the same time. A poll with a
 * statement on hand still gets a weight of one if Polis counts it as zero left.
 *
 * This is the proof-of-concept answer to cross-poll comment routing. Polis
 * routes well within one conversation; nothing routes across them yet.
 */
export function pickPoll(
	candidates: { hasStatement: boolean; remaining: number }[],
	random: () => number = Math.random
): number {
	const weights = candidates.map((candidate) =>
		candidate.hasStatement ? Math.max(1, candidate.remaining) : 0
	);
	const total = weights.reduce((sum, weight) => sum + weight, 0);
	if (total === 0) return -1;

	let target = random() * total;
	for (const [index, weight] of weights.entries()) {
		if (target < weight) return index;
		target -= weight;
	}
	return weights.findLastIndex((weight) => weight > 0);
}
