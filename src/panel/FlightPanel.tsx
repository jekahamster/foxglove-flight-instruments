import { Immutable, PanelExtensionContext, Time } from "@foxglove/extension";
import { ReactElement, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

import { demoValues } from "./demo";
import { PanelDef } from "./panels";
import { buildSettings, reduceSettings } from "./settings";
import { InstrumentView } from "../instruments/InstrumentView";
import { Problem, SignalStore } from "../signals/SignalStore";
import { PanelConfig, parseConfig } from "../signals/config";
import { SignalId, getSignal } from "../signals/signals";

/** Columns that give square cells the largest side. */
export function bestColumns(count: number, width: number, height: number): number {
  let best = 1;
  let bestSide = 0;
  for (let columns = 1; columns <= count; columns++) {
    const side = Math.min(width / columns, height / Math.ceil(count / columns));
    // Prefer grids without a partly empty last row.
    if (count % columns === 0 && side > bestSide) {
      best = columns;
      bestSide = side;
    }
  }
  return best;
}

function describeProblems(problems: readonly Problem[]): string {
  const byKind = new Map<string, string[]>();
  for (const { id, kind } of problems) {
    byKind.set(kind, [...(byKind.get(kind) ?? []), getSignal(id).label]);
  }
  return [...byKind]
    .map(([kind, labels]) => `${kind.toUpperCase()}: ${labels.join(", ")}`)
    .join(" · ");
}

function Banner(props: { color: string; children: string }): ReactElement {
  return (
    <div
      role="status"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        padding: "4px 8px",
        background: "rgba(0, 0, 0, 0.8)",
        borderTop: `2px solid ${props.color}`,
        color: props.color,
        font: "600 12px/1.3 sans-serif",
        textAlign: "center",
      }}
    >
      {props.children}
    </div>
  );
}

function useElementSize(): [(element: HTMLElement | null) => void, { w: number; h: number }] {
  const [size, setSize] = useState({ w: 1, h: 1 });
  const observer = useRef<ResizeObserver | undefined>(undefined);
  const ref = useCallback((element: HTMLElement | null) => {
    observer.current?.disconnect();
    if (element) {
      observer.current = new ResizeObserver(() => {
        setSize({ w: element.clientWidth, h: element.clientHeight });
      });
      observer.current.observe(element);
    }
  }, []);
  return [ref, size];
}

function FlightPanel(props: { context: PanelExtensionContext; panel: PanelDef }): ReactElement {
  const { context, panel } = props;
  const [signalIds] = useState<SignalId[]>(() => [
    ...new Set(panel.instruments.flatMap((instrument) => instrument.signals)),
  ]);
  const [store] = useState(() => new SignalStore());
  const [config, setConfig] = useState<PanelConfig>(() => parseConfig(context.initialState));
  const [currentTime, setCurrentTime] = useState<Immutable<Time> | undefined>();
  const [renderDone, setRenderDone] = useState<(() => void) | undefined>();
  const [demoTime, setDemoTime] = useState(0);
  const [sizeRef, { w, h }] = useElementSize();

  useLayoutEffect(() => {
    context.onRender = (renderState, done) => {
      if (renderState.didSeek === true) {
        store.clear();
      }
      if (renderState.currentFrame) {
        store.ingest(renderState.currentFrame);
      }
      setCurrentTime(renderState.currentTime);
      setRenderDone(() => done);
    };
    context.watch("currentFrame");
    context.watch("currentTime");
    context.watch("didSeek");
  }, [context, store]);

  useEffect(() => {
    renderDone?.();
  }, [renderDone]);

  // Must run during layout so the store is ready before messages for new topics arrive.
  const { signals, demo } = config;
  const [, setStoreVersion] = useState(0);
  useLayoutEffect(() => {
    store.configure(signalIds, demo ? {} : signals);
    context.subscribe(store.topics().map((topic) => ({ topic })));
    setStoreVersion((version) => version + 1);
  }, [context, store, signalIds, signals, demo]);

  useEffect(() => {
    context.saveState(config);
    context.updatePanelSettingsEditor({
      actionHandler: (action) => {
        setConfig((previous) => reduceSettings(previous, action, signalIds));
      },
      nodes: buildSettings(config, signalIds),
    });
  }, [context, config, signalIds]);

  useEffect(() => {
    if (!demo) {
      return;
    }
    let frame = requestAnimationFrame(function tick(now) {
      setDemoTime(now / 1000);
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [demo]);

  const snapshot = store.snapshot(currentTime, config.staleTimeout);
  const values = demo ? demoValues(demoTime) : snapshot.values;
  const problems = demo ? [] : snapshot.problems;
  const unconfigured = !demo && !snapshot.configured;

  const columns = bestColumns(panel.instruments.length, w, h);
  const rows = Math.ceil(panel.instruments.length / columns);
  return (
    <div
      ref={sizeRef}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        background: panel.background,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "grid",
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        }}
      >
        {panel.instruments.map((instrument) => {
          const failed =
            unconfigured || problems.some((problem) => instrument.signals.includes(problem.id));
          return (
            <InstrumentView
              key={instrument.title}
              instrument={instrument}
              values={values}
              options={config}
              style={{ width: "100%", height: "100%", opacity: failed ? 0.4 : 1 }}
            />
          );
        })}
      </div>
      {unconfigured && (
        <Banner color="#ffb300">
          No signals configured. Choose a preset or message paths in the panel settings.
        </Banner>
      )}
      {problems.length > 0 && <Banner color="#ff5252">{describeProblems(problems)}</Banner>}
      {demo && <Banner color="#40c4ff">DEMO DATA</Banner>}
    </div>
  );
}

export function createInitPanel(panel: PanelDef): (context: PanelExtensionContext) => () => void {
  return (context) => {
    const root = createRoot(context.panelElement);
    root.render(<FlightPanel context={context} panel={panel} />);
    return () => {
      root.unmount();
    };
  };
}
