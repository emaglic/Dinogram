import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { selectProject } from "@/state/Project/projectSlice";
import { getAsset } from "@/storage/repository";

export default function useAssetSource(src: string, assetId?: string) {
  const projectId = useSelector(selectProject).id;
  const key = `${projectId}:${assetId ?? ""}`;
  const [resolved, setResolved] = useState({ key: "", url: "", error: "" });
  useEffect(() => {
    if (src || !assetId) return;
    let disposed = false;
    let url: string | undefined;
    void getAsset(projectId, assetId).then(asset => {
      if (disposed) return;
      url = URL.createObjectURL(asset.blob);
      setResolved({ key, url, error: "" });
    }, () => { if (!disposed) setResolved({ key, url: "", error: "File unavailable. Try reopening the project." }); });
    return () => { disposed = true; if (url) URL.revokeObjectURL(url); };
  }, [src, assetId, projectId, key]);
  return { url: src || (resolved.key === key ? resolved.url : ""), error: !src && resolved.key === key ? resolved.error : "" };
}
