/**
 * Execute several already-configured AI models at once.
 * Only a fulfilled, caller-validated result can win. Rejected/invalid
 * attempts do not cancel healthy contenders.
 *
 * Aborting fetch is best-effort: the remote provider may already have
 * started processing or charging for the cancelled request.
 */
export function aiRaceModelLimit(): number {
  const raw = Number(process.env['AI_RACE_MAX_MODELS']);
  return Number.isInteger(raw) && raw > 0
    ? Math.min(6, raw)
    : 4;
}

/** Read an optional bounded timeout without letting a typo hang requests. */
export function aiRaceTimeout(name: string, fallback: number): number {
  const raw = Number(process.env[name]);
  return Number.isInteger(raw) && raw >= 1000
    ? Math.min(60_000, raw)
    : fallback;
}

/**
 * Pick highest-ranked models for the race, reserving a spot for a second
 * provider when one exists. This prevents four failing OpenRouter models
 * from hiding a working Google model (or the other way round).
 * The input must already be sorted by the caller's desired priority.
 */
export function selectRaceModels<T extends { provider: string }>(
  ranked: readonly T[],
  limit = aiRaceModelLimit(),
): T[] {
  if (!ranked.length || limit <= 0) return [];
  const selected: T[] = [ranked[0]!];
  if (limit >= 2) {
    const differentProvider = ranked.find(model => model.provider !== selected[0]!.provider);
    if (differentProvider) selected.push(differentProvider);
  }
  for (const model of ranked) {
    if (selected.length >= limit) break;
    if (!selected.includes(model)) selected.push(model);
  }
  return selected;
}

/**
 * Starts all attempts immediately, resolves with the first valid completion,
 * then aborts every other attempt. A global deadline also covers stalled
 * response-body parsing, not just fetching the HTTP headers.
 */
export async function firstValidModel<TModel, TResult>(
  models: readonly TModel[],
  attempt: (model: TModel, signal: AbortSignal) => Promise<TResult>,
  deadlineMs: number,
): Promise<TResult> {
  if (models.length === 0) {
    throw new Error('No eligible AI models were configured');
  }

  const controllers = models.map(() => new AbortController());
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      for (const controller of controllers) controller.abort();
      reject(new Error(`AI model race timed out after ${deadlineMs}ms`));
    }, deadlineMs);
  });

  try {
    // Attaching every rejection handler through Promise.any prevents
    // losing attempts from surfacing as unhandled rejections.
    const attempts = models.map((model, index) =>
      Promise.resolve().then(() => attempt(model, controllers[index]!.signal)),
    );
    return await Promise.race([Promise.any(attempts), deadline]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    for (const controller of controllers) controller.abort();
  }
}
