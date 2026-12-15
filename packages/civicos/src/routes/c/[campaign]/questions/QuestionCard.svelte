<script lang="ts">
	import { ArrowRight } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import type { OpenPoll } from '$lib/config/open-polls';
	import type { ListedStatement } from '$lib/services/polis-statements';

	type Props = {
		poll: OpenPoll;
		/** Null when Polis could not list them. */
		statements: ListedStatement[] | null;
		campaignSlug: string;
	};

	let { poll, statements, campaignSlug }: Props = $props();

	const href = $derived(
		resolve('/c/[campaign]/questions/[step]', { campaign: campaignSlug, step: poll.stepId })
	);

	const PREVIEW_COUNT = 2;
	const preview = $derived(statements?.slice(0, PREVIEW_COUNT) ?? []);
	const countLabel = $derived.by(() => {
		if (statements === null) return 'Responses unavailable';
		if (statements.length === 1) return '1 response';
		return `${statements.length} responses`;
	});
</script>

<a
	{href}
	class="group flex flex-col gap-3 rounded-xl border border-muted-foreground/20 bg-card p-5 transition-colors hover:border-foreground/40"
>
	<div class="flex items-start justify-between gap-4">
		<h2 class="font-display text-2xl leading-tight font-medium text-foreground">
			{poll.question}
		</h2>
		<ArrowRight
			class="mt-1 size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
			aria-hidden="true"
		/>
	</div>
	<p class="font-mono text-sm font-medium text-muted-foreground uppercase">{countLabel}</p>
	{#each preview as statement (statement.tid)}
		<p class="line-clamp-2 font-sans text-base text-foreground/80">“{statement.text}”</p>
	{/each}
</a>
