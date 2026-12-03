import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFontSize, measureText} from '../src/utils/textSizing.ts';
test('font input normalizes explicit supported units and decimals to canvas px',()=>{
  for(const [input,expected] of [['24',24],['24px',24],['18pt',24],['1.5rem',24],['2em',40],[' .75 REM ',12],['12.125px',12.13]]) assert.equal(parseFontSize(input,16,20),expected);
  assert.equal(parseFontSize('1rem',12,20),12);
});
test('font input rejects malformed, unsafe, negative and unsupported values',()=>{
  for(const input of ['', '0', '-2px', '12garbage', 'Infinity', 'calc(2px)', '1e9', '10%', '4097px','0.01px','12pxpt']) assert.equal(parseFontSize(input,16,16),null);
});
test('DOM measurements are optional in model-only environments',()=>assert.equal(measureText('missing',100,100),null));

test('fractional container widths do not collapse fitting to the minimum font size',t=>{
  const previousDocument=globalThis.document, previousStyle=globalThis.getComputedStyle;
  t.after(()=>{if(previousDocument===undefined)delete globalThis.document;else globalThis.document=previousDocument;if(previousStyle===undefined)delete globalThis.getComputedStyle;else globalThis.getComputedStyle=previousStyle;});
  globalThis.document={querySelectorAll:()=>[{dataset:{textNode:'fractional',presetFontSize:'96'},textContent:'Three lines'}],body:{append(){}},createRange:()=>({selectNodeContents(){},getClientRects:()=>[{width:40},{width:70}],detach(){}}),createElement:()=>({style:{},remove(){},get clientWidth(){return Math.round(parseFloat(this.style.width));},get scrollWidth(){return this.clientWidth;},get scrollHeight(){return Math.round(parseFloat(this.style.fontSize)*3.6);}})};
  globalThis.getComputedStyle=()=>({fontSize:'60px',lineHeight:'72px',fontFamily:'Arial',fontWeight:'400',fontStyle:'normal',letterSpacing:'normal',textTransform:'none'});
  const legacy=measureText('fractional',200,213.29);
  assert.equal(legacy.preferredFontSize,96);
  assert.equal(legacy.naturalWidth,70); // Occupied lines, not the200px wrapping box.
  assert.ok(legacy.fontSize<legacy.preferredFontSize);
  for(const width of [197.5,192.5,187.5]){
    const fitted=measureText('fractional',width,213.29,60);
    assert.ok(fitted.fontSize>50 && fitted.fontSize<60,`Unexpected font size ${fitted.fontSize}`);
  }
});
