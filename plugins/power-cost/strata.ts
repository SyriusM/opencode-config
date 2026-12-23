// Strata has no llama.cpp counters in /slots; its /status reports the live rate itself.
export type StrataState = { busy: boolean; tps: number | null; generated: number; promptTokens: number | null }

const IDLE: StrataState = { busy: false, tps: null, generated: 0, promptTokens: null }

export function parseStrataStatus(status: any): StrataState {
  // after a request /status keeps the old counters with busy=false — those are not live
  if (status?.busy !== true) return IDLE
  const generated = Number(status.generated) || 0
  const rate = Number(status.tokens_per_s) || Number(status.tokens_per_s_mean) || 0
  return {
    busy: true,
    tps: generated > 0 && rate > 0 ? rate : null,
    generated,
    promptTokens: Number(status.prompt_tokens) || null,
  }
}

// Backend port only (never the proxy socket — it would wake the model).
export async function readStrata(port: number): Promise<StrataState> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/status`, { signal: AbortSignal.timeout(400) })
    return parseStrataStatus(await res.json())
  } catch {
    return IDLE
  }
}
