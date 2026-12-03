import { useLayoutEffect, useRef } from "react";
import type { CanvasNodeProps } from '@/types/chart/nodes/props';
import type factory from '@/base/nodes/text';
import { Box, Typography, useTheme } from "@mui/material";
import BaseNode from "@/components/Nodes/BaseNode";
import Styles from "./index.style";
import { parseFontSize } from "@/utils/textSizing";
import hexToRgba from "@/utils/hexToRgba";

const minWidth = 10;
const minHeight = 10;

const TextNode = ({ id, selected, type, data }: CanvasNodeProps<ReturnType<typeof factory>["data"]>) => {
  const styles = Styles();
  const theme = useTheme();
  const preset = data.text.size === "custom" ? data.text.preset || "body1" : data.text.size;
  const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const presetPx = parseFontSize(String(theme.typography[preset].fontSize), rootPx, rootPx) ?? 16;
  const preferred = data.text.fontSize ?? presetPx;
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Creation/preset selection supplies the chosen size; resizing owns fitting.
    // Merely mounting, selecting or moving a node must not reinterpret its preset.
    if (textRef.current) textRef.current.style.fontSize = `${preferred}px`;
  }, [preferred]);

  const bgColor = data?.fill?.color;
  const bgOpacity =
    typeof data?.fill?.opacity === "number" ? data?.fill?.opacity / 100 : 1;

  const brdrColor = data?.stroke?.color;
  const brdrOpacity =
    typeof data?.stroke?.opacity === "number" ? data?.stroke?.opacity / 100 : 1;

  const backgroundColor = bgColor
    ? hexToRgba(bgColor, bgOpacity)
    : "transparent";

  const borderColor = brdrColor
    ? hexToRgba(brdrColor, brdrOpacity)
    : "transparent";

  return (
    <>
      <BaseNode
        id={id}
        type={type}
        data={data}
        label={data.label}
        selected={selected}
        minWidth={minWidth}
        minHeight={minHeight}
      >
        <Box
          ref={containerRef}
          sx={{
            ...styles.container,
            backgroundColor,
            borderColor,
            borderStyle: "solid",
            borderWidth: data?.stroke?.width ? `${data?.stroke?.width}px` : 0,
            textAlign: data?.text?.align || "left",
          }}
        >
          <Typography
            ref={textRef}
            data-text-node={id}
            data-preset-font-size={presetPx}
            sx={{ color: data?.text?.color || "#000000", fontSize: data.text.fontSize ? `${data.text.fontSize}px` : undefined, width: "100%", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
            variant={data.text.size === "custom" ? (data.text.preset || "body1") : data.text.size}
            component={"div"}
          >
            {data.text.value}
          </Typography>
        </Box>
      </BaseNode>
    </>
  );
};

export default TextNode;
