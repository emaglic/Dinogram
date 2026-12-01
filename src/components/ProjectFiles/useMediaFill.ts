import { useDispatch, useStore } from "react-redux";
import { selectNodes, updateNodeData } from "@/state/Chart/chartSlice";
import type { RootState } from "@/state/store";
import useProjectFiles from "@/hooks/useProjectFiles";
import { emptyMediaKind, fileMediaKind, mediaFillPatch, mediaKind, mediaSource } from "@/utils/mediaTarget";

/** One fill path for picker, file drop, keyboard paste and the clipboard menu. */
export default function useMediaFill() {
  const files = useProjectFiles();
  const store = useStore<RootState>();
  const dispatch = useDispatch();
  return async (id: string, picked: File[], options: { replace?: boolean; projectId?: string } = {}) => {
    if (picked.length !== 1) throw new Error("Choose or drop one matching file into this element.");
    const state = store.getState();
    const projectId = options.projectId ?? state.project.id;
    const before = selectNodes(state).find(node => node.id === id);
    const kind = mediaKind(before);
    if (projectId !== state.project.id || !before || !kind) throw new Error("The original project or media element is no longer open.");
    if (before.data.locked || !before.data.visible) throw new Error("Unlock and show this element before adding media.");
    if (!options.replace && !emptyMediaKind(before)) throw new Error("This element already contains media. Use Replace file to change it.");
    if (fileMediaKind(picked[0]) !== kind) throw new Error(`Choose a supported ${kind} file for this element.`);
    const originalSource = JSON.stringify([mediaSource(before)?.src, mediaSource(before)?.assetId]);
    const [asset] = await files.importAssets(picked);
    const latest = store.getState();
    const target = selectNodes(latest).find(node => node.id === id);
    if (latest.project.id !== projectId || !target || JSON.stringify([mediaSource(target)?.src, mediaSource(target)?.assetId]) !== originalSource) {
      throw new Error("The target changed while importing. The file is available in the original project's Assets.");
    }
    // Merge into current media settings only; layout, group and label stay intact.
    dispatch(updateNodeData({ id, data: mediaFillPatch(target, asset, options.replace) }));
  };
}
