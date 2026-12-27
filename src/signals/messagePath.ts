/** The subset of Foxglove message path syntax needed to read one value: `/topic.field[0].sub`. */
export type MessagePath = { topic: string; parts: readonly (string | number)[] };

export type ParseResult = { ok: true; path: MessagePath } | { ok: false; error: string };

export function parseMessagePath(input: string): ParseResult {
  const text = input.trim();
  let topic: string;
  let rest: string;
  if (text.startsWith('"')) {
    const match = /^"((?:[^"\\]|\\.)*)"/.exec(text);
    if (!match) {
      return { ok: false, error: "Unterminated quoted topic name" };
    }
    topic = match[1]!.replace(/\\(.)/g, "$1");
    rest = text.slice(match[0].length);
  } else {
    topic = /^[^.[{]*/.exec(text)![0];
    rest = text.slice(topic.length);
  }
  if (topic === "") {
    return { ok: false, error: "Path must start with a topic name" };
  }

  const parts: (string | number)[] = [];
  while (rest !== "") {
    const match = /^(?:\.([A-Za-z_][\w-]*)|\[(-?\d+)\])/.exec(rest);
    if (!match) {
      return {
        ok: false,
        error: `Unsupported syntax at "${rest}" (use .field and [index]; filters, slices and functions are not supported)`,
      };
    }
    parts.push(match[1] ?? Number(match[2]));
    rest = rest.slice(match[0].length);
  }
  return { ok: true, path: { topic, parts } };
}

/** Returns the value at `parts`, or undefined when any step does not exist. */
export function getAtPath(message: unknown, parts: MessagePath["parts"]): unknown {
  let current: unknown = message;
  for (const part of parts) {
    if (typeof current !== "object" || current == undefined) {
      return undefined;
    }
    if (typeof part === "number") {
      const list = current as ArrayLike<unknown>;
      current = list[part < 0 ? list.length + part : part];
    } else {
      current = (current as Record<string, unknown>)[part];
    }
  }
  return current;
}
