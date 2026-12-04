import { useCallback, useSyncExternalStore } from 'react';
import { useSelector } from 'react-redux';
import { selectProject } from '@/state/Project/projectSlice';
import { mediaStatusKey,readMediaStatus,reportMediaStatus,retryMediaStatus,subscribeMediaStatus } from '@/utils/mediaStatus';

/** Transient load feedback is shared between a canvas placement and either properties panel. */
export default function useMediaStatus(id:string,src:string,assetId?:string) {
  const projectId=useSelector(selectProject).id;
  const key=mediaStatusKey(projectId,id,src,assetId), hasSource=!!(src||assetId);
  const subscribe=useCallback((listener:()=>void)=>subscribeMediaStatus(key,listener),[key]);
  const snapshot=useCallback(()=>readMediaStatus(key,hasSource),[key,hasSource]);
  const status=useSyncExternalStore(subscribe,snapshot,snapshot);
  const ready=useCallback(()=>reportMediaStatus(key,'ready'),[key]);
  const fail=useCallback((error:string)=>reportMediaStatus(key,'error',error),[key]);
  const retry=useCallback(()=>retryMediaStatus(key),[key]);
  return {...status,ready,fail,retry};
}
