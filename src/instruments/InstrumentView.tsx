import { CSSProperties, ReactElement, memo } from "react";

import { Dial } from "./dial";
import { CHAR_ADVANCE } from "./text";
import { DisplayOptions, Instrument, Layer } from "./types";
import { ASSETS } from "../generated/assets";
import { Values } from "../signals/signals";

const FONT_FAMILY = '"Nimbus Mono PS", "Courier New", "Liberation Mono", Courier, monospace';

// The fonts of the original faces, then their lookalikes on Windows and macOS.
const DIAL_FONT = '"DejaVu Sans", Verdana, sans-serif';
const NARROW_FONT = '"Liberation Sans Narrow", "Arial Narrow", Arial, sans-serif';

/** Memoized, so that a moving hand does not redraw the scale behind it. */
const DialView = memo((props: { dial: Dial }): ReactElement => {
  return (
    <>
      {props.dial.map((shape, key) => {
        if (shape.type === "path") {
          return <path key={key} d={shape.d} fill={shape.fill} fillRule="evenodd" />;
        }
        const { x, y, size, rotate = 0 } = shape;
        return (
          <text
            key={key}
            x={x}
            y={y + size * 0.36}
            transform={rotate === 0 ? undefined : `rotate(${rotate} ${x} ${y})`}
            textAnchor={shape.anchor ?? "middle"}
            fontFamily={shape.narrow === true ? NARROW_FONT : DIAL_FONT}
            fontSize={size}
            fontWeight={shape.bold === true ? "bold" : "normal"}
            fill="#fff"
          >
            {shape.text}
          </text>
        );
      })}
    </>
  );
});
DialView.displayName = "DialView";

function renderLayer(layer: Layer, key: number): ReactElement {
  switch (layer.type) {
    case "image":
    case "dial": {
      const { x = 0, y = 0, rotate = 0, cx = 0, cy = 0 } = layer;
      const transform = `translate(${x} ${y}) rotate(${rotate} ${cx} ${cy})`;
      if (layer.type === "dial") {
        return (
          <g key={key} transform={transform}>
            <DialView dial={layer.dial} />
          </g>
        );
      }
      const { href, width, height } = ASSETS[layer.asset];
      return <image key={key} href={href} width={width} height={height} transform={transform} />;
    }
    case "rect":
      return (
        <rect
          key={key}
          x={layer.x}
          y={layer.y}
          width={layer.width}
          height={layer.height}
          fill="#fff"
        />
      );
    case "text": {
      // Fit to the original's condensed Courier metrics whichever monospace font is installed.
      // Leading spaces are padding for right alignment, so turn them into an offset.
      const advance = layer.size * CHAR_ADVANCE;
      const content = layer.text.trimStart();
      const right = layer.x + (layer.text.length * advance) / 2;
      return (
        <text
          key={key}
          x={right - content.length * advance}
          y={layer.y + layer.size * 0.29}
          textLength={content.length * advance}
          lengthAdjust="spacingAndGlyphs"
          fontFamily={FONT_FAMILY}
          fontSize={layer.size}
          fontWeight="bold"
          fill={layer.color}
        >
          {content}
        </text>
      );
    }
  }
}

export function InstrumentView(props: {
  instrument: Instrument;
  values: Values;
  options: DisplayOptions;
  style?: CSSProperties;
}): ReactElement {
  const { instrument, values, options, style } = props;
  return (
    <svg
      role="img"
      aria-label={instrument.title}
      viewBox={`0 0 ${instrument.size} ${instrument.size}`}
      style={{ display: "block", minWidth: 0, minHeight: 0, ...style }}
    >
      {/* The nested viewport clips layers that extend past the canvas when letterboxed. */}
      <svg width={instrument.size} height={instrument.size} overflow="hidden">
        {instrument.layers(values, options).map(renderLayer)}
      </svg>
    </svg>
  );
}
