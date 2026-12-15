<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { AppShell } from '$lib/components/layout';
	import { Button, InfoBar } from '$lib/components/ui';
	import ComposeScreen from '$lib/components/compose/ComposeScreen.svelte';
	import VotingScreen from '$lib/components/voting/VotingScreen.svelte';
	import VotingSkeleton from '$lib/components/voting/VotingSkeleton.svelte';
	import type { PolisVote } from '$lib/services/polis-api.svelte';
	import type { KnownParticipant } from '$lib/services/participant';
	import { fileStatementAux } from '$lib/services/statement-aux';
	import type { Campaign } from '$lib/config/campaign';
	import type { OpenPoll } from '$lib/config/open-polls';
	import { MixedFeed } from './mixed-feed.svelte';

	// Read once: the feed holds a Polis client per poll for the whole visit.
	const campaign: Campaign = page.data.campaign;
	const participant: KnownParticipant = page.data.knownParticipant;
	const openPolls: OpenPoll[] = page.data.openPolls;
	const placeName = campaign.placeName;
	const listPath = resolve('/c/[campaign]/questions', { campaign: campaign.slug });

	const feed = new MixedFeed(openPolls, participant.userId ?? `bloom-anon-${crypto.randomUUID()}`);
	onMount(() => {
		feed.start();
	});

	let votesCast = $state(0);
	let composing = $state(false);

	async function handleVote(vote: PolisVote) {
		if (await feed.vote(vote)) votesCast += 1;
	}

	/**
	 * A statement written from the feed answers the question on screen, so it
	 * goes into that question's poll and is filed under that poll's step.
	 */
	async function handleCompose(text: string): Promise<boolean> {
		const current = feed.current;
		if (!current) return false;

		let submitted: Awaited<ReturnType<typeof current.polis.submitStatement>>;
		try {
			submitted = await current.polis.submitStatement(text);
		} catch {
			return false;
		}
		if (submitted) {
			await fileStatementAux(page.data.api, {
				workflowStepId: current.poll.stepId,
				polisId: current.poll.polisId,
				...submitted,
				text,
				visibleTid: current.statement.tid
			});
		}
		return true;
	}

	const backToQuestions = () => goto(listPath);
</script>

<AppShell border={false} class={composing ? undefined : 'max-w-none'}>
	{#if composing && feed.current}
		<ComposeScreen
			question={feed.current.poll.question}
			{placeName}
			onSubmit={handleCompose}
			onBack={() => (composing = false)}
		/>
	{:else if feed.current}
		<VotingScreen
			{placeName}
			question={feed.current.poll.question}
			statementText={feed.current.statement.txt}
			statementId={feed.current.statement.tid}
			remaining={feed.remaining}
			total={feed.remaining + votesCast}
			loading={feed.current.polis.loading}
			error={feed.current.polis.error}
			onVote={handleVote}
			onEnd={backToQuestions}
			onCompose={() => (composing = true)}
			showCompose={page.data.participation.asks.contribute}
			campaignSlug={campaign.slug}
		/>
	{:else if feed.finished}
		<div class="flex h-full flex-col bg-background">
			<InfoBar {placeName} onEnd={backToQuestions} />
			<div class="flex flex-1 flex-col items-center justify-center gap-6 px-10 text-center">
				<p role={feed.unreachable ? 'alert' : 'status'} class="font-sans text-lg text-foreground">
					{#if feed.unreachable}
						We couldn't load the questions. Check your connection and try again.
					{:else if votesCast > 0}
						You've voted on every answer so far. Check back as more come in.
					{:else}
						There's nothing new to vote on right now.
					{/if}
				</p>
				<Button href={listPath} size="md">SEE ALL QUESTIONS</Button>
			</div>
		</div>
	{:else}
		<VotingSkeleton {placeName} question="" />
	{/if}
</AppShell>
