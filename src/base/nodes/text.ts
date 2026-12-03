import mainTheme from "@/themes/main";
import { parseFontSize } from "@/utils/textSizing";
import getBaseNode from "./baseNode";
import { getDefaultThemeModeColor } from "../utils";
import { ChartNode } from "@/types/chart/nodes";

const getNewTextNode = (nodes: ChartNode[]) => {
  const baseNode = getBaseNode(nodes);
  const value = `Text Content [${nodes.length}]`;
  const typography = mainTheme("light", false).typography.h1;
  const rootPx = typeof document === "undefined" ? 16 : parseFloat(getComputedStyle(document.documentElement).fontSize);
  const fontSize = parseFontSize(String(typography.fontSize), rootPx, rootPx) ?? 96;
  let width = 800, height = Math.ceil(fontSize * Number(typography.lineHeight)) + 2;
  if (typeof document !== "undefined") {
    const probe = document.createElement("div");
    Object.assign(probe.style, typography, {position:"fixed", left:"-100000px", visibility:"hidden", width:"max-content", whiteSpace:"pre", fontSize:`${fontSize}px`, margin:"0", padding:"0"});
    probe.textContent = value;
    document.body.append(probe);
    const rect = probe.getBoundingClientRect();
    width = Math.ceil(rect.width) + 2;
    height = Math.ceil(rect.height) + 2;
    probe.remove();
  }

  return {
    ...baseNode,
    width,
    height,
    data: {
      ...baseNode.data,
      baseNodeComponent: {
        showHeader: false,
        autoSize: true,
      },
      label: `Text [${nodes.length}]`,
      iconKey: "text",
      text: {
        value,
        align: "left" as const,
        size: "h1" as import("@mui/material/styles").TypographyVariant | "custom",
        fontSize: fontSize as number | undefined,
        preset: "h1" as import("@mui/material/styles").TypographyVariant,
        color: getDefaultThemeModeColor(),
        opacity: 100,
      },
      fill: {
        color: getDefaultThemeModeColor(),
        opacity: 0,
      },
      stroke: {
        width: 0,
        color: getDefaultThemeModeColor(),
        opacity: 100,
      },
    },
    type: "text",
  };
};

export default getNewTextNode;
