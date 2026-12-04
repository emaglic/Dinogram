import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { selectProject } from '@/state/Project/projectSlice';
import { getAsset } from '@/storage/repository';

export default function useAssetSource(src: string, assetId?: string, attempt = 0) {
  const projectId = useSelector(selectProject).id;
  // An identity per request prevents reuse of a revoked URL when returning from Link to File.
  const request = useMemo(() => ({projectId,assetId,src,attempt}),[projectId,assetId,src,attempt]);
  const [resolved,setResolved] = useState<{request:typeof request|null;url:string;error:string}>({request:null,url:'',error:''});
  useEffect(() => {
    if (request.src || !request.assetId) return;
    let disposed=false, url:string|undefined;
    void getAsset(request.projectId,request.assetId).then(asset => {
      if(disposed)return;
      url=URL.createObjectURL(asset.blob);
      setResolved({request,url,error:''});
    },()=>{if(!disposed)setResolved({request,url:'',error:'File unavailable. Try reopening the project.'});});
    return ()=>{disposed=true;if(url)URL.revokeObjectURL(url);};
  },[request]);
  return {url:src || (resolved.request === request ? resolved.url : ''),error:!src && resolved.request === request ? resolved.error : ''};
}
