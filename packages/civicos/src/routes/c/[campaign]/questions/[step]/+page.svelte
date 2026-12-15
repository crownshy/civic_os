<script lang="ts">
	import { onMount } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import { ArrowLeft } from '@lucide/svelte';
	import { AppShell } from '$lib/components/layout';
	import { Button, SiteHeader } from '$lib/components/ui';
	import ComposeScreen from '$lib/components/compose/ComposeScreen.svelte';
	import PolisApi, { type PolisVote } from '$lib/services/polis-api.svelte';
	import { polisBaseUrl } from '$lib/services/open-polls';
	import { readOwnVotes, type ListedStatement } from '$lib/services/polis-statements';
	import { fileStatementAux } from '$lib/services/statement-aux';
	import StatementRow from './StatementRow.svelte';

	const { data } = $props();
	const campaign = $derived(data.campaign);
	const poll = $derived(data.poll);
	const listPath = $derived(resolve('/c/[campaign]/questions', { campaign: campaign.slug }));

	// The layout only lets a joined participant in, so the xid is their comhairle
	// id in every poll: one person, one pid per Polis conversation.
	const polis = $derived(
		new PolisApi(
			data.knownParticipant.userId ?? `bloom-anon-${crypto.randomUUID()}`,
			data.poll.polisId,
			'en',
			polisBaseUrl(data.poll)
		)
	);

	const votes = new SvelteMap<number, PolisVote>();
	// Written here this visit. Polis lists them too, but only on the next load.
	let added = $state<ListedStatement[]>([]);
	const statements = $derived(data.statements && [...added, ...data.statements]);
	let votingOn = $state<number | null>(null);
	let composing = $state(false);

	onMount(async () => {
		await polis.tryToGetPidForXid();
		const own = await readOwnVotes(polisBaseUrl(poll), poll.polisId, polis.participantId);
		for (const [tid, vote] of own) votes.set(tid, vote);
	});

	async function handleVote(tid: number, vote: PolisVote) {
		votingOn = tid;
		if (await polis.voteOn(tid, vote)) votes.set(tid, vote);
		votingOn = null;
	}

	/** Resolves to whether Polis took the statement, so the compose screen can say so. */
	async function handleCompose(text: string): Promise<boolean> {
		let submitted: Awaited<ReturnType<PolisApi['submitStatement']>>;
		try {
			submitted = await polis.submitStatement(text);
		} catch {
			return false;
		}
		if (!submitted) return true;

		await fileStatementAux(data.api, {
			workflowStepId: poll.stepId,
			polisId: poll.polisId,
			...submitted,
			text
		});
		added = [{ tid: submitted.tid, text, isSeed: false }, ...added];
		// Polis files the author's own statement as an agree.
		votes.set(submitted.tid, 'agree');
		return true;
	}
</script>

{#if composing}
	<AppShell>
		<ComposeScreen
			question={poll.question}
			placeName={campaign.placeName}
			onSubmit={handleCompose}
			onBack={() => (composing = false)}
		/>
	</AppShell>
{:else}
	<AppShell border={false} class="max-w-none">
		<div class="flex h-full flex-col overflow-y-auto bg-background">
			<SiteHeader placeName={campaign.placeName} />

			<main class="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 pt-4 pb-16 md:pt-8">
				<a
					href={listPath}
					class="inline-flex items-center gap-1 self-start font-mono text-sm font-medium text-muted-foreground uppercase hover:text-foreground"
				>
					<ArrowLeft class="size-4" aria-hidden="true" /> All questions
				</a>

				<header class="flex flex-col gap-3">
					<h1
						class="font-display text-4xl leading-tight font-medium tracking-display text-foreground md:text-5xl"
					>
						{poll.question}
					</h1>
					{#if poll.description}
						<p class="font-sans text-base text-foreground/80 md:text-lg">{poll.description}</p>
					{/if}
					<div>
						<Button size="md" onclick={() => (composing = true)}>ADD YOUR ANSWER</Button>
					</div>
				</header>

				{#if polis.error}
					<p role="alert" class="font-sans text-base text-destructive">
						That vote didn't go through. Try again.
					</p>
				{/if}

				<section aria-labelledby="answers-heading">
					<h2
						id="answers-heading"
						class="font-mono text-sm font-medium tracking-wide text-muted-foreground uppercase"
					>
						Answers ({statements?.length ?? 0})
					</h2>

					{#if statements === null}
						<p role="alert" class="mt-4 font-sans text-base text-foreground">
							We couldn't load the answers to this question. Try again in a moment.
						</p>
					{:else if statements.length === 0}
						<p class="mt-4 font-sans text-base text-muted-foreground">
							Nobody has answered yet. Be the first.
						</p>
					{:else}
						<ul>
							{#each statements as statement (statement.tid)}
								<StatementRow
									{statement}
									vote={votes.get(statement.tid)}
									disabled={votingOn !== null}
									onVote={(vote) => handleVote(statement.tid, vote)}
								/>
							{/each}
						</ul>
					{/if}
				</section>
			</main>
		</div>
	</AppShell>
{/if}
