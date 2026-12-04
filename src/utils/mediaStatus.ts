export type MediaLoadState = 'empty' | 'loading' | 'ready' | 'error';
export interface MediaStatus { state: MediaLoadState; error: string; attempt: number }
const empty: MediaStatus = {state:'empty',error:'',attempt:0};
const loading: MediaStatus = {state:'loading',error:'',attempt:0};
const statuses = new Map<string,MediaStatus>();
const listeners = new Map<string,Set<() => void>>();
export const mediaStatusKey = (projectId:string,id:string,src:string,assetId?:string) => JSON.stringify([projectId,id,src,assetId ?? '']);
export const readMediaStatus = (key:string,hasSource:boolean) => statuses.get(key) ?? (hasSource ? loading : empty);
export function subscribeMediaStatus(key:string,listener:()=>void) {
  let current = listeners.get(key);
  if (!current) { current = new Set(); listeners.set(key,current); }
  current.add(listener);
  return () => {current.delete(listener);if (!current.size) {listeners.delete(key);statuses.delete(key);} };
}
export function reportMediaStatus(key:string,state:MediaLoadState,error='') {
  if (!listeners.has(key)) return;
  const previous=readMediaStatus(key,true);
  if (previous.state===state && previous.error===error) return;
  statuses.set(key,{state,error,attempt:previous.attempt});
  listeners.get(key)?.forEach(listener=>listener());
}
export function retryMediaStatus(key:string) {
  const previous=readMediaStatus(key,true);
  statuses.set(key,{state:'loading',error:'',attempt:previous.attempt+1});
  listeners.get(key)?.forEach(listener=>listener());
}
