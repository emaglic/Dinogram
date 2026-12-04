export interface Point {x:number;y:number}
export interface Rect extends Point {width:number;height:number}
export function selectionRect(a:Point,b:Point,width:number,height:number):Rect {
  const x=Math.max(0,Math.min(width,Math.round(Math.min(a.x,b.x))));
  const y=Math.max(0,Math.min(height,Math.round(Math.min(a.y,b.y))));
  return {x,y,width:Math.max(0,Math.min(width-x,Math.round(Math.max(a.x,b.x))-x)),height:Math.max(0,Math.min(height-y,Math.round(Math.max(a.y,b.y))-y))};
}
export function fitImage(width:number,height:number,boardWidth:number,boardHeight:number):Rect {
  const scale=Math.min(1,boardWidth/width,boardHeight/height);
  return {x:Math.round((boardWidth-width*scale)/2),y:Math.round((boardHeight-height*scale)/2),width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}

let pixelClipboard:string|null=null;
export const readPixelClipboard=()=>pixelClipboard;
const clipboardListeners=new Set<()=>void>();
export const subscribePixelClipboard=(listener:()=>void)=>{clipboardListeners.add(listener);return ()=>{clipboardListeners.delete(listener);};};
export const writePixelClipboard=(image:string)=>{pixelClipboard=image;for(const listener of clipboardListeners)listener();};
/** Invert the accumulated CSS transform using the transformed rectangle's minimum corner. */
export function transformedBitmapPoint(client:Point,box:{left:number;top:number},css:{width:number;height:number},matrix:readonly number[],width:number,height:number):Point {
  const [a,b,c,d]=matrix,det=a*d-b*c;
  const left=box.left-Math.min(0,a*css.width,c*css.height,a*css.width+c*css.height);
  const top=box.top-Math.min(0,b*css.width,d*css.height,b*css.width+d*css.height);
  const x=client.x-left,y=client.y-top;
  return {x:Math.max(0,Math.min(width,(d*x-c*y)/det*width/css.width)),y:Math.max(0,Math.min(height,(-b*x+a*y)/det*height/css.height))};
}
export function canvasBitmapPoint(canvas:HTMLCanvasElement,client:Point):Point {
  let matrix=new DOMMatrix();
  for(let element:HTMLElement|null=canvas;element;element=element.parentElement){const transform=getComputedStyle(element).transform;if(transform!=='none')matrix=new DOMMatrix(transform).multiply(matrix);}
  const style=getComputedStyle(canvas),box=canvas.getBoundingClientRect();
  return transformedBitmapPoint(client,box,{width:parseFloat(style.width),height:parseFloat(style.height)},[matrix.a,matrix.b,matrix.c,matrix.d],canvas.width,canvas.height);
}

export const DEFAULT_DRAWING_SIZE={width:1920,height:1080};
export interface DrawingView {scale:number;x:number;y:number}
export function drawingView(size:{width:number;height:number},area:{width:number;height:number},zoom:number|null,pan:Point,padding=24,allowUpscale=false):DrawingView {
  const fit=Math.max(0.001,Math.min(allowUpscale?Infinity:1,Math.max(1,area.width-padding*2)/size.width,Math.max(1,area.height-padding*2)/size.height));
  const scale=zoom??fit;
  return {scale,x:(area.width-size.width*scale)/2+(zoom===null?0:pan.x),y:(area.height-size.height*scale)/2+(zoom===null?0:pan.y)};
}
export function drawingDocumentPoint(point:Point,view:DrawingView):Point {return {x:(point.x-view.x)/view.scale,y:(point.y-view.y)/view.scale};}
export function canvasExpansion(width:number,height:number,nextWidth:number,nextHeight:number,anchor:'top-left'|'center'|'bottom-right'):Rect {
  if(!Number.isInteger(nextWidth)||!Number.isInteger(nextHeight)||nextWidth<width||nextHeight<height)throw new Error('Enter whole pixel dimensions at least as large as the current canvas.');
  if(nextWidth===width&&nextHeight===height)throw new Error('Increase the width or height to add drawing space.');
  if(nextWidth>4096||nextHeight>4096)throw new Error('The expanded canvas can be up to 4096 pixels on each side.');
  const factor=anchor==='center'?0.5:anchor==='bottom-right'?1:0;
  return {x:Math.floor((nextWidth-width)*factor),y:Math.floor((nextHeight-height)*factor),width:nextWidth,height:nextHeight};
}
