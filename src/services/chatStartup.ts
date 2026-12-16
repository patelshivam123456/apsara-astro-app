type Step = "Chat credentials" | "Chat invitation" | "Chat acceptance";

export class ChatStartupError extends Error {}

// Only retry the existing room. Never repeat direct-call or create another booking.
export async function chatRequest<T>(
  step: Step, signal: AbortSignal, request: () => Promise<T>, stopRetrying?: () => boolean
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    if (signal.aborted || stopRetrying?.()) throw new ChatStartupError("Chat closed.");
    try {
      return await request();
    } catch (cause) {
      const error = cause as { response?: { status?: number }; code?: string };
      const status = error?.response?.status;
      // After direct-call the booking can take a moment to appear in the appointment feed.
      const temporary = (status === 404 && step !== "Chat acceptance") ||
        (status !== undefined && [408, 502, 503, 504].includes(status)) ||
        ["ERR_NETWORK", "ECONNABORTED", "ETIMEDOUT"].includes(error?.code ?? "");
      if (!temporary || attempt >= 2 || signal.aborted || stopRetrying?.()) {
        const detail = status ? ` (HTTP ${status})` : temporary ? " (network error)" : "";
        const hint = status === 401 ? " Please sign in again." :
          status === 404 && step === "Chat acceptance" ? " This invitation has expired or was cancelled." :
          cause instanceof Error && cause.message === "The Agora App ID is missing." ? " Missing Agora App ID." :
          cause instanceof Error && cause.message === "The voice service did not return an Agora token." ? " Missing Agora token." : "";
        throw new ChatStartupError(`${step} failed${detail}.${hint}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 750 * (attempt + 1)));
    }
  }
}
