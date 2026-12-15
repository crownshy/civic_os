<script lang="ts">
	import { Button } from '$lib/components/ui';
	import type { PolisVote } from '$lib/services/polis-api.svelte';
	import type { ListedStatement } from '$lib/services/polis-statements';

	type Props = {
		statement: ListedStatement;
		/** How the participant voted, once they have. */
		vote: PolisVote | undefined;
		disabled?: boolean;
		onVote: (vote: PolisVote) => void;
	};

	let { statement, vote, disabled = false, onVote }: Props = $props();

	const choices: { vote: PolisVote; label: string }[] = [
		{ vote: 'agree', label: 'AGREE' },
		{ vote: 'disagree', label: 'DISAGREE' },
		{ vote: 'pass', label: 'UNSURE' }
	];
</script>

<li class="flex flex-col gap-3 border-b border-muted-foreground/20 py-5 last:border-b-0">
	<p class="font-sans text-base text-foreground md:text-lg">{statement.text}</p>
	<div class="flex flex-wrap items-center gap-2">
		<span class="mr-2 font-mono text-sm font-medium text-muted-foreground uppercase">
			{statement.isSeed ? 'Host' : 'Participant'}
		</span>
		{#each choices as choice (choice.vote)}
			<Button
				size="sm"
				variant={vote === choice.vote ? 'primary' : 'pill'}
				{disabled}
				aria-pressed={vote === choice.vote}
				onclick={() => onVote(choice.vote)}
			>
				{choice.label}
			</Button>
		{/each}
	</div>
</li>
