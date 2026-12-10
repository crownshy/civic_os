<script lang="ts">
	import type { PageProps } from './$types';
	import AuthCard from '$lib/components/auth/AuthCard.svelte';
	import { apiClient } from '@crownshy/api-client/client';
	import PasswordInput from '$lib/components/auth/PasswordInput.svelte';
	import Callout from '@civicos/shared/ui/Callout.svelte';
	import { Button } from '@civicos/shared/ui/button';
	import { Spinner } from '@civicos/shared/ui/spinner';
	import { tryCatchAsync } from '@civicos/shared/error-handling';
	import { enhance } from '$app/forms';
	import Password, { MIN_LENGTH } from './Password';
	import { Check, X } from '@lucide/svelte';
	import { slide } from 'svelte/transition';
	import type { ApiError } from '@crownshy/api-client/api';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { sleep } from '@civicos/shared/utils';

	let { data }: PageProps = $props();

	const FormState = {
		IDLE: 0,
		SUBMITTING: 1,
		SUCCESS: 2
	} as const;

	let formState = $state<number>(FormState.IDLE);

	let newPassword = $state<string>('');
	let ConfirmNewPassword = $state<HTMLInputElement | null>(null);
	let errorMessage = $state<string>('');

	async function onsubmit(formData: FormData) {
		errorMessage = '';
		formState = FormState.SUBMITTING;
		const newPassword = formData.get('new-password') as string | null;
		const confirmNewPassword = formData.get('confirm-new-password') as string | null;

		if (!newPassword || !confirmNewPassword) {
			formState = FormState.IDLE;
			errorMessage = 'Please fill out both fields';
			return;
		}

		if (!Password.isValid(newPassword)) {
			formState = FormState.IDLE;
			errorMessage = 'Missing requirement(s) for new password';
			return;
		}

		if (newPassword !== confirmNewPassword) {
			formState = FormState.IDLE;
			errorMessage = 'Passwords do not match';
			return;
		}

		const passwordReset = await tryCatchAsync<void, ApiError>(() =>
			apiClient.PasswordResetUpdate({
				password: newPassword,
				confirm_password: confirmNewPassword,
				token: data.token
			})
		);

		// if (passwordReset.err !== null) {
		// 	formState = FormState.IDLE;
		// 	errorMessage = `Couldn't update password: ${passwordReset.err.message}`;
		// 	return;
		// }

		formState = FormState.SUCCESS;

		await sleep(1_000);
		await goto(resolve('/login'));
	}
</script>

<svelte:head>
	<title>Set password</title>
</svelte:head>

{#snippet Requirement(label: string, met: boolean)}
	<li class="mb-1 flex flex-row items-center gap-x-1 last:mb-0">
		{#if !met}
			<X class="size-4 text-red-600" />
		{:else}
			<Check class="size-4 text-emerald-500" />
		{/if}
		{label}
	</li>
{/snippet}

<AuthCard>
	<form
		class="flex flex-col gap-y-4"
		method="POST"
		use:enhance={async ({ cancel, formData }) => {
			formState = FormState.SUBMITTING;
			cancel();
			await onsubmit(formData);
			return async ({ update }) => {
				await update();
			};
		}}
	>
		{#if formState === FormState.SUCCESS}
			<Callout color="emerald" icon={Check}>Password set, redirecting...</Callout>
		{/if}
		<h1 class="text-xl font-bold">Set new password</h1>
		<label>
			New password
			<PasswordInput
				name="new-password"
				required
				bind:value={newPassword}
				autocomplete="new-password"
				placeholder="New password"
				minlength={MIN_LENGTH}
			/>
		</label>
		{#if !Password.isValid(newPassword)}
			<ul class="mb-3" transition:slide={{ duration: 300, axis: 'y' }}>
				{@render Requirement('Contains a symbol', Password.hasSymbol(newPassword))}
				{@render Requirement('Contains a capital letter', Password.hasCapital(newPassword))}
				{@render Requirement('Contains a number', Password.hasNumber(newPassword))}
				{@render Requirement(
					`Has a length of ${MIN_LENGTH} characters`,
					Password.isLongEnough(newPassword)
				)}
			</ul>
		{/if}

		<label>
			Confirm new password
			<PasswordInput
				name="confirm-new-password"
				required
				bind:ref={ConfirmNewPassword}
				autocomplete="new-password"
				placeholder="Confirm new password"
				minlength={MIN_LENGTH}
			/>
		</label>
		{#if errorMessage}
			<Callout color="red" icon={X}>
				{errorMessage}
			</Callout>
		{/if}
		<Button type="submit" class="mt-4 self-end" disabled={formState >= FormState.SUBMITTING}>
			{#if formState === FormState.SUBMITTING}
				<Spinner />
			{/if}
			Set password
		</Button>
	</form>
</AuthCard>
