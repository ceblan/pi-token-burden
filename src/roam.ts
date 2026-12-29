/**
 * Pi Roam support. There pi extensions run in the carlos.piext host, a process
 * on the server away from the user's terminal; it always sets PIEXT_AGENT_DIR.
 */
export function inRoam(): boolean {
  return process.env.PIEXT_AGENT_DIR !== undefined;
}

interface PromptMessage {
  role: string;
  sections?: Record<string, string | null>;
}

/**
 * The named prompt sections in force. A later system message replaces a
 * section by name, or removes it with `null`.
 */
export function currentPromptSections(
  sessionManager: unknown
): Record<string, string> {
  const { messages } = (
    sessionManager as {
      buildSessionProjection(): { messages: PromptMessage[] };
    }
  ).buildSessionProjection();
  const sections = new Map<string, string>();

  for (const message of messages) {
    if (message.role !== "system") {
      continue;
    }
    for (const [name, text] of Object.entries(message.sections ?? {})) {
      if (text === null) {
        sections.delete(name);
      } else {
        sections.set(name, text);
      }
    }
  }

  return Object.fromEntries(sections);
}
