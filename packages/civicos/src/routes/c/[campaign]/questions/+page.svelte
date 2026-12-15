<script lang="ts">
	import { resolve } from '$app/paths';
	import { AppShell } from '$lib/components/layout';
	import { Button, SiteHeader } from '$lib/components/ui';
	import QuestionCard from './QuestionCard.svelte';

	const { data } = $props();
	const campaign = $derived(data.campaign);
	const questions = $derived(data.questions);
	const votePath = $derived(resolve('/c/[campaign]/questions/vote', { campaign: campaign.slug }));
</script>

<AppShell border={false} class="max-w-none">
	<div class="flex h-full flex-col overflow-y-auto bg-background">
		<SiteHeader placeName={campaign.placeName} />

		<main class="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6 pt-6 pb-16 md:pt-10">
			<header class="flex flex-col gap-4">
				<h1
					class="font-display text-5xl leading-[2.75rem] font-medium tracking-display text-foreground md:text-6xl md:leading-[1.05]"
				>
					Community Q&amp;A
				</h1>
				<p class="font-sans text-base font-medium text-foreground md:text-lg">
					Explore what people have to say on each question, or vote on a mix of answers from all of
					them.
				</p>
				{#if questions.length > 0}
					<div>
						<Button href={votePath} size="md">SHARE YOUR THOUGHTS</Button>
					</div>
				{/if}
			</header>

			<section class="flex flex-col gap-4" aria-labelledby="questions-heading">
				<h2
					id="questions-heading"
					class="font-mono text-sm font-medium tracking-wide text-muted-foreground uppercase"
				>
					Questions ({questions.length})
				</h2>

				{#if data.unavailable}
					<p role="alert" class="font-sans text-base text-foreground">
						We couldn't load this Campaign's questions. Try again in a moment.
					</p>
				{:else if questions.length === 0}
					<p class="font-sans text-base text-muted-foreground">
						This Campaign has no open questions yet.
					</p>
				{:else}
					{#each questions as { poll, statements } (poll.stepId)}
						<QuestionCard {poll} {statements} campaignSlug={campaign.slug} />
					{/each}
				{/if}
			</section>
		</main>
	</div>
</AppShell>
