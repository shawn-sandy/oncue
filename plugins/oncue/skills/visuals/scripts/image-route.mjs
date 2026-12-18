// Pure decision, no provider SDK, environment inspection or network access.
export function imageRoute({host, operation, provider, available = {}}) {
  if (operation === "place") return {action: "copy"};
  if (!["generate", "edit"].includes(operation)) throw Error("Unknown image operation");
  const target = provider || (["ChatGPT", "Codex"].includes(host) ? "builtin" : null);
  if (!target || !Object.hasOwn(available, target) || !available[target].includes(operation))
    return {action: "ask", missing: target, operation};
  return {action: "confirm", provider: target, operation};
}
