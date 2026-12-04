import { useEffect, useRef, useState } from "react";
import { Box } from "@mui/material";
import Article from "@mui/icons-material/Article";
import Brush from "@mui/icons-material/Brush";
import Code from "@mui/icons-material/Code";
import Image from "@mui/icons-material/Image";
import Movie from "@mui/icons-material/Movie";
import InsertDriveFile from "@mui/icons-material/InsertDriveFile";
import PlayArrow from "@mui/icons-material/PlayArrow";
import type { AssetInfo } from "@/storage/types";
import type { ContentKind } from "@/storage/contentLibrary";
import useAssetSource from "@/hooks/useAssetSource";

const icons = {richText:Article, code:Code, drawing:Brush, image:Image, video:Movie, attachment:InsertDriveFile};
const tile = {width:40, height:40, flexShrink:0, display:"grid", placeItems:"center", position:"relative", overflow:"hidden",
  border:1, borderColor:"divider", borderRadius:1, bgcolor:"action.hover", color:"text.secondary"} as const;

export function AssetTypeIcon({kind,size=40}:{kind:ContentKind;size?:number}) {
  const Icon = icons[kind];
  return <Box aria-hidden="true" data-asset-type={kind} sx={{...tile,width:size,height:size}}><Icon sx={{fontSize:23}} /></Box>;
}

/** Mounted only near the visible list: closing/scrolling away releases blob URLs and video decoders. */
function AssetPreview({asset}:{asset:AssetInfo}) {
  const {url} = useAssetSource("", asset.id);
  const [failed, setFailed] = useState(false), [ready, setReady] = useState(false);
  const Icon = icons[asset.kind];
  const style = {position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"contain",opacity:ready?1:0,pointerEvents:"none"} as const;
  return <>
    {(!ready || failed) && <Icon sx={{fontSize:23}} />}
    {url && !failed && (asset.kind === "image"
      ? <img src={url} alt="" decoding="async" style={style} onLoad={() => setReady(true)} onError={() => setFailed(true)} />
      : <video src={url} muted playsInline preload="metadata" tabIndex={-1} style={style}
          onLoadedMetadata={event => { const video=event.currentTarget; if (Number.isFinite(video.duration) && video.duration > 0.1) video.currentTime=Math.min(0.1,video.duration/2); }}
          onLoadedData={() => setReady(true)} onError={() => setFailed(true)} />)}
    {asset.kind === "video" && ready && !failed && <Box sx={{position:"absolute",bottom:2,right:2,bgcolor:"#0009",color:"#fff",borderRadius:"50%",lineHeight:0}}><PlayArrow sx={{fontSize:14}} /></Box>}
  </>;
}

export default function AssetThumbnail({asset,size=40}:{asset:AssetInfo;size?:number}) {
  const element = useRef<HTMLDivElement>(null);
  const [visible,setVisible] = useState(() => typeof IntersectionObserver === "undefined");
  const media = asset.kind === "image" || asset.kind === "video";
  const Icon = icons[asset.kind];
  useEffect(() => {
    const target = element.current;
    if (!media || !target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      root:target.closest("[data-asset-scroll],.MuiDialogContent-root"), rootMargin:"80px",
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [media]);
  return <Box ref={element} aria-hidden="true" data-asset-thumbnail={asset.id} sx={{...tile,width:size,height:size}}>
    {visible && media ? <AssetPreview asset={asset} /> : <Icon sx={{fontSize:23}} />}
  </Box>;
}
