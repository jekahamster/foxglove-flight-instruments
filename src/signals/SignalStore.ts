import { Immutable, MessageEvent, Time } from "@foxglove/extension";

import { SignalConfigs } from "./config";
import { MessagePath, getAtPath, parseMessagePath } from "./messagePath";
import { SignalId, Values, getSignal } from "./signals";
import { Unit, findUnit } from "./units";

type Binding = { id: SignalId; pathText: string; path: MessagePath; unit: Unit };
type Sample = { pathText: string; raw: unknown; receiveTime: Time };

export type ProblemKind = "no data" | "stale" | "invalid";
export type Problem = { id: SignalId; kind: ProblemKind };
export type Snapshot = { values: Values; problems: Problem[]; configured: boolean };

function toSec(time: Immutable<Time>): number {
  return time.sec + time.nsec / 1e9;
}

/** Keeps the latest raw value of every configured signal and converts them on demand. */
export class SignalStore {
  #bindings: Binding[] = [];
  #constants: Values = {};
  #badPaths: SignalId[] = [];
  #samples = new Map<SignalId, Sample>();

  public configure(signalIds: readonly SignalId[], configs: SignalConfigs): void {
    this.#bindings = [];
    this.#constants = {};
    this.#badPaths = [];
    for (const id of signalIds) {
      const config = configs[id];
      const pathText = config?.path?.trim() ?? "";
      if (pathText !== "") {
        const parsed = parseMessagePath(pathText);
        if (parsed.ok) {
          const unit = findUnit(getSignal(id).quantity, config?.unit);
          this.#bindings.push({ id, pathText, path: parsed.path, unit });
        } else {
          this.#badPaths.push(id);
        }
      } else if (config?.constant != undefined) {
        this.#constants[id] = config.constant;
      }
    }
    // Drop samples read through a path that is no longer the configured one.
    const active = new Map(this.#bindings.map((binding) => [binding.id, binding.pathText]));
    for (const [id, sample] of this.#samples) {
      if (active.get(id) !== sample.pathText) {
        this.#samples.delete(id);
      }
    }
  }

  public topics(): string[] {
    return [...new Set(this.#bindings.map((binding) => binding.path.topic))];
  }

  public clear(): void {
    this.#samples.clear();
  }

  public ingest(messages: Immutable<MessageEvent[]>): void {
    for (const event of messages) {
      for (const { id, pathText, path } of this.#bindings) {
        if (path.topic === event.topic) {
          const raw = getAtPath(event.message, path.parts);
          this.#samples.set(id, { pathText, raw, receiveTime: event.receiveTime });
        }
      }
    }
  }

  public snapshot(now: Immutable<Time> | undefined, staleTimeout: number): Snapshot {
    const values: Values = { ...this.#constants };
    const problems: Problem[] = this.#badPaths.map((id) => ({ id, kind: "invalid" }));
    for (const { id, unit } of this.#bindings) {
      const sample = this.#samples.get(id);
      if (!sample) {
        problems.push({ id, kind: "no data" });
        continue;
      }
      const value = unit.convert(sample.raw);
      if (value == undefined) {
        problems.push({ id, kind: "invalid" });
        continue;
      }
      values[id] = value;
      if (now && staleTimeout > 0 && toSec(now) - toSec(sample.receiveTime) > staleTimeout) {
        problems.push({ id, kind: "stale" });
      }
    }
    const configured =
      this.#bindings.length + this.#badPaths.length + Object.keys(this.#constants).length > 0;
    return { values, problems, configured };
  }
}
