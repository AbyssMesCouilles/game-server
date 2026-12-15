var qm=Object.create;var qr=Object.defineProperty;var Ym=Object.getOwnPropertyDescriptor;var Km=Object.getOwnPropertyNames;var jm=Object.getPrototypeOf,Zm=Object.prototype.hasOwnProperty;var Jm=(s,e,t)=>e in s?qr(s,e,{enumerable:!0,configurable:!0,writable:!0,value:t}):s[e]=t;var Qm=(s,e)=>()=>(s&&(e=s(s=0)),e);var Ot=(s,e)=>()=>(e||s((e={exports:{}}).exports,e),e.exports),e0=(s,e)=>{for(var t in e)qr(s,t,{get:e[t],enumerable:!0})},Cd=(s,e,t,n)=>{if(e&&typeof e=="object"||typeof e=="function")for(let i of Km(e))!Zm.call(s,i)&&i!==t&&qr(s,i,{get:()=>e[i],enumerable:!(n=Ym(e,i))||n.enumerable});return s};var t0=(s,e,t)=>(t=s!=null?qm(jm(s)):{},Cd(e||!s||!s.__esModule?qr(t,"default",{value:s,enumerable:!0}):t,s)),n0=s=>Cd(qr({},"__esModule",{value:!0}),s);var Id=(s,e,t)=>Jm(s,typeof e!="symbol"?e+"":e,t);var Up=Ot(()=>{ArrayBuffer.isView||(ArrayBuffer.isView=s=>s!==null&&typeof s=="object"&&s.buffer instanceof ArrayBuffer);typeof globalThis>"u"&&typeof window<"u"&&(window.globalThis=window)});var pc=Ot(As=>{"use strict";Object.defineProperty(As,"__esModule",{value:!0});As.ServerError=As.CloseCode=void 0;var IM;(function(s){s[s.CONSENTED=4e3]="CONSENTED",s[s.DEVMODE_RESTART=4010]="DEVMODE_RESTART"})(IM=As.CloseCode||(As.CloseCode={}));var uu=class extends Error{constructor(e,t){super(t),this.name="ServerError",this.code=e}};As.ServerError=uu});var Op=Ot(Ar=>{"use strict";Object.defineProperty(Ar,"__esModule",{value:!0});Ar.decode=Ar.encode=void 0;function Rr(s,e){if(this._offset=e,s instanceof ArrayBuffer)this._buffer=s,this._view=new DataView(this._buffer);else if(ArrayBuffer.isView(s))this._buffer=s.buffer,this._view=new DataView(this._buffer,s.byteOffset,s.byteLength);else throw new Error("Invalid argument")}function PM(s,e,t){for(var n="",i=0,r=e,o=e+t;r<o;r++){var a=s.getUint8(r);if(!(a&128)){n+=String.fromCharCode(a);continue}if((a&224)===192){n+=String.fromCharCode((a&31)<<6|s.getUint8(++r)&63);continue}if((a&240)===224){n+=String.fromCharCode((a&15)<<12|(s.getUint8(++r)&63)<<6|(s.getUint8(++r)&63)<<0);continue}if((a&248)===240){i=(a&7)<<18|(s.getUint8(++r)&63)<<12|(s.getUint8(++r)&63)<<6|(s.getUint8(++r)&63)<<0,i>=65536?(i-=65536,n+=String.fromCharCode((i>>>10)+55296,(i&1023)+56320)):n+=String.fromCharCode(i);continue}throw new Error("Invalid byte "+a.toString(16))}return n}Rr.prototype._array=function(s){for(var e=new Array(s),t=0;t<s;t++)e[t]=this._parse();return e};Rr.prototype._map=function(s){for(var e="",t={},n=0;n<s;n++)e=this._parse(),t[e]=this._parse();return t};Rr.prototype._str=function(s){var e=PM(this._view,this._offset,s);return this._offset+=s,e};Rr.prototype._bin=function(s){var e=this._buffer.slice(this._offset,this._offset+s);return this._offset+=s,e};Rr.prototype._parse=function(){var s=this._view.getUint8(this._offset++),e,t=0,n=0,i=0,r=0;if(s<192)return s<128?s:s<144?this._map(s&15):s<160?this._array(s&15):this._str(s&31);if(s>223)return(255-s+1)*-1;switch(s){case 192:return null;case 194:return!1;case 195:return!0;case 196:return t=this._view.getUint8(this._offset),this._offset+=1,this._bin(t);case 197:return t=this._view.getUint16(this._offset),this._offset+=2,this._bin(t);case 198:return t=this._view.getUint32(this._offset),this._offset+=4,this._bin(t);case 199:if(t=this._view.getUint8(this._offset),n=this._view.getInt8(this._offset+1),this._offset+=2,n===-1){var o=this._view.getUint32(this._offset);return i=this._view.getInt32(this._offset+4),r=this._view.getUint32(this._offset+8),this._offset+=12,new Date((i*4294967296+r)*1e3+o/1e6)}return[n,this._bin(t)];case 200:return t=this._view.getUint16(this._offset),n=this._view.getInt8(this._offset+2),this._offset+=3,[n,this._bin(t)];case 201:return t=this._view.getUint32(this._offset),n=this._view.getInt8(this._offset+4),this._offset+=5,[n,this._bin(t)];case 202:return e=this._view.getFloat32(this._offset),this._offset+=4,e;case 203:return e=this._view.getFloat64(this._offset),this._offset+=8,e;case 204:return e=this._view.getUint8(this._offset),this._offset+=1,e;case 205:return e=this._view.getUint16(this._offset),this._offset+=2,e;case 206:return e=this._view.getUint32(this._offset),this._offset+=4,e;case 207:return i=this._view.getUint32(this._offset)*Math.pow(2,32),r=this._view.getUint32(this._offset+4),this._offset+=8,i+r;case 208:return e=this._view.getInt8(this._offset),this._offset+=1,e;case 209:return e=this._view.getInt16(this._offset),this._offset+=2,e;case 210:return e=this._view.getInt32(this._offset),this._offset+=4,e;case 211:return i=this._view.getInt32(this._offset)*Math.pow(2,32),r=this._view.getUint32(this._offset+4),this._offset+=8,i+r;case 212:if(n=this._view.getInt8(this._offset),this._offset+=1,n===0){this._offset+=1;return}return[n,this._bin(1)];case 213:return n=this._view.getInt8(this._offset),this._offset+=1,[n,this._bin(2)];case 214:return n=this._view.getInt8(this._offset),this._offset+=1,n===-1?(e=this._view.getUint32(this._offset),this._offset+=4,new Date(e*1e3)):[n,this._bin(4)];case 215:if(n=this._view.getInt8(this._offset),this._offset+=1,n===0)return i=this._view.getInt32(this._offset)*Math.pow(2,32),r=this._view.getUint32(this._offset+4),this._offset+=8,new Date(i+r);if(n===-1){i=this._view.getUint32(this._offset),r=this._view.getUint32(this._offset+4),this._offset+=8;var a=(i&3)*4294967296+r;return new Date(a*1e3+(i>>>2)/1e6)}return[n,this._bin(8)];case 216:return n=this._view.getInt8(this._offset),this._offset+=1,[n,this._bin(16)];case 217:return t=this._view.getUint8(this._offset),this._offset+=1,this._str(t);case 218:return t=this._view.getUint16(this._offset),this._offset+=2,this._str(t);case 219:return t=this._view.getUint32(this._offset),this._offset+=4,this._str(t);case 220:return t=this._view.getUint16(this._offset),this._offset+=2,this._array(t);case 221:return t=this._view.getUint32(this._offset),this._offset+=4,this._array(t);case 222:return t=this._view.getUint16(this._offset),this._offset+=2,this._map(t);case 223:return t=this._view.getUint32(this._offset),this._offset+=4,this._map(t)}throw new Error("Could not parse")};function LM(s,e=0){var t=new Rr(s,e),n=t._parse();if(t._offset!==s.byteLength)throw new Error(s.byteLength-t._offset+" trailing bytes");return n}Ar.decode=LM;var DM=4294967296-1,NM=17179869184-1;function UM(s,e,t){for(var n=0,i=0,r=t.length;i<r;i++)n=t.charCodeAt(i),n<128?s.setUint8(e++,n):n<2048?(s.setUint8(e++,192|n>>6),s.setUint8(e++,128|n&63)):n<55296||n>=57344?(s.setUint8(e++,224|n>>12),s.setUint8(e++,128|n>>6&63),s.setUint8(e++,128|n&63)):(i++,n=65536+((n&1023)<<10|t.charCodeAt(i)&1023),s.setUint8(e++,240|n>>18),s.setUint8(e++,128|n>>12&63),s.setUint8(e++,128|n>>6&63),s.setUint8(e++,128|n&63))}function OM(s){for(var e=0,t=0,n=0,i=s.length;n<i;n++)e=s.charCodeAt(n),e<128?t+=1:e<2048?t+=2:e<55296||e>=57344?t+=3:(n++,t+=4);return t}function Tr(s,e,t){var n=typeof t,i=0,r=0,o=0,a=0,c=0,l=0;if(n==="string"){if(c=OM(t),c<32)s.push(c|160),l=1;else if(c<256)s.push(217,c),l=2;else if(c<65536)s.push(218,c>>8,c),l=3;else if(c<4294967296)s.push(219,c>>24,c>>16,c>>8,c),l=5;else throw new Error("String too long");return e.push({_str:t,_length:c,_offset:s.length}),l+c}if(n==="number")return Math.floor(t)!==t||!isFinite(t)?(s.push(203),e.push({_float:t,_length:8,_offset:s.length}),9):t>=0?t<128?(s.push(t),1):t<256?(s.push(204,t),2):t<65536?(s.push(205,t>>8,t),3):t<4294967296?(s.push(206,t>>24,t>>16,t>>8,t),5):(o=t/Math.pow(2,32)>>0,a=t>>>0,s.push(207,o>>24,o>>16,o>>8,o,a>>24,a>>16,a>>8,a),9):t>=-32?(s.push(t),1):t>=-128?(s.push(208,t),2):t>=-32768?(s.push(209,t>>8,t),3):t>=-2147483648?(s.push(210,t>>24,t>>16,t>>8,t),5):(o=Math.floor(t/Math.pow(2,32)),a=t>>>0,s.push(211,o>>24,o>>16,o>>8,o,a>>24,a>>16,a>>8,a),9);if(n==="object"){if(t===null)return s.push(192),1;if(Array.isArray(t)){if(c=t.length,c<16)s.push(c|144),l=1;else if(c<65536)s.push(220,c>>8,c),l=3;else if(c<4294967296)s.push(221,c>>24,c>>16,c>>8,c),l=5;else throw new Error("Array too large");for(i=0;i<c;i++)l+=Tr(s,e,t[i]);return l}if(t instanceof Date){var h=t.getTime(),u=Math.floor(h/1e3),d=(h-u*1e3)*1e6;return u>=0&&d>=0&&u<=NM?d===0&&u<=DM?(s.push(214,255,u>>24,u>>16,u>>8,u),6):(o=u/4294967296,a=u&4294967295,s.push(215,255,d>>22,d>>14,d>>6,o,a>>24,a>>16,a>>8,a),10):(o=Math.floor(u/4294967296),a=u>>>0,s.push(199,12,255,d>>24,d>>16,d>>8,d,o>>24,o>>16,o>>8,o,a>>24,a>>16,a>>8,a),15)}if(t instanceof ArrayBuffer){if(c=t.byteLength,c<256)s.push(196,c),l=2;else if(c<65536)s.push(197,c>>8,c),l=3;else if(c<4294967296)s.push(198,c>>24,c>>16,c>>8,c),l=5;else throw new Error("Buffer too large");return e.push({_bin:t,_length:c,_offset:s.length}),l+c}if(typeof t.toJSON=="function")return Tr(s,e,t.toJSON());var f=[],g="",_=Object.keys(t);for(i=0,r=_.length;i<r;i++)g=_[i],t[g]!==void 0&&typeof t[g]!="function"&&f.push(g);if(c=f.length,c<16)s.push(c|128),l=1;else if(c<65536)s.push(222,c>>8,c),l=3;else if(c<4294967296)s.push(223,c>>24,c>>16,c>>8,c),l=5;else throw new Error("Object too large");for(i=0;i<c;i++)g=f[i],l+=Tr(s,e,g),l+=Tr(s,e,t[g]);return l}if(n==="boolean")return s.push(t?195:194),1;if(n==="undefined")return s.push(192),1;if(typeof t.toJSON=="function")return Tr(s,e,t.toJSON());throw new Error("Could not encode")}function FM(s){var e=[],t=[],n=Tr(e,t,s),i=new ArrayBuffer(n),r=new DataView(i),o=0,a=0,c=-1;t.length>0&&(c=t[0]._offset);for(var l,h=0,u=0,d=0,f=e.length;d<f;d++)if(r.setUint8(a+d,e[d]),d+1===c){if(l=t[o],h=l._length,u=a+c,l._bin)for(var g=new Uint8Array(l._bin),_=0;_<h;_++)r.setUint8(u+_,g[_]);else l._str?UM(r,u,l._str):l._float!==void 0&&r.setFloat64(u,l._float);o++,a+=h,t[o]&&(c=t[o]._offset)}return i}Ar.encode=FM});var Bp=Ot((wS,Fp)=>{"use strict";Fp.exports=function(){throw new Error("ws does not work in the browser. Browser clients must use the native WebSocket object")}});var kp=Ot(Cr=>{"use strict";var BM=Cr&&Cr.__importDefault||function(s){return s&&s.__esModule?s:{default:s}};Object.defineProperty(Cr,"__esModule",{value:!0});Cr.WebSocketTransport=void 0;var kM=BM(Bp()),du=globalThis.WebSocket||kM.default,fu=class{constructor(e){this.events=e}send(e){e instanceof ArrayBuffer?this.ws.send(e):Array.isArray(e)&&this.ws.send(new Uint8Array(e).buffer)}connect(e,t){try{this.ws=new du(e,{headers:t,protocols:this.protocols})}catch{this.ws=new du(e,this.protocols)}this.ws.binaryType="arraybuffer",this.ws.onopen=this.events.onopen,this.ws.onmessage=this.events.onmessage,this.ws.onclose=this.events.onclose,this.ws.onerror=this.events.onerror}close(e,t){this.ws.close(e,t)}get isOpen(){return this.ws.readyState===du.OPEN}};Cr.WebSocketTransport=fu});var zp=Ot(mc=>{"use strict";Object.defineProperty(mc,"__esModule",{value:!0});mc.Connection=void 0;var zM=kp(),pu=class{constructor(){this.events={},this.transport=new zM.WebSocketTransport(this.events)}send(e){this.transport.send(e)}connect(e,t){this.transport.connect(e,t)}close(e,t){this.transport.close(e,t)}get isOpen(){return this.transport.isOpen}};mc.Connection=pu});var mu=Ot(Cn=>{"use strict";Object.defineProperty(Cn,"__esModule",{value:!0});Cn.utf8Length=Cn.utf8Read=Cn.ErrorCode=Cn.Protocol=void 0;var HM;(function(s){s[s.HANDSHAKE=9]="HANDSHAKE",s[s.JOIN_ROOM=10]="JOIN_ROOM",s[s.ERROR=11]="ERROR",s[s.LEAVE_ROOM=12]="LEAVE_ROOM",s[s.ROOM_DATA=13]="ROOM_DATA",s[s.ROOM_STATE=14]="ROOM_STATE",s[s.ROOM_STATE_PATCH=15]="ROOM_STATE_PATCH",s[s.ROOM_DATA_SCHEMA=16]="ROOM_DATA_SCHEMA",s[s.ROOM_DATA_BYTES=17]="ROOM_DATA_BYTES"})(HM=Cn.Protocol||(Cn.Protocol={}));var VM;(function(s){s[s.MATCHMAKE_NO_HANDLER=4210]="MATCHMAKE_NO_HANDLER",s[s.MATCHMAKE_INVALID_CRITERIA=4211]="MATCHMAKE_INVALID_CRITERIA",s[s.MATCHMAKE_INVALID_ROOM_ID=4212]="MATCHMAKE_INVALID_ROOM_ID",s[s.MATCHMAKE_UNHANDLED=4213]="MATCHMAKE_UNHANDLED",s[s.MATCHMAKE_EXPIRED=4214]="MATCHMAKE_EXPIRED",s[s.AUTH_FAILED=4215]="AUTH_FAILED",s[s.APPLICATION_ERROR=4216]="APPLICATION_ERROR"})(VM=Cn.ErrorCode||(Cn.ErrorCode={}));function GM(s,e){let t=s[e++];for(var n="",i=0,r=e,o=e+t;r<o;r++){var a=s[r];if(!(a&128)){n+=String.fromCharCode(a);continue}if((a&224)===192){n+=String.fromCharCode((a&31)<<6|s[++r]&63);continue}if((a&240)===224){n+=String.fromCharCode((a&15)<<12|(s[++r]&63)<<6|(s[++r]&63)<<0);continue}if((a&248)===240){i=(a&7)<<18|(s[++r]&63)<<12|(s[++r]&63)<<6|(s[++r]&63)<<0,i>=65536?(i-=65536,n+=String.fromCharCode((i>>>10)+55296,(i&1023)+56320)):n+=String.fromCharCode(i);continue}throw new Error("Invalid byte "+a.toString(16))}return n}Cn.utf8Read=GM;function WM(s=""){let e=0,t=0;for(let n=0,i=s.length;n<i;n++)e=s.charCodeAt(n),e<128?t+=1:e<2048?t+=2:e<55296||e>=57344?t+=3:(n++,t+=4);return t+1}Cn.utf8Length=WM});var gu=Ot(Ir=>{"use strict";Object.defineProperty(Ir,"__esModule",{value:!0});Ir.getSerializer=Ir.registerSerializer=void 0;var Hp={};function $M(s,e){Hp[s]=e}Ir.registerSerializer=$M;function XM(s){let e=Hp[s];if(!e)throw new Error("missing serializer: "+s);return e}Ir.getSerializer=XM});var yu=Ot(gc=>{"use strict";Object.defineProperty(gc,"__esModule",{value:!0});gc.createNanoEvents=void 0;var qM=()=>({emit(s,...e){let t=this.events[s]||[];for(let n=0,i=t.length;n<i;n++)t[n](...e)},events:{},on(s,e){var t;return!((t=this.events[s])===null||t===void 0)&&t.push(e)||(this.events[s]=[e]),()=>{var n;this.events[s]=(n=this.events[s])===null||n===void 0?void 0:n.filter(i=>e!==i)}}});gc.createNanoEvents=qM});var Vp=Ot(Pr=>{"use strict";Object.defineProperty(Pr,"__esModule",{value:!0});Pr.createSignal=Pr.EventEmitter=void 0;var yc=class{constructor(){this.handlers=[]}register(e,t=!1){return this.handlers.push(e),this}invoke(...e){this.handlers.forEach(t=>t.apply(this,e))}invokeAsync(...e){return Promise.all(this.handlers.map(t=>t.apply(this,e)))}remove(e){let t=this.handlers.indexOf(e);this.handlers[t]=this.handlers[this.handlers.length-1],this.handlers.pop()}clear(){this.handlers=[]}};Pr.EventEmitter=yc;function YM(){let s=new yc;function e(t){return s.register(t,this===null)}return e.once=t=>{let n=function(...i){t.apply(this,i),s.remove(n)};s.register(n)},e.remove=t=>s.remove(t),e.invoke=(...t)=>s.invoke(...t),e.invokeAsync=(...t)=>s.invokeAsync(...t),e.clear=()=>s.clear(),e}Pr.createSignal=YM});var xu=Ot((xc,Gp)=>{(function(s,e){typeof xc=="object"&&typeof Gp<"u"?e(xc):typeof define=="function"&&define.amd?define(["exports"],e):(s=typeof globalThis<"u"?globalThis:s||self,e(s.schema={}))})(xc,function(s){"use strict";var e=function(x,p){return e=Object.setPrototypeOf||{__proto__:[]}instanceof Array&&function(v,E){v.__proto__=E}||function(v,E){for(var H in E)Object.prototype.hasOwnProperty.call(E,H)&&(v[H]=E[H])},e(x,p)};function t(x,p){if(typeof p!="function"&&p!==null)throw new TypeError("Class extends value "+String(p)+" is not a constructor or null");e(x,p);function v(){this.constructor=x}x.prototype=p===null?Object.create(p):(v.prototype=p.prototype,new v)}function n(x,p,v,E){var H=arguments.length,Q=H<3?p:E===null?E=Object.getOwnPropertyDescriptor(p,v):E,Le;if(typeof Reflect=="object"&&typeof Reflect.decorate=="function")Q=Reflect.decorate(x,p,v,E);else for(var Re=x.length-1;Re>=0;Re--)(Le=x[Re])&&(Q=(H<3?Le(Q):H>3?Le(p,v,Q):Le(p,v))||Q);return H>3&&Q&&Object.defineProperty(p,v,Q),Q}function i(x,p,v){if(v||arguments.length===2)for(var E=0,H=p.length,Q;E<H;E++)(Q||!(E in p))&&(Q||(Q=Array.prototype.slice.call(p,0,E)),Q[E]=p[E]);return x.concat(Q||Array.prototype.slice.call(p))}typeof SuppressedError=="function"&&SuppressedError;var r=255,o=213;s.OPERATION=void 0,function(x){x[x.ADD=128]="ADD",x[x.REPLACE=0]="REPLACE",x[x.DELETE=64]="DELETE",x[x.DELETE_AND_ADD=192]="DELETE_AND_ADD",x[x.TOUCH=1]="TOUCH",x[x.CLEAR=10]="CLEAR"}(s.OPERATION||(s.OPERATION={}));var a=function(){function x(p,v,E){this.changed=!1,this.changes=new Map,this.allChanges=new Set,this.caches={},this.currentCustomOperation=0,this.ref=p,this.setParent(v,E)}return x.prototype.setParent=function(p,v,E){var H=this;if(this.indexes||(this.indexes=this.ref instanceof pt?this.ref._definition.indexes:{}),this.parent=p,this.parentIndex=E,!!v)if(this.root=v,this.ref instanceof pt){var Q=this.ref._definition;for(var Le in Q.schema){var Re=this.ref[Le];if(Re&&Re.$changes){var rt=Q.indexes[Le];Re.$changes.setParent(this.ref,v,rt)}}}else typeof this.ref=="object"&&this.ref.forEach(function(tt,Ne){if(tt instanceof pt){var st=tt.$changes,Ue=H.ref.$changes.indexes[Ne];st.setParent(H.ref,H.root,Ue)}})},x.prototype.operation=function(p){this.changes.set(--this.currentCustomOperation,p)},x.prototype.change=function(p,v){v===void 0&&(v=s.OPERATION.ADD);var E=typeof p=="number"?p:this.indexes[p];this.assertValidIndex(E,p);var H=this.changes.get(E);(!H||H.op===s.OPERATION.DELETE||H.op===s.OPERATION.TOUCH)&&this.changes.set(E,{op:H&&H.op===s.OPERATION.DELETE?s.OPERATION.DELETE_AND_ADD:v,index:E}),this.allChanges.add(E),this.changed=!0,this.touchParents()},x.prototype.touch=function(p){var v=typeof p=="number"?p:this.indexes[p];this.assertValidIndex(v,p),this.changes.has(v)||this.changes.set(v,{op:s.OPERATION.TOUCH,index:v}),this.allChanges.add(v),this.touchParents()},x.prototype.touchParents=function(){this.parent&&this.parent.$changes.touch(this.parentIndex)},x.prototype.getType=function(p){if(this.ref._definition){var v=this.ref._definition;return v.schema[v.fieldsByIndex[p]]}else{var v=this.parent._definition,E=v.schema[v.fieldsByIndex[this.parentIndex]];return Object.values(E)[0]}},x.prototype.getChildrenFilter=function(){var p=this.parent._definition.childFilters;return p&&p[this.parentIndex]},x.prototype.getValue=function(p){return this.ref.getByIndex(p)},x.prototype.delete=function(p){var v=typeof p=="number"?p:this.indexes[p];if(v===void 0){console.warn("@colyseus/schema ".concat(this.ref.constructor.name,": trying to delete non-existing index: ").concat(p," (").concat(v,")"));return}var E=this.getValue(v);this.changes.set(v,{op:s.OPERATION.DELETE,index:v}),this.allChanges.delete(v),delete this.caches[v],E&&E.$changes&&(E.$changes.parent=void 0),this.changed=!0,this.touchParents()},x.prototype.discard=function(p,v){var E=this;p===void 0&&(p=!1),v===void 0&&(v=!1),this.ref instanceof pt||this.changes.forEach(function(H){if(H.op===s.OPERATION.DELETE){var Q=E.ref.getIndex(H.index);delete E.indexes[Q]}}),this.changes.clear(),this.changed=p,v&&this.allChanges.clear(),this.currentCustomOperation=0},x.prototype.discardAll=function(){var p=this;this.changes.forEach(function(v){var E=p.getValue(v.index);E&&E.$changes&&E.$changes.discardAll()}),this.discard()},x.prototype.cache=function(p,v){this.caches[p]=v},x.prototype.clone=function(){return new x(this.ref,this.parent,this.root)},x.prototype.ensureRefId=function(){this.refId===void 0&&(this.refId=this.root.getNextUniqueId())},x.prototype.assertValidIndex=function(p,v){if(p===void 0)throw new Error('ChangeTree: missing index for field "'.concat(v,'"'))},x}();function c(x,p,v,E){return x[p]||(x[p]=[]),x[p].push(v),E?.forEach(function(H,Q){return v(H,Q)}),function(){return h(x[p],x[p].indexOf(v))}}function l(x){var p=this,v=typeof this.$changes.getType()!="string";this.$items.forEach(function(E,H){x.push({refId:p.$changes.refId,op:s.OPERATION.DELETE,field:H,value:void 0,previousValue:E}),v&&p.$changes.root.removeRef(E.$changes.refId)})}function h(x,p){if(p===-1||p>=x.length)return!1;for(var v=x.length-1,E=p;E<v;E++)x[E]=x[E+1];return x.length=v,!0}var u=function(x,p){var v=x.toString(),E=p.toString();return v<E?-1:v>E?1:0};function d(x){return x.$proxy=!0,x=new Proxy(x,{get:function(p,v){return typeof v!="symbol"&&!isNaN(v)?p.at(v):p[v]},set:function(p,v,E){if(typeof v!="symbol"&&!isNaN(v)){var H=Array.from(p.$items.keys()),Q=parseInt(H[v]||v);E==null?p.deleteAt(Q):p.setAt(Q,E)}else p[v]=E;return!0},deleteProperty:function(p,v){return typeof v=="number"?p.deleteAt(v):delete p[v],!0},has:function(p,v){return typeof v!="symbol"&&!isNaN(Number(v))?p.$items.has(Number(v)):Reflect.has(p,v)}}),x}var f=function(){function x(){for(var p=[],v=0;v<arguments.length;v++)p[v]=arguments[v];this.$changes=new a(this),this.$items=new Map,this.$indexes=new Map,this.$refId=0,this.push.apply(this,p)}return x.prototype.onAdd=function(p,v){return v===void 0&&(v=!0),c(this.$callbacks||(this.$callbacks={}),s.OPERATION.ADD,p,v?this.$items:void 0)},x.prototype.onRemove=function(p){return c(this.$callbacks||(this.$callbacks={}),s.OPERATION.DELETE,p)},x.prototype.onChange=function(p){return c(this.$callbacks||(this.$callbacks={}),s.OPERATION.REPLACE,p)},x.is=function(p){return Array.isArray(p)||p.array!==void 0},Object.defineProperty(x.prototype,"length",{get:function(){return this.$items.size},set:function(p){p===0?this.clear():this.splice(p,this.length-p)},enumerable:!1,configurable:!0}),x.prototype.push=function(){for(var p=this,v=[],E=0;E<arguments.length;E++)v[E]=arguments[E];var H;return v.forEach(function(Q){H=p.$refId++,p.setAt(H,Q)}),H},x.prototype.pop=function(){var p=Array.from(this.$indexes.values()).pop();if(p!==void 0){this.$changes.delete(p),this.$indexes.delete(p);var v=this.$items.get(p);return this.$items.delete(p),v}},x.prototype.at=function(p){if(p=Math.trunc(p)||0,p<0&&(p+=this.length),!(p<0||p>=this.length)){var v=Array.from(this.$items.keys())[p];return this.$items.get(v)}},x.prototype.setAt=function(p,v){var E,H;if(v==null){console.error("ArraySchema items cannot be null nor undefined; Use `deleteAt(index)` instead.");return}if(this.$items.get(p)!==v){v.$changes!==void 0&&v.$changes.setParent(this,this.$changes.root,p);var Q=(H=(E=this.$changes.indexes[p])===null||E===void 0?void 0:E.op)!==null&&H!==void 0?H:s.OPERATION.ADD;this.$changes.indexes[p]=p,this.$indexes.set(p,p),this.$items.set(p,v),this.$changes.change(p,Q)}},x.prototype.deleteAt=function(p){var v=Array.from(this.$items.keys())[p];return v===void 0?!1:this.$deleteAt(v)},x.prototype.$deleteAt=function(p){return this.$changes.delete(p),this.$indexes.delete(p),this.$items.delete(p)},x.prototype.clear=function(p){this.$changes.discard(!0,!0),this.$changes.indexes={},this.$indexes.clear(),p&&l.call(this,p),this.$items.clear(),this.$changes.operation({index:0,op:s.OPERATION.CLEAR}),this.$changes.touchParents()},x.prototype.concat=function(){for(var p,v=[],E=0;E<arguments.length;E++)v[E]=arguments[E];return new(x.bind.apply(x,i([void 0],(p=Array.from(this.$items.values())).concat.apply(p,v),!1)))},x.prototype.join=function(p){return Array.from(this.$items.values()).join(p)},x.prototype.reverse=function(){var p=this,v=Array.from(this.$items.keys()),E=Array.from(this.$items.values()).reverse();return E.forEach(function(H,Q){p.setAt(v[Q],H)}),this},x.prototype.shift=function(){var p=Array.from(this.$items.keys()),v=p.shift();if(v!==void 0){var E=this.$items.get(v);return this.$deleteAt(v),E}},x.prototype.slice=function(p,v){var E=new x;return E.push.apply(E,Array.from(this.$items.values()).slice(p,v)),E},x.prototype.sort=function(p){var v=this;p===void 0&&(p=u);var E=Array.from(this.$items.keys()),H=Array.from(this.$items.values()).sort(p);return H.forEach(function(Q,Le){v.setAt(E[Le],Q)}),this},x.prototype.splice=function(p,v){v===void 0&&(v=this.length-p);for(var E=[],H=2;H<arguments.length;H++)E[H-2]=arguments[H];for(var Q=Array.from(this.$items.keys()),Le=[],Re=p;Re<p+v;Re++)Le.push(this.$items.get(Q[Re])),this.$deleteAt(Q[Re]);for(var Re=0;Re<E.length;Re++)this.setAt(p+Re,E[Re]);return Le},x.prototype.unshift=function(){for(var p=this,v=[],E=0;E<arguments.length;E++)v[E]=arguments[E];var H=this.length,Q=v.length,Le=Array.from(this.$items.values());return v.forEach(function(Re,rt){p.setAt(rt,Re)}),Le.forEach(function(Re,rt){p.setAt(Q+rt,Re)}),H+Q},x.prototype.indexOf=function(p,v){return Array.from(this.$items.values()).indexOf(p,v)},x.prototype.lastIndexOf=function(p,v){return v===void 0&&(v=this.length-1),Array.from(this.$items.values()).lastIndexOf(p,v)},x.prototype.every=function(p,v){return Array.from(this.$items.values()).every(p,v)},x.prototype.some=function(p,v){return Array.from(this.$items.values()).some(p,v)},x.prototype.forEach=function(p,v){Array.from(this.$items.values()).forEach(p,v)},x.prototype.map=function(p,v){return Array.from(this.$items.values()).map(p,v)},x.prototype.filter=function(p,v){return Array.from(this.$items.values()).filter(p,v)},x.prototype.reduce=function(p,v){return Array.prototype.reduce.apply(Array.from(this.$items.values()),arguments)},x.prototype.reduceRight=function(p,v){return Array.prototype.reduceRight.apply(Array.from(this.$items.values()),arguments)},x.prototype.find=function(p,v){return Array.from(this.$items.values()).find(p,v)},x.prototype.findIndex=function(p,v){return Array.from(this.$items.values()).findIndex(p,v)},x.prototype.fill=function(p,v,E){throw new Error("ArraySchema#fill() not implemented")},x.prototype.copyWithin=function(p,v,E){throw new Error("ArraySchema#copyWithin() not implemented")},x.prototype.toString=function(){return this.$items.toString()},x.prototype.toLocaleString=function(){return this.$items.toLocaleString()},x.prototype[Symbol.iterator]=function(){return Array.from(this.$items.values())[Symbol.iterator]()},Object.defineProperty(x,Symbol.species,{get:function(){return x},enumerable:!1,configurable:!0}),x.prototype.entries=function(){return this.$items.entries()},x.prototype.keys=function(){return this.$items.keys()},x.prototype.values=function(){return this.$items.values()},x.prototype.includes=function(p,v){return Array.from(this.$items.values()).includes(p,v)},x.prototype.flatMap=function(p,v){throw new Error("ArraySchema#flatMap() is not supported.")},x.prototype.flat=function(p){throw new Error("ArraySchema#flat() is not supported.")},x.prototype.findLast=function(){var p=Array.from(this.$items.values());return p.findLast.apply(p,arguments)},x.prototype.findLastIndex=function(){var p=Array.from(this.$items.values());return p.findLastIndex.apply(p,arguments)},x.prototype.with=function(p,v){var E=Array.from(this.$items.values());return E[p]=v,new(x.bind.apply(x,i([void 0],E,!1)))},x.prototype.toReversed=function(){return Array.from(this.$items.values()).reverse()},x.prototype.toSorted=function(p){return Array.from(this.$items.values()).sort(p)},x.prototype.toSpliced=function(p,v){var E=Array.from(this.$items.values());return E.toSpliced.apply(E,arguments)},x.prototype.setIndex=function(p,v){this.$indexes.set(p,v)},x.prototype.getIndex=function(p){return this.$indexes.get(p)},x.prototype.getByIndex=function(p){return this.$items.get(this.$indexes.get(p))},x.prototype.deleteByIndex=function(p){var v=this.$indexes.get(p);this.$items.delete(v),this.$indexes.delete(p)},x.prototype.toArray=function(){return Array.from(this.$items.values())},x.prototype.toJSON=function(){return this.toArray().map(function(p){return typeof p.toJSON=="function"?p.toJSON():p})},x.prototype.clone=function(p){var v;return p?v=new(x.bind.apply(x,i([void 0],Array.from(this.$items.values()),!1))):v=new(x.bind.apply(x,i([void 0],this.map(function(E){return E.$changes?E.clone():E}),!1))),v},x}();function g(x){return x.$proxy=!0,x=new Proxy(x,{get:function(p,v){return typeof v!="symbol"&&typeof p[v]>"u"?p.get(v):p[v]},set:function(p,v,E){return typeof v!="symbol"&&v.indexOf("$")===-1&&v!=="onAdd"&&v!=="onRemove"&&v!=="onChange"?p.set(v,E):p[v]=E,!0},deleteProperty:function(p,v){return p.delete(v),!0}}),x}var _=function(){function x(p){var v=this;if(this.$changes=new a(this),this.$items=new Map,this.$indexes=new Map,this.$refId=0,p)if(p instanceof Map||p instanceof x)p.forEach(function(H,Q){return v.set(Q,H)});else for(var E in p)this.set(E,p[E])}return x.prototype.onAdd=function(p,v){return v===void 0&&(v=!0),c(this.$callbacks||(this.$callbacks={}),s.OPERATION.ADD,p,v?this.$items:void 0)},x.prototype.onRemove=function(p){return c(this.$callbacks||(this.$callbacks={}),s.OPERATION.DELETE,p)},x.prototype.onChange=function(p){return c(this.$callbacks||(this.$callbacks={}),s.OPERATION.REPLACE,p)},x.is=function(p){return p.map!==void 0},x.prototype[Symbol.iterator]=function(){return this.$items[Symbol.iterator]()},Object.defineProperty(x.prototype,Symbol.toStringTag,{get:function(){return this.$items[Symbol.toStringTag]},enumerable:!1,configurable:!0}),Object.defineProperty(x,Symbol.species,{get:function(){return x},enumerable:!1,configurable:!0}),x.prototype.set=function(p,v){if(v==null)throw new Error("MapSchema#set('".concat(p,"', ").concat(v,"): trying to set ").concat(v," value on '").concat(p,"'."));p=p.toString();var E=typeof this.$changes.indexes[p]<"u",H=E?this.$changes.indexes[p]:this.$refId++,Q=E?s.OPERATION.REPLACE:s.OPERATION.ADD,Le=v.$changes!==void 0;if(Le&&v.$changes.setParent(this,this.$changes.root,H),!E)this.$changes.indexes[p]=H,this.$indexes.set(H,p);else{if(!Le&&this.$items.get(p)===v)return;Le&&this.$items.get(p)!==v&&(Q=s.OPERATION.ADD)}return this.$items.set(p,v),this.$changes.change(p,Q),this},x.prototype.get=function(p){return this.$items.get(p)},x.prototype.delete=function(p){return this.$changes.delete(p.toString()),this.$items.delete(p)},x.prototype.clear=function(p){this.$changes.discard(!0,!0),this.$changes.indexes={},this.$indexes.clear(),p&&l.call(this,p),this.$items.clear(),this.$changes.operation({index:0,op:s.OPERATION.CLEAR}),this.$changes.touchParents()},x.prototype.has=function(p){return this.$items.has(p)},x.prototype.forEach=function(p){this.$items.forEach(p)},x.prototype.entries=function(){return this.$items.entries()},x.prototype.keys=function(){return this.$items.keys()},x.prototype.values=function(){return this.$items.values()},Object.defineProperty(x.prototype,"size",{get:function(){return this.$items.size},enumerable:!1,configurable:!0}),x.prototype.setIndex=function(p,v){this.$indexes.set(p,v)},x.prototype.getIndex=function(p){return this.$indexes.get(p)},x.prototype.getByIndex=function(p){return this.$items.get(this.$indexes.get(p))},x.prototype.deleteByIndex=function(p){var v=this.$indexes.get(p);this.$items.delete(v),this.$indexes.delete(p)},x.prototype.toJSON=function(){var p={};return this.forEach(function(v,E){p[E]=typeof v.toJSON=="function"?v.toJSON():v}),p},x.prototype.clone=function(p){var v;return p?v=Object.assign(new x,this):(v=new x,this.forEach(function(E,H){E.$changes?v.set(H,E.clone()):v.set(H,E)})),v},x}(),y={};function m(x,p){y[x]=p}function w(x){return y[x]}var A=function(){function x(){this.indexes={},this.fieldsByIndex={},this.deprecated={},this.descriptors={}}return x.create=function(p){var v=new x;return v.schema=Object.assign({},p&&p.schema||{}),v.indexes=Object.assign({},p&&p.indexes||{}),v.fieldsByIndex=Object.assign({},p&&p.fieldsByIndex||{}),v.descriptors=Object.assign({},p&&p.descriptors||{}),v.deprecated=Object.assign({},p&&p.deprecated||{}),v},x.prototype.addField=function(p,v){var E=this.getNextFieldIndex();this.fieldsByIndex[E]=p,this.indexes[p]=E,this.schema[p]=Array.isArray(v)?{array:v[0]}:v},x.prototype.hasField=function(p){return this.indexes[p]!==void 0},x.prototype.addFilter=function(p,v){return this.filters||(this.filters={},this.indexesWithFilters=[]),this.filters[this.indexes[p]]=v,this.indexesWithFilters.push(this.indexes[p]),!0},x.prototype.addChildrenFilter=function(p,v){var E=this.indexes[p],H=this.schema[p];if(w(Object.keys(H)[0]))return this.childFilters||(this.childFilters={}),this.childFilters[E]=v,!0;console.warn("@filterChildren: field '".concat(p,"' can't have children. Ignoring filter."))},x.prototype.getChildrenFilter=function(p){return this.childFilters&&this.childFilters[this.indexes[p]]},x.prototype.getNextFieldIndex=function(){return Object.keys(this.schema||{}).length},x}();function M(x){return x._context&&x._context.useFilters}var L=function(){function x(){this.types={},this.schemas=new Map,this.useFilters=!1}return x.prototype.has=function(p){return this.schemas.has(p)},x.prototype.get=function(p){return this.types[p]},x.prototype.add=function(p,v){v===void 0&&(v=this.schemas.size),p._definition=A.create(p._definition),p._typeid=v,this.types[v]=p,this.schemas.set(p,v)},x.create=function(p){return p===void 0&&(p={}),function(v){return p.context||(p.context=new x),D(v,p)}},x}(),P=new L;function D(x,p){return p===void 0&&(p={}),function(v,E){var H=p.context||P,Q=v.constructor;if(Q._context=H,!x)throw new Error("".concat(Q.name,': @type() reference provided for "').concat(E,`" is undefined. Make sure you don't have any circular dependencies.`));H.has(Q)||H.add(Q);var Le=Q._definition;if(Le.addField(E,x),Le.descriptors[E]){if(Le.deprecated[E])return;try{throw new Error("@colyseus/schema: Duplicate '".concat(E,"' definition on '").concat(Q.name,`'.
Check @type() annotation`))}catch(Ue){var Re=Ue.stack.split(`
`)[4].trim();throw new Error("".concat(Ue.message," ").concat(Re))}}var rt=f.is(x),tt=!rt&&_.is(x);if(typeof x!="string"&&!pt.is(x)){var Ne=Object.values(x)[0];typeof Ne!="string"&&!H.has(Ne)&&H.add(Ne)}if(p.manual){Le.descriptors[E]={enumerable:!0,configurable:!0,writable:!0};return}var st="_".concat(E);Le.descriptors[st]={enumerable:!1,configurable:!1,writable:!0},Le.descriptors[E]={get:function(){return this[st]},set:function(Ue){Ue!==this[st]&&(Ue!=null?(rt&&!(Ue instanceof f)&&(Ue=new(f.bind.apply(f,i([void 0],Ue,!1)))),tt&&!(Ue instanceof _)&&(Ue=new _(Ue)),Ue.$proxy===void 0&&(tt?Ue=g(Ue):rt&&(Ue=d(Ue))),this.$changes.change(E),Ue.$changes&&Ue.$changes.setParent(this,this.$changes.root,this._definition.indexes[E])):this[st]!==void 0&&this.$changes.delete(E),this[st]=Ue)},enumerable:!0,configurable:!0}}}function B(x){return function(p,v){var E=p.constructor,H=E._definition;H.addFilter(v,x)&&(E._context.useFilters=!0)}}function R(x){return function(p,v){var E=p.constructor,H=E._definition;H.addChildrenFilter(v,x)&&(E._context.useFilters=!0)}}function T(x){return x===void 0&&(x=!0),function(p,v){var E=p.constructor,H=E._definition;H.deprecated[v]=!0,x&&(H.descriptors[v]={get:function(){throw new Error("".concat(v," is deprecated."))},set:function(Q){},enumerable:!1,configurable:!0})}}function F(x,p,v){v===void 0&&(v={}),v.context||(v.context=x._context||v.context||P);for(var E in p)D(p[E],v)(x.prototype,E);return x}function $(x){for(var p=0,v=0,E=0,H=x.length;E<H;E++)p=x.charCodeAt(E),p<128?v+=1:p<2048?v+=2:p<55296||p>=57344?v+=3:(E++,v+=4);return v}function W(x,p,v){for(var E=0,H=0,Q=v.length;H<Q;H++)E=v.charCodeAt(H),E<128?x[p++]=E:E<2048?(x[p++]=192|E>>6,x[p++]=128|E&63):E<55296||E>=57344?(x[p++]=224|E>>12,x[p++]=128|E>>6&63,x[p++]=128|E&63):(H++,E=65536+((E&1023)<<10|v.charCodeAt(H)&1023),x[p++]=240|E>>18,x[p++]=128|E>>12&63,x[p++]=128|E>>6&63,x[p++]=128|E&63)}function X(x,p){x.push(p&255)}function J(x,p){x.push(p&255)}function Z(x,p){x.push(p&255),x.push(p>>8&255)}function ue(x,p){x.push(p&255),x.push(p>>8&255)}function Y(x,p){x.push(p&255),x.push(p>>8&255),x.push(p>>16&255),x.push(p>>24&255)}function K(x,p){var v=p>>24,E=p>>16,H=p>>8,Q=p;x.push(Q&255),x.push(H&255),x.push(E&255),x.push(v&255)}function ne(x,p){var v=Math.floor(p/Math.pow(2,32)),E=p>>>0;K(x,E),K(x,v)}function de(x,p){var v=p/Math.pow(2,32)>>0,E=p>>>0;K(x,E),K(x,v)}function we(x,p){pe(x,p)}function He(x,p){Ce(x,p)}var q=new Int32Array(2),ae=new Float32Array(q.buffer),Ee=new Float64Array(q.buffer);function pe(x,p){ae[0]=p,Y(x,q[0])}function Ce(x,p){Ee[0]=p,Y(x,q[0]),Y(x,q[1])}function Xe(x,p){return J(x,p?1:0)}function Ke(x,p){p||(p="");var v=$(p),E=0;if(v<32)x.push(v|160),E=1;else if(v<256)x.push(217),J(x,v),E=2;else if(v<65536)x.push(218),ue(x,v),E=3;else if(v<4294967296)x.push(219),K(x,v),E=5;else throw new Error("String too long");return W(x,x.length,p),E+v}function et(x,p){if(isNaN(p))return et(x,0);if(isFinite(p)){if(p!==(p|0))return x.push(203),Ce(x,p),9}else return et(x,p>0?Number.MAX_SAFE_INTEGER:-Number.MAX_SAFE_INTEGER);return p>=0?p<128?(J(x,p),1):p<256?(x.push(204),J(x,p),2):p<65536?(x.push(205),ue(x,p),3):p<4294967296?(x.push(206),K(x,p),5):(x.push(207),de(x,p),9):p>=-32?(x.push(224|p+32),1):p>=-128?(x.push(208),X(x,p),2):p>=-32768?(x.push(209),Z(x,p),3):p>=-2147483648?(x.push(210),Y(x,p),5):(x.push(211),ne(x,p),9)}var ot=Object.freeze({__proto__:null,boolean:Xe,float32:we,float64:He,int16:Z,int32:Y,int64:ne,int8:X,number:et,string:Ke,uint16:ue,uint32:K,uint64:de,uint8:J,utf8Write:W,writeFloat32:pe,writeFloat64:Ce});function Nt(x,p,v){for(var E="",H=0,Q=p,Le=p+v;Q<Le;Q++){var Re=x[Q];if(!(Re&128)){E+=String.fromCharCode(Re);continue}if((Re&224)===192){E+=String.fromCharCode((Re&31)<<6|x[++Q]&63);continue}if((Re&240)===224){E+=String.fromCharCode((Re&15)<<12|(x[++Q]&63)<<6|(x[++Q]&63)<<0);continue}if((Re&248)===240){H=(Re&7)<<18|(x[++Q]&63)<<12|(x[++Q]&63)<<6|(x[++Q]&63)<<0,H>=65536?(H-=65536,E+=String.fromCharCode((H>>>10)+55296,(H&1023)+56320)):E+=String.fromCharCode(H);continue}console.error("Invalid byte "+Re.toString(16))}return E}function V(x,p){return Wt(x,p)<<24>>24}function Wt(x,p){return x[p.offset++]}function at(x,p){return it(x,p)<<16>>16}function it(x,p){return x[p.offset++]|x[p.offset++]<<8}function De(x,p){return x[p.offset++]|x[p.offset++]<<8|x[p.offset++]<<16|x[p.offset++]<<24}function gt(x,p){return De(x,p)>>>0}function ze(x,p){return Pe(x,p)}function I(x,p){return me(x,p)}function S(x,p){var v=gt(x,p),E=De(x,p)*Math.pow(2,32);return E+v}function G(x,p){var v=gt(x,p),E=gt(x,p)*Math.pow(2,32);return E+v}var te=new Int32Array(2),se=new Float32Array(te.buffer),ee=new Float64Array(te.buffer);function Pe(x,p){return te[0]=De(x,p),se[0]}function me(x,p){return te[0]=De(x,p),te[1]=De(x,p),ee[0]}function Te(x,p){return Wt(x,p)>0}function dt(x,p){var v=x[p.offset++],E;v<192?E=v&31:v===217?E=Wt(x,p):v===218?E=it(x,p):v===219&&(E=gt(x,p));var H=Nt(x,p.offset,E);return p.offset+=E,H}function fe(x,p){var v=x[p.offset];return v<192&&v>160||v===217||v===218||v===219}function be(x,p){var v=x[p.offset++];if(v<128)return v;if(v===202)return Pe(x,p);if(v===203)return me(x,p);if(v===204)return Wt(x,p);if(v===205)return it(x,p);if(v===206)return gt(x,p);if(v===207)return G(x,p);if(v===208)return V(x,p);if(v===209)return at(x,p);if(v===210)return De(x,p);if(v===211)return S(x,p);if(v>223)return(255-v+1)*-1}function Ve(x,p){var v=x[p.offset];return v<128||v>=202&&v<=211}function $e(x,p){return x[p.offset]<160}function Ae(x,p){return x[p.offset-1]===r&&(x[p.offset]<128||x[p.offset]>=202&&x[p.offset]<=211)}var ct=Object.freeze({__proto__:null,arrayCheck:$e,boolean:Te,float32:ze,float64:I,int16:at,int32:De,int64:S,int8:V,number:be,numberCheck:Ve,readFloat32:Pe,readFloat64:me,string:dt,stringCheck:fe,switchStructureCheck:Ae,uint16:it,uint32:gt,uint64:G,uint8:Wt}),je=function(){function x(p){var v=this;this.$changes=new a(this),this.$items=new Map,this.$indexes=new Map,this.$refId=0,p&&p.forEach(function(E){return v.add(E)})}return x.prototype.onAdd=function(p,v){return v===void 0&&(v=!0),c(this.$callbacks||(this.$callbacks=[]),s.OPERATION.ADD,p,v?this.$items:void 0)},x.prototype.onRemove=function(p){return c(this.$callbacks||(this.$callbacks=[]),s.OPERATION.DELETE,p)},x.prototype.onChange=function(p){return c(this.$callbacks||(this.$callbacks=[]),s.OPERATION.REPLACE,p)},x.is=function(p){return p.collection!==void 0},x.prototype.add=function(p){var v=this.$refId++,E=p.$changes!==void 0;return E&&p.$changes.setParent(this,this.$changes.root,v),this.$changes.indexes[v]=v,this.$indexes.set(v,v),this.$items.set(v,p),this.$changes.change(v),v},x.prototype.at=function(p){var v=Array.from(this.$items.keys())[p];return this.$items.get(v)},x.prototype.entries=function(){return this.$items.entries()},x.prototype.delete=function(p){for(var v=this.$items.entries(),E,H;(H=v.next())&&!H.done;)if(p===H.value[1]){E=H.value[0];break}return E===void 0?!1:(this.$changes.delete(E),this.$indexes.delete(E),this.$items.delete(E))},x.prototype.clear=function(p){this.$changes.discard(!0,!0),this.$changes.indexes={},this.$indexes.clear(),p&&l.call(this,p),this.$items.clear(),this.$changes.operation({index:0,op:s.OPERATION.CLEAR}),this.$changes.touchParents()},x.prototype.has=function(p){return Array.from(this.$items.values()).some(function(v){return v===p})},x.prototype.forEach=function(p){var v=this;this.$items.forEach(function(E,H,Q){return p(E,H,v)})},x.prototype.values=function(){return this.$items.values()},Object.defineProperty(x.prototype,"size",{get:function(){return this.$items.size},enumerable:!1,configurable:!0}),x.prototype.setIndex=function(p,v){this.$indexes.set(p,v)},x.prototype.getIndex=function(p){return this.$indexes.get(p)},x.prototype.getByIndex=function(p){return this.$items.get(this.$indexes.get(p))},x.prototype.deleteByIndex=function(p){var v=this.$indexes.get(p);this.$items.delete(v),this.$indexes.delete(p)},x.prototype.toArray=function(){return Array.from(this.$items.values())},x.prototype.toJSON=function(){var p=[];return this.forEach(function(v,E){p.push(typeof v.toJSON=="function"?v.toJSON():v)}),p},x.prototype.clone=function(p){var v;return p?v=Object.assign(new x,this):(v=new x,this.forEach(function(E){E.$changes?v.add(E.clone()):v.add(E)})),v},x}(),xt=function(){function x(p){var v=this;this.$changes=new a(this),this.$items=new Map,this.$indexes=new Map,this.$refId=0,p&&p.forEach(function(E){return v.add(E)})}return x.prototype.onAdd=function(p,v){return v===void 0&&(v=!0),c(this.$callbacks||(this.$callbacks=[]),s.OPERATION.ADD,p,v?this.$items:void 0)},x.prototype.onRemove=function(p){return c(this.$callbacks||(this.$callbacks=[]),s.OPERATION.DELETE,p)},x.prototype.onChange=function(p){return c(this.$callbacks||(this.$callbacks=[]),s.OPERATION.REPLACE,p)},x.is=function(p){return p.set!==void 0},x.prototype.add=function(p){var v,E;if(this.has(p))return!1;var H=this.$refId++;p.$changes!==void 0&&p.$changes.setParent(this,this.$changes.root,H);var Q=(E=(v=this.$changes.indexes[H])===null||v===void 0?void 0:v.op)!==null&&E!==void 0?E:s.OPERATION.ADD;return this.$changes.indexes[H]=H,this.$indexes.set(H,H),this.$items.set(H,p),this.$changes.change(H,Q),H},x.prototype.entries=function(){return this.$items.entries()},x.prototype.delete=function(p){for(var v=this.$items.entries(),E,H;(H=v.next())&&!H.done;)if(p===H.value[1]){E=H.value[0];break}return E===void 0?!1:(this.$changes.delete(E),this.$indexes.delete(E),this.$items.delete(E))},x.prototype.clear=function(p){this.$changes.discard(!0,!0),this.$changes.indexes={},this.$indexes.clear(),p&&l.call(this,p),this.$items.clear(),this.$changes.operation({index:0,op:s.OPERATION.CLEAR}),this.$changes.touchParents()},x.prototype.has=function(p){for(var v=this.$items.values(),E=!1,H;(H=v.next())&&!H.done;)if(p===H.value){E=!0;break}return E},x.prototype.forEach=function(p){var v=this;this.$items.forEach(function(E,H,Q){return p(E,H,v)})},x.prototype.values=function(){return this.$items.values()},Object.defineProperty(x.prototype,"size",{get:function(){return this.$items.size},enumerable:!1,configurable:!0}),x.prototype.setIndex=function(p,v){this.$indexes.set(p,v)},x.prototype.getIndex=function(p){return this.$indexes.get(p)},x.prototype.getByIndex=function(p){return this.$items.get(this.$indexes.get(p))},x.prototype.deleteByIndex=function(p){var v=this.$indexes.get(p);this.$items.delete(v),this.$indexes.delete(p)},x.prototype.toArray=function(){return Array.from(this.$items.values())},x.prototype.toJSON=function(){var p=[];return this.forEach(function(v,E){p.push(typeof v.toJSON=="function"?v.toJSON():v)}),p},x.prototype.clone=function(p){var v;return p?v=Object.assign(new x,this):(v=new x,this.forEach(function(E){E.$changes?v.add(E.clone()):v.add(E)})),v},x}(),k=function(){function x(){this.refIds=new WeakSet,this.containerIndexes=new WeakMap}return x.prototype.addRefId=function(p){this.refIds.has(p)||(this.refIds.add(p),this.containerIndexes.set(p,new Set))},x.get=function(p){return p.$filterState===void 0&&(p.$filterState=new x),p.$filterState},x}(),ye=function(){function x(){this.refs=new Map,this.refCounts={},this.deletedRefs=new Set,this.nextUniqueId=0}return x.prototype.getNextUniqueId=function(){return this.nextUniqueId++},x.prototype.addRef=function(p,v,E){E===void 0&&(E=!0),this.refs.set(p,v),E&&(this.refCounts[p]=(this.refCounts[p]||0)+1)},x.prototype.removeRef=function(p){var v=this.refCounts[p];if(v===void 0){console.warn("trying to remove reference ".concat(p," that doesn't exist"));return}if(v===0){console.warn("trying to remove reference ".concat(p," with 0 refCount"));return}this.refCounts[p]=v-1,this.deletedRefs.add(p)},x.prototype.clearRefs=function(){this.refs.clear(),this.deletedRefs.clear(),this.refCounts={}},x.prototype.garbageCollectDeletedRefs=function(){var p=this;this.deletedRefs.forEach(function(v){if(!(p.refCounts[v]>0)){var E=p.refs.get(v);if(E instanceof pt)for(var H in E._definition.schema)typeof E._definition.schema[H]!="string"&&E[H]&&E[H].$changes&&p.removeRef(E[H].$changes.refId);else{var Q=E.$changes.parent._definition,Le=Q.schema[Q.fieldsByIndex[E.$changes.parentIndex]];typeof Object.values(Le)[0]=="function"&&Array.from(E.values()).forEach(function(Re){return p.removeRef(Re.$changes.refId)})}p.refs.delete(v),delete p.refCounts[v]}}),this.deletedRefs.clear()},x}(),j=function(x){t(p,x);function p(){return x!==null&&x.apply(this,arguments)||this}return p}(Error);function ie(x,p,v,E){var H,Q=!1;switch(p){case"number":case"int8":case"uint8":case"int16":case"uint16":case"int32":case"uint32":case"int64":case"uint64":case"float32":case"float64":H="number",isNaN(x)&&console.log('trying to encode "NaN" in '.concat(v.constructor.name,"#").concat(E));break;case"string":H="string",Q=!0;break;case"boolean":return}if(typeof x!==H&&(!Q||Q&&x!==null)){var Le="'".concat(JSON.stringify(x),"'").concat(x&&x.constructor&&" (".concat(x.constructor.name,")")||"");throw new j("a '".concat(H,"' was expected, but ").concat(Le," was provided in ").concat(v.constructor.name,"#").concat(E))}}function _e(x,p,v,E){if(!(x instanceof p))throw new j("a '".concat(p.name,"' was expected, but '").concat(x.constructor.name,"' was provided in ").concat(v.constructor.name,"#").concat(E))}function Me(x,p,v,E,H){ie(v,x,E,H);var Q=ot[x];if(Q)Q(p,v);else throw new j("a '".concat(x,"' was expected, but ").concat(v," was provided in ").concat(E.constructor.name,"#").concat(H))}function Ze(x,p,v){return ct[x](p,v)}var pt=function(){function x(){for(var p=[],v=0;v<arguments.length;v++)p[v]=arguments[v];Object.defineProperties(this,{$changes:{value:new a(this,void 0,new ye),enumerable:!1,writable:!0},$callbacks:{value:void 0,enumerable:!1,writable:!0}});var E=this._definition.descriptors;E&&Object.defineProperties(this,E),p[0]&&this.assign(p[0])}return x.onError=function(p){console.error(p)},x.is=function(p){return p._definition&&p._definition.schema!==void 0},x.prototype.onChange=function(p){return c(this.$callbacks||(this.$callbacks={}),s.OPERATION.REPLACE,p)},x.prototype.onRemove=function(p){return c(this.$callbacks||(this.$callbacks={}),s.OPERATION.DELETE,p)},x.prototype.assign=function(p){return Object.assign(this,p),this},Object.defineProperty(x.prototype,"_definition",{get:function(){return this.constructor._definition},enumerable:!1,configurable:!0}),x.prototype.setDirty=function(p,v){this.$changes.change(p,v)},x.prototype.listen=function(p,v,E){var H=this;return E===void 0&&(E=!0),this.$callbacks||(this.$callbacks={}),this.$callbacks[p]||(this.$callbacks[p]=[]),this.$callbacks[p].push(v),E&&this[p]!==void 0&&v(this[p],void 0),function(){return h(H.$callbacks[p],H.$callbacks[p].indexOf(v))}},x.prototype.decode=function(p,v,E){v===void 0&&(v={offset:0}),E===void 0&&(E=this);var H=[],Q=this.$changes.root,Le=p.length,Re=0;for(Q.refs.set(Re,this);v.offset<Le;){var rt=p[v.offset++];if(rt==r){Re=be(p,v);var tt=Q.refs.get(Re);if(!tt)throw new Error('"refId" not found: '.concat(Re));E=tt;continue}var Ne=E.$changes,st=E._definition!==void 0,Ue=st?rt>>6<<6:rt;if(Ue===s.OPERATION.CLEAR){E.clear(H);continue}var b=st?rt%(Ue||255):be(p,v),U=st?E._definition.fieldsByIndex[b]:"",z=Ne.getType(b),N=void 0,O=void 0,re=void 0;if(st?O=E["_".concat(U)]:(O=E.getByIndex(b),(Ue&s.OPERATION.ADD)===s.OPERATION.ADD?(re=E instanceof _?dt(p,v):b,E.setIndex(b,re)):re=E.getIndex(b)),(Ue&s.OPERATION.DELETE)===s.OPERATION.DELETE&&(Ue!==s.OPERATION.DELETE_AND_ADD&&E.deleteByIndex(b),O&&O.$changes&&Q.removeRef(O.$changes.refId),N=null),U===void 0){console.warn("@colyseus/schema: definition mismatch");for(var he={offset:v.offset};v.offset<Le&&!(Ae(p,v)&&(he.offset=v.offset+1,Q.refs.has(be(p,he))));)v.offset++;continue}else if(Ue!==s.OPERATION.DELETE)if(x.is(z)){var oe=be(p,v);if(N=Q.refs.get(oe),Ue!==s.OPERATION.REPLACE){var ce=this.getSchemaType(p,v,z);N||(N=this.createTypeInstance(ce),N.$changes.refId=oe,O&&(N.$callbacks=O.$callbacks,O.$changes.refId&&oe!==O.$changes.refId&&Q.removeRef(O.$changes.refId))),Q.addRef(oe,N,N!==O)}}else if(typeof z=="string")N=Ze(z,p,v);else{var Be=w(Object.keys(z)[0]),Ge=be(p,v),Se=Q.refs.has(Ge)?O||Q.refs.get(Ge):new Be.constructor;if(N=Se.clone(!0),N.$changes.refId=Ge,O&&(N.$callbacks=O.$callbacks,O.$changes.refId&&Ge!==O.$changes.refId)){Q.removeRef(O.$changes.refId);for(var We=O.entries(),qe=void 0;(qe=We.next())&&!qe.done;){var vt=qe.value,It=vt[0],mt=vt[1];H.push({refId:Ge,op:s.OPERATION.DELETE,field:It,value:void 0,previousValue:mt})}}Q.addRef(Ge,N,Se!==O)}if(N!=null){if(N.$changes&&N.$changes.setParent(Ne.ref,Ne.root,b),E instanceof x)E[U]=N;else if(E instanceof _){var It=re;E.$items.set(It,N),E.$changes.allChanges.add(b)}else if(E instanceof f)E.setAt(b,N);else if(E instanceof je){var Ie=E.add(N);E.setIndex(b,Ie)}else if(E instanceof xt){var Ie=E.add(N);Ie!==!1&&E.setIndex(b,Ie)}}O!==N&&H.push({refId:Re,op:Ue,field:U,dynamicIndex:re,value:N,previousValue:O})}return this._triggerChanges(H),Q.garbageCollectDeletedRefs(),H},x.prototype.encode=function(p,v,E){p===void 0&&(p=!1),v===void 0&&(v=[]),E===void 0&&(E=!1);for(var H=this.$changes,Q=new WeakSet,Le=[H],Re=1,rt=0;rt<Re;rt++){var tt=Le[rt],Ne=tt.ref,st=Ne instanceof x;tt.ensureRefId(),Q.add(tt),tt!==H&&(tt.changed||p)&&(J(v,r),et(v,tt.refId));for(var Ue=p?Array.from(tt.allChanges):Array.from(tt.changes.values()),b=0,U=Ue.length;b<U;b++){var z=p?{op:s.OPERATION.ADD,index:Ue[b]}:Ue[b],N=z.index,O=st?Ne._definition.fieldsByIndex&&Ne._definition.fieldsByIndex[N]:N,re=v.length;if(z.op!==s.OPERATION.TOUCH)if(st)J(v,N|z.op);else{if(J(v,z.op),z.op===s.OPERATION.CLEAR)continue;et(v,N)}if(!st&&(z.op&s.OPERATION.ADD)==s.OPERATION.ADD&&Ne instanceof _){var he=tt.ref.$indexes.get(N);Ke(v,he)}if(z.op!==s.OPERATION.DELETE){var oe=tt.getType(N),ce=tt.getValue(N);if(ce&&ce.$changes&&!Q.has(ce.$changes)&&(Le.push(ce.$changes),ce.$changes.ensureRefId(),Re++),z.op!==s.OPERATION.TOUCH){if(x.is(oe))_e(ce,oe,Ne,O),et(v,ce.$changes.refId),(z.op&s.OPERATION.ADD)===s.OPERATION.ADD&&this.tryEncodeTypeId(v,oe,ce.constructor);else if(typeof oe=="string")Me(oe,v,ce,Ne,O);else{var Be=w(Object.keys(oe)[0]);_e(Ne["_".concat(O)],Be.constructor,Ne,O),et(v,ce.$changes.refId)}E&&tt.cache(N,v.slice(re))}}}!p&&!E&&tt.discard()}return v},x.prototype.encodeAll=function(p){return this.encode(!0,[],p)},x.prototype.applyFilters=function(p,v){var E,H;v===void 0&&(v=!1);for(var Q=this,Le=new Set,Re=k.get(p),rt=[this.$changes],tt=1,Ne=[],st=function(b){var U=rt[b];if(Le.has(U.refId))return"continue";var z=U.ref,N=z instanceof x;J(Ne,r),et(Ne,U.refId);var O=Re.refIds.has(U),re=v||!O;Re.addRefId(U);var he=Re.containerIndexes.get(U),oe=re?Array.from(U.allChanges):Array.from(U.changes.values());if(!v&&N&&z._definition.indexesWithFilters){var ce=z._definition.indexesWithFilters;ce.forEach(function(ln){!he.has(ln)&&U.allChanges.has(ln)&&(re?oe.push(ln):oe.push({op:s.OPERATION.ADD,index:ln}))})}for(var Be=0,Ge=oe.length;Be<Ge;Be++){var Se=re?{op:s.OPERATION.ADD,index:oe[Be]}:oe[Be];if(Se.op===s.OPERATION.CLEAR){J(Ne,Se.op);continue}var We=Se.index;if(Se.op===s.OPERATION.DELETE){N?J(Ne,Se.op|We):(J(Ne,Se.op),et(Ne,We));continue}var qe=U.getValue(We),vt=U.getType(We);if(N){var It=z._definition.filters&&z._definition.filters[We];if(It&&!It.call(z,p,qe,Q)){qe&&qe.$changes&&Le.add(qe.$changes.refId);continue}}else{var mt=U.parent,It=U.getChildrenFilter();if(It&&!It.call(mt,p,z.$indexes.get(We),qe,Q)){qe&&qe.$changes&&Le.add(qe.$changes.refId);continue}}if(qe.$changes&&(rt.push(qe.$changes),tt++),Se.op!==s.OPERATION.TOUCH)if(Se.op===s.OPERATION.ADD||N)Ne.push.apply(Ne,(E=U.caches[We])!==null&&E!==void 0?E:[]),he.add(We);else if(he.has(We))Ne.push.apply(Ne,(H=U.caches[We])!==null&&H!==void 0?H:[]);else{if(he.add(We),J(Ne,s.OPERATION.ADD),et(Ne,We),z instanceof _){var Ie=U.ref.$indexes.get(We);Ke(Ne,Ie)}qe.$changes?et(Ne,qe.$changes.refId):ot[vt](Ne,qe)}else if(qe.$changes&&!N){if(J(Ne,s.OPERATION.ADD),et(Ne,We),z instanceof _){var Ie=U.ref.$indexes.get(We);Ke(Ne,Ie)}et(Ne,qe.$changes.refId)}}},Ue=0;Ue<tt;Ue++)st(Ue);return Ne},x.prototype.clone=function(){var p,v=new this.constructor,E=this._definition.schema;for(var H in E)typeof this[H]=="object"&&typeof((p=this[H])===null||p===void 0?void 0:p.clone)=="function"?v[H]=this[H].clone():v[H]=this[H];return v},x.prototype.toJSON=function(){var p=this._definition.schema,v=this._definition.deprecated,E={};for(var H in p)!v[H]&&this[H]!==null&&typeof this[H]<"u"&&(E[H]=typeof this[H].toJSON=="function"?this[H].toJSON():this["_".concat(H)]);return E},x.prototype.discardAllChanges=function(){this.$changes.discardAll()},x.prototype.getByIndex=function(p){return this[this._definition.fieldsByIndex[p]]},x.prototype.deleteByIndex=function(p){this[this._definition.fieldsByIndex[p]]=void 0},x.prototype.tryEncodeTypeId=function(p,v,E){v._typeid!==E._typeid&&(J(p,o),et(p,E._typeid))},x.prototype.getSchemaType=function(p,v,E){var H;return p[v.offset]===o&&(v.offset++,H=this.constructor._context.get(be(p,v))),H||E},x.prototype.createTypeInstance=function(p){var v=new p;return v.$changes.root=this.$changes.root,v},x.prototype._triggerChanges=function(p){for(var v,E,H,Q,Le,Re,rt,tt,Ne,st=new Set,Ue=this.$changes.root.refs,b=function(z){var N=p[z],O=N.refId,re=Ue.get(O),he=re.$callbacks;if((N.op&s.OPERATION.DELETE)===s.OPERATION.DELETE&&N.previousValue instanceof x&&((E=(v=N.previousValue.$callbacks)===null||v===void 0?void 0:v[s.OPERATION.DELETE])===null||E===void 0||E.forEach(function(oe){return oe()})),!he)return"continue";if(re instanceof x){if(!st.has(O))try{(H=he?.[s.OPERATION.REPLACE])===null||H===void 0||H.forEach(function(oe){return oe()})}catch(oe){x.onError(oe)}try{he.hasOwnProperty(N.field)&&((Q=he[N.field])===null||Q===void 0||Q.forEach(function(oe){return oe(N.value,N.previousValue)}))}catch(oe){x.onError(oe)}}else N.op===s.OPERATION.ADD&&N.previousValue===void 0?(Le=he[s.OPERATION.ADD])===null||Le===void 0||Le.forEach(function(oe){var ce;return oe(N.value,(ce=N.dynamicIndex)!==null&&ce!==void 0?ce:N.field)}):N.op===s.OPERATION.DELETE?N.previousValue!==void 0&&((Re=he[s.OPERATION.DELETE])===null||Re===void 0||Re.forEach(function(oe){var ce;return oe(N.previousValue,(ce=N.dynamicIndex)!==null&&ce!==void 0?ce:N.field)})):N.op===s.OPERATION.DELETE_AND_ADD&&(N.previousValue!==void 0&&((rt=he[s.OPERATION.DELETE])===null||rt===void 0||rt.forEach(function(oe){var ce;return oe(N.previousValue,(ce=N.dynamicIndex)!==null&&ce!==void 0?ce:N.field)})),(tt=he[s.OPERATION.ADD])===null||tt===void 0||tt.forEach(function(oe){var ce;return oe(N.value,(ce=N.dynamicIndex)!==null&&ce!==void 0?ce:N.field)})),N.value!==N.previousValue&&((Ne=he[s.OPERATION.REPLACE])===null||Ne===void 0||Ne.forEach(function(oe){var ce;return oe(N.value,(ce=N.dynamicIndex)!==null&&ce!==void 0?ce:N.field)}));st.add(O)},U=0;U<p.length;U++)b(U)},x._definition=A.create(),x}();function $t(x){for(var p=[x.$changes],v=1,E={},H=E,Q=function(Re){var rt=p[Re];rt.changes.forEach(function(tt){var Ne=rt.ref,st=tt.index,Ue=Ne._definition?Ne._definition.fieldsByIndex[st]:Ne.$indexes.get(st);H[Ue]=rt.getValue(st)})},Le=0;Le<v;Le++)Q(Le);return E}var lt={context:new L},rn=function(x){t(p,x);function p(){return x!==null&&x.apply(this,arguments)||this}return n([D("string",lt)],p.prototype,"name",void 0),n([D("string",lt)],p.prototype,"type",void 0),n([D("number",lt)],p.prototype,"referencedType",void 0),p}(pt),fn=function(x){t(p,x);function p(){var v=x!==null&&x.apply(this,arguments)||this;return v.fields=new f,v}return n([D("number",lt)],p.prototype,"id",void 0),n([D([rn],lt)],p.prototype,"fields",void 0),p}(pt),$o=function(x){t(p,x);function p(){var v=x!==null&&x.apply(this,arguments)||this;return v.types=new f,v}return p.encode=function(v){var E,H=v.constructor,Q=new p;Q.rootType=H._typeid;var Le=function(Ne,st){for(var Ue in st){var b=new rn;b.name=Ue;var U=void 0;if(typeof st[Ue]=="string")U=st[Ue];else{var z=st[Ue],N=void 0;pt.is(z)?(U="ref",N=st[Ue]):(U=Object.keys(z)[0],typeof z[U]=="string"?U+=":"+z[U]:N=z[U]),b.referencedType=N?N._typeid:-1}b.type=U,Ne.fields.push(b)}Q.types.push(Ne)},Re=(E=H._context)===null||E===void 0?void 0:E.types;for(var rt in Re){var tt=new fn;tt.id=Number(rt),Le(tt,Re[rt]._definition.schema)}return Q.encodeAll()},p.decode=function(v,E){var H=new L,Q=new p;Q.decode(v,E);var Le=Q.types.reduce(function(st,Ue){var b=function(z){t(N,z);function N(){return z!==null&&z.apply(this,arguments)||this}return N}(pt),U=Ue.id;return st[U]=b,H.add(b,U),st},{});Q.types.forEach(function(st){var Ue=Le[st.id];st.fields.forEach(function(b){var U;if(b.referencedType!==void 0){var z=b.type,N=Le[b.referencedType];if(!N){var O=b.type.split(":");z=O[0],N=O[1]}z==="ref"?D(N,{context:H})(Ue.prototype,b.name):D((U={},U[z]=N,U),{context:H})(Ue.prototype,b.name)}else D(b.type,{context:H})(Ue.prototype,b.name)})});var Re=Le[Q.rootType],rt=new Re;for(var tt in Re._definition.schema){var Ne=Re._definition.schema[tt];typeof Ne!="string"&&(rt[tt]=typeof Ne=="function"?new Ne:new(w(Object.keys(Ne)[0])).constructor)}return rt},n([D([fn],lt)],p.prototype,"types",void 0),n([D("number",lt)],p.prototype,"rootType",void 0),p}(pt);m("map",{constructor:_}),m("array",{constructor:f}),m("set",{constructor:xt}),m("collection",{constructor:je}),s.ArraySchema=f,s.CollectionSchema=je,s.Context=L,s.MapSchema=_,s.Reflection=$o,s.ReflectionField=rn,s.ReflectionType=fn,s.Schema=pt,s.SchemaDefinition=A,s.SetSchema=xt,s.decode=ct,s.defineTypes=F,s.deprecated=T,s.dumpChanges=$t,s.encode=ot,s.filter=B,s.filterChildren=R,s.hasFilter=M,s.registerType=m,s.type=D})});var _u=Ot(jn=>{"use strict";var KM=jn&&jn.__createBinding||(Object.create?function(s,e,t,n){n===void 0&&(n=t);var i=Object.getOwnPropertyDescriptor(e,t);(!i||("get"in i?!e.__esModule:i.writable||i.configurable))&&(i={enumerable:!0,get:function(){return e[t]}}),Object.defineProperty(s,n,i)}:function(s,e,t,n){n===void 0&&(n=t),s[n]=e[t]}),jM=jn&&jn.__setModuleDefault||(Object.create?function(s,e){Object.defineProperty(s,"default",{enumerable:!0,value:e})}:function(s,e){s.default=e}),ZM=jn&&jn.__importStar||function(s){if(s&&s.__esModule)return s;var e={};if(s!=null)for(var t in s)t!=="default"&&Object.prototype.hasOwnProperty.call(s,t)&&KM(e,s,t);return jM(e,s),e};Object.defineProperty(jn,"__esModule",{value:!0});jn.Room=void 0;var Wp=ZM(Op()),JM=zp(),sn=mu(),$p=gu(),QM=yu(),vc=Vp(),vn=xu(),Xp=pc(),vu=class s{constructor(e,t){this.onStateChange=(0,vc.createSignal)(),this.onError=(0,vc.createSignal)(),this.onLeave=(0,vc.createSignal)(),this.onJoin=(0,vc.createSignal)(),this.hasJoined=!1,this.onMessageHandlers=(0,QM.createNanoEvents)(),this.roomId=null,this.name=e,t&&(this.serializer=new((0,$p.getSerializer)("schema")),this.rootSchema=t,this.serializer.state=new t),this.onError((n,i)=>{var r;return(r=console.warn)===null||r===void 0?void 0:r.call(console,`colyseus.js - onError => (${n}) ${i}`)}),this.onLeave(()=>this.removeAllListeners())}get id(){return this.roomId}connect(e,t,n=this,i){let r=new JM.Connection;n.connection=r,r.events.onmessage=s.prototype.onMessageCallback.bind(n),r.events.onclose=function(o){var a;if(!n.hasJoined){(a=console.warn)===null||a===void 0||a.call(console,`Room connection was closed unexpectedly (${o.code}): ${o.reason}`),n.onError.invoke(o.code,o.reason);return}o.code===Xp.CloseCode.DEVMODE_RESTART&&t?t():(n.onLeave.invoke(o.code,o.reason),n.destroy())},r.events.onerror=function(o){var a;(a=console.warn)===null||a===void 0||a.call(console,`Room, onError (${o.code}): ${o.reason}`),n.onError.invoke(o.code,o.reason)},r.connect(e,i)}leave(e=!0){return new Promise(t=>{this.onLeave(n=>t(n)),this.connection?e?this.connection.send([sn.Protocol.LEAVE_ROOM]):this.connection.close():this.onLeave.invoke(Xp.CloseCode.CONSENTED)})}onMessage(e,t){return this.onMessageHandlers.on(this.getMessageHandlerKey(e),t)}send(e,t){let n=[sn.Protocol.ROOM_DATA];typeof e=="string"?vn.encode.string(n,e):vn.encode.number(n,e);let i;if(t!==void 0){let r=Wp.encode(t);i=new Uint8Array(n.length+r.byteLength),i.set(new Uint8Array(n),0),i.set(new Uint8Array(r),n.length)}else i=new Uint8Array(n);this.connection.send(i.buffer)}sendBytes(e,t){let n=[sn.Protocol.ROOM_DATA_BYTES];typeof e=="string"?vn.encode.string(n,e):vn.encode.number(n,e);let i;i=new Uint8Array(n.length+(t.byteLength||t.length)),i.set(new Uint8Array(n),0),i.set(new Uint8Array(t),n.length),this.connection.send(i.buffer)}get state(){return this.serializer.getState()}removeAllListeners(){this.onJoin.clear(),this.onStateChange.clear(),this.onError.clear(),this.onLeave.clear(),this.onMessageHandlers.events={}}onMessageCallback(e){let t=Array.from(new Uint8Array(e.data)),n=t[0];if(n===sn.Protocol.JOIN_ROOM){let i=1,r=(0,sn.utf8Read)(t,i);if(i+=(0,sn.utf8Length)(r),this.serializerId=(0,sn.utf8Read)(t,i),i+=(0,sn.utf8Length)(this.serializerId),!this.serializer){let o=(0,$p.getSerializer)(this.serializerId);this.serializer=new o}t.length>i&&this.serializer.handshake&&this.serializer.handshake(t,{offset:i}),this.reconnectionToken=`${this.roomId}:${r}`,this.hasJoined=!0,this.onJoin.invoke(),this.connection.send([sn.Protocol.JOIN_ROOM])}else if(n===sn.Protocol.ERROR){let i={offset:1},r=vn.decode.number(t,i),o=vn.decode.string(t,i);this.onError.invoke(r,o)}else if(n===sn.Protocol.LEAVE_ROOM)this.leave();else if(n===sn.Protocol.ROOM_DATA_SCHEMA){let i={offset:1},o=this.serializer.getState().constructor._context.get(vn.decode.number(t,i)),a=new o;a.decode(t,i),this.dispatchMessage(o,a)}else if(n===sn.Protocol.ROOM_STATE)t.shift(),this.setState(t);else if(n===sn.Protocol.ROOM_STATE_PATCH)t.shift(),this.patch(t);else if(n===sn.Protocol.ROOM_DATA){let i={offset:1},r=vn.decode.stringCheck(t,i)?vn.decode.string(t,i):vn.decode.number(t,i),o=t.length>i.offset?Wp.decode(e.data,i.offset):void 0;this.dispatchMessage(r,o)}else if(n===sn.Protocol.ROOM_DATA_BYTES){let i={offset:1},r=vn.decode.stringCheck(t,i)?vn.decode.string(t,i):vn.decode.number(t,i);this.dispatchMessage(r,new Uint8Array(t.slice(i.offset)))}}setState(e){this.serializer.setState(e),this.onStateChange.invoke(this.serializer.getState())}patch(e){this.serializer.patch(e),this.onStateChange.invoke(this.serializer.getState())}dispatchMessage(e,t){var n;let i=this.getMessageHandlerKey(e);this.onMessageHandlers.events[i]?this.onMessageHandlers.emit(i,t):this.onMessageHandlers.events["*"]?this.onMessageHandlers.emit("*",e,t):(n=console.warn)===null||n===void 0||n.call(console,`colyseus.js: onMessage() not registered for type '${e}'.`)}destroy(){this.serializer&&this.serializer.teardown()}getMessageHandlerKey(e){switch(typeof e){case"function":return`$${e._typeid}`;case"string":return e;case"number":return`i${e}`;default:throw new Error("invalid message type.")}}};jn.Room=vu});var Yp={};e0(Yp,{del:()=>ib,get:()=>eb,patch:()=>nb,post:()=>tb,put:()=>sb,send:()=>kn});function qp(s,e){e.headers=s.headers||{},e.statusMessage=s.statusText,e.statusCode=s.status,e.data=s.response}function kn(s,e,t){return new Promise(function(n,i){t=t||{};var r=new XMLHttpRequest,o,a,c,l=t.body,h=t.headers||{};t.timeout&&(r.timeout=t.timeout),r.ontimeout=r.onerror=function(u){u.timeout=u.type=="timeout",i(u)},r.open(s,e.href||e),r.onload=function(){for(c=r.getAllResponseHeaders().trim().split(/[\r\n]+/),qp(r,r);a=c.shift();)a=a.split(": "),r.headers[a.shift().toLowerCase()]=a.join(": ");if(a=r.headers["content-type"],a&&~a.indexOf("application/json"))try{r.data=JSON.parse(r.data,t.reviver)}catch(u){return qp(r,u),i(u)}(r.status>=400?i:n)(r)},typeof FormData<"u"&&l instanceof FormData||l&&typeof l=="object"&&(h["content-type"]="application/json",l=JSON.stringify(l)),r.withCredentials=!!t.withCredentials;for(o in h)r.setRequestHeader(o,h[o]);r.send(l)})}var eb,tb,nb,ib,sb,Kp=Qm(()=>{eb=kn.bind(kn,"GET"),tb=kn.bind(kn,"POST"),nb=kn.bind(kn,"PATCH"),ib=kn.bind(kn,"DELETE"),sb=kn.bind(kn,"PUT")});var jp=Ot(Zn=>{"use strict";var rb=Zn&&Zn.__createBinding||(Object.create?function(s,e,t,n){n===void 0&&(n=t);var i=Object.getOwnPropertyDescriptor(e,t);(!i||("get"in i?!e.__esModule:i.writable||i.configurable))&&(i={enumerable:!0,get:function(){return e[t]}}),Object.defineProperty(s,n,i)}:function(s,e,t,n){n===void 0&&(n=t),s[n]=e[t]}),ob=Zn&&Zn.__setModuleDefault||(Object.create?function(s,e){Object.defineProperty(s,"default",{enumerable:!0,value:e})}:function(s,e){s.default=e}),ab=Zn&&Zn.__importStar||function(s){if(s&&s.__esModule)return s;var e={};if(s!=null)for(var t in s)t!=="default"&&Object.prototype.hasOwnProperty.call(s,t)&&rb(e,s,t);return ob(e,s),e};Object.defineProperty(Zn,"__esModule",{value:!0});Zn.HTTP=void 0;var cb=pc(),lb=ab((Kp(),n0(Yp))),Mu=class{constructor(e,t={}){this.client=e,this.headers=t}get(e,t={}){return this.request("get",e,t)}post(e,t={}){return this.request("post",e,t)}del(e,t={}){return this.request("del",e,t)}put(e,t={}){return this.request("put",e,t)}request(e,t,n={}){return lb[e](this.client.getHttpEndpoint(t),this.getOptions(n)).catch(i=>{var r;let o=i.statusCode,a=((r=i.data)===null||r===void 0?void 0:r.error)||i.statusMessage||i.message;throw!o&&!a?i:new cb.ServerError(o,a)})}getOptions(e){return e.headers=Object.assign({},this.headers,e.headers),this.authToken&&(e.headers.Authorization=`Bearer ${this.authToken}`),typeof cc<"u"&&cc.sys&&cc.sys.isNative||(e.withCredentials=!0),e}};Zn.HTTP=Mu});var Zp=Ot(Zi=>{"use strict";Object.defineProperty(Zi,"__esModule",{value:!0});Zi.getItem=Zi.removeItem=Zi.setItem=void 0;var Io;function bu(){if(!Io)try{Io=typeof cc<"u"&&cc.sys&&cc.sys.localStorage?cc.sys.localStorage:window.localStorage}catch{}return Io||(Io={cache:{},setItem:function(s,e){this.cache[s]=e},getItem:function(s){this.cache[s]},removeItem:function(s){delete this.cache[s]}}),Io}function hb(s,e){bu().setItem(s,e)}Zi.setItem=hb;function ub(s){bu().removeItem(s)}Zi.removeItem=ub;function db(s,e){let t=bu().getItem(s);typeof Promise>"u"||!(t instanceof Promise)?e(t):t.then(n=>e(n))}Zi.getItem=db});var Tu=Ot(Jn=>{"use strict";var Rs=Jn&&Jn.__awaiter||function(s,e,t,n){function i(r){return r instanceof t?r:new t(function(o){o(r)})}return new(t||(t=Promise))(function(r,o){function a(h){try{l(n.next(h))}catch(u){o(u)}}function c(h){try{l(n.throw(h))}catch(u){o(u)}}function l(h){h.done?r(h.value):i(h.value).then(a,c)}l((n=n.apply(s,e||[])).next())})},Lr=Jn&&Jn.__classPrivateFieldGet||function(s,e,t,n){if(t==="a"&&!n)throw new TypeError("Private accessor was defined without a getter");if(typeof e=="function"?s!==e||!n:!e.has(s))throw new TypeError("Cannot read private member from an object whose class did not declare it");return t==="m"?n:t==="a"?n.call(s):n?n.value:e.get(s)},Po=Jn&&Jn.__classPrivateFieldSet||function(s,e,t,n,i){if(n==="m")throw new TypeError("Private method is not writable");if(n==="a"&&!i)throw new TypeError("Private accessor was defined without a setter");if(typeof e=="function"?s!==e||!i:!e.has(s))throw new TypeError("Cannot write private member to an object whose class did not declare it");return n==="a"?i.call(s,t):i?i.value=t:e.set(s,t),t},_c,Eu,Ji,Mc;Object.defineProperty(Jn,"__esModule",{value:!0});Jn.Auth=void 0;var Su=Zp(),fb=yu(),wu=class{constructor(e){this.http=e,this.settings={path:"/auth",key:"colyseus-auth-token"},_c.set(this,!1),Eu.set(this,void 0),Ji.set(this,void 0),Mc.set(this,(0,fb.createNanoEvents)()),(0,Su.getItem)(this.settings.key,t=>this.token=t)}set token(e){this.http.authToken=e}get token(){return this.http.authToken}onChange(e){let t=Lr(this,Mc,"f").on("change",e);return Lr(this,_c,"f")||Po(this,Eu,new Promise((n,i)=>{this.getUserData().then(r=>{this.emitChange(Object.assign(Object.assign({},r),{token:this.token}))}).catch(r=>{this.emitChange({user:null,token:void 0})}).finally(()=>{n()})}),"f"),Po(this,_c,!0,"f"),t}getUserData(){return Rs(this,void 0,void 0,function*(){if(this.token)return(yield this.http.get(`${this.settings.path}/userdata`)).data;throw new Error("missing auth.token")})}registerWithEmailAndPassword(e,t,n){return Rs(this,void 0,void 0,function*(){let i=(yield this.http.post(`${this.settings.path}/register`,{body:{email:e,password:t,options:n}})).data;return this.emitChange(i),i})}signInWithEmailAndPassword(e,t){return Rs(this,void 0,void 0,function*(){let n=(yield this.http.post(`${this.settings.path}/login`,{body:{email:e,password:t}})).data;return this.emitChange(n),n})}signInAnonymously(e){return Rs(this,void 0,void 0,function*(){let t=(yield this.http.post(`${this.settings.path}/anonymous`,{body:{options:e}})).data;return this.emitChange(t),t})}sendPasswordResetEmail(e){return Rs(this,void 0,void 0,function*(){return(yield this.http.post(`${this.settings.path}/forgot-password`,{body:{email:e}})).data})}signInWithProvider(e,t={}){return Rs(this,void 0,void 0,function*(){return new Promise((n,i)=>{let r=t.width||480,o=t.height||768,a=this.token?`?token=${this.token}`:"",c=`Login with ${e[0].toUpperCase()+e.substring(1)}`,l=this.http.client.getHttpEndpoint(`${t.prefix||`${this.settings.path}/provider`}/${e}${a}`),h=screen.width/2-r/2,u=screen.height/2-o/2;Po(this,Ji,window.open(l,c,"toolbar=no, location=no, directories=no, status=no, menubar=no, scrollbars=no, resizable=no, copyhistory=no, width="+r+", height="+o+", top="+u+", left="+h),"f");let d=g=>{g.data.user===void 0&&g.data.token===void 0||(clearInterval(f),Lr(this,Ji,"f").close(),Po(this,Ji,void 0,"f"),window.removeEventListener("message",d),g.data.error!==void 0?i(g.data.error):(n(g.data),this.emitChange(g.data)))},f=setInterval(()=>{(!Lr(this,Ji,"f")||Lr(this,Ji,"f").closed)&&(Po(this,Ji,void 0,"f"),i("cancelled"),window.removeEventListener("message",d))},200);window.addEventListener("message",d)})})}signOut(){return Rs(this,void 0,void 0,function*(){this.emitChange({user:null,token:null})})}emitChange(e){e.token!==void 0&&(this.token=e.token,e.token===null?(0,Su.removeItem)(this.settings.key):(0,Su.setItem)(this.settings.key,e.token)),Lr(this,Mc,"f").emit("change",e)}};Jn.Auth=wu;_c=new WeakMap,Eu=new WeakMap,Ji=new WeakMap,Mc=new WeakMap});var Jp=Ot(bc=>{"use strict";Object.defineProperty(bc,"__esModule",{value:!0});bc.discordURLBuilder=void 0;function pb(s){var e;let t=((e=window?.location)===null||e===void 0?void 0:e.hostname)||"localhost",n=s.hostname.split("."),i=!s.hostname.includes("trycloudflare.com")&&!s.hostname.includes("discordsays.com")&&n.length>2?`/${n[0]}`:"";return s.pathname.startsWith("/.proxy")?`${s.protocol}//${t}${i}${s.pathname}${s.search}`:`${s.protocol}//${t}/.proxy/colyseus${i}${s.pathname}${s.search}`}bc.discordURLBuilder=pb});var em=Ot(Qi=>{"use strict";var Qn=Qi&&Qi.__awaiter||function(s,e,t,n){function i(r){return r instanceof t?r:new t(function(o){o(r)})}return new(t||(t=Promise))(function(r,o){function a(h){try{l(n.next(h))}catch(u){o(u)}}function c(h){try{l(n.throw(h))}catch(u){o(u)}}function l(h){h.done?r(h.value):i(h.value).then(a,c)}l((n=n.apply(s,e||[])).next())})},Au;Object.defineProperty(Qi,"__esModule",{value:!0});Qi.Client=Qi.MatchMakeError=void 0;var mb=pc(),gb=_u(),yb=jp(),xb=Tu(),vb=Jp(),Sc=class s extends Error{constructor(e,t){super(e),this.code=t,Object.setPrototypeOf(this,s.prototype)}};Qi.MatchMakeError=Sc;var Qp=typeof window<"u"&&typeof((Au=window?.location)===null||Au===void 0?void 0:Au.hostname)<"u"?`${window.location.protocol.replace("http","ws")}//${window.location.hostname}${window.location.port&&`:${window.location.port}`}`:"ws://127.0.0.1:2567",Ru=class{constructor(e=Qp,t){var n,i;if(typeof e=="string"){let r=e.startsWith("/")?new URL(e,Qp):new URL(e),o=r.protocol==="https:"||r.protocol==="wss:",a=Number(r.port||(o?443:80));this.settings={hostname:r.hostname,pathname:r.pathname,port:a,secure:o}}else e.port===void 0&&(e.port=e.secure?443:80),e.pathname===void 0&&(e.pathname=""),this.settings=e;this.settings.pathname.endsWith("/")&&(this.settings.pathname=this.settings.pathname.slice(0,-1)),this.http=new yb.HTTP(this,t?.headers||{}),this.auth=new xb.Auth(this.http),this.urlBuilder=t?.urlBuilder,!this.urlBuilder&&typeof window<"u"&&(!((i=(n=window?.location)===null||n===void 0?void 0:n.hostname)===null||i===void 0)&&i.includes("discordsays.com"))&&(this.urlBuilder=vb.discordURLBuilder,console.log("Colyseus SDK: Discord Embedded SDK detected. Using custom URL builder."))}joinOrCreate(e,t={},n){return Qn(this,void 0,void 0,function*(){return yield this.createMatchMakeRequest("joinOrCreate",e,t,n)})}create(e,t={},n){return Qn(this,void 0,void 0,function*(){return yield this.createMatchMakeRequest("create",e,t,n)})}join(e,t={},n){return Qn(this,void 0,void 0,function*(){return yield this.createMatchMakeRequest("join",e,t,n)})}joinById(e,t={},n){return Qn(this,void 0,void 0,function*(){return yield this.createMatchMakeRequest("joinById",e,t,n)})}reconnect(e,t){return Qn(this,void 0,void 0,function*(){if(typeof e=="string"&&typeof t=="string")throw new Error("DEPRECATED: .reconnect() now only accepts 'reconnectionToken' as argument.\nYou can get this token from previously connected `room.reconnectionToken`");let[n,i]=e.split(":");if(!n||!i)throw new Error(`Invalid reconnection token format.
The format should be roomId:reconnectionToken`);return yield this.createMatchMakeRequest("reconnect",n,{reconnectionToken:i},t)})}getAvailableRooms(e=""){return Qn(this,void 0,void 0,function*(){return(yield this.http.get(`matchmake/${e}`,{headers:{Accept:"application/json"}})).data})}consumeSeatReservation(e,t,n){return Qn(this,void 0,void 0,function*(){let i=this.createRoom(e.room.name,t);i.roomId=e.room.roomId,i.sessionId=e.sessionId;let r={sessionId:i.sessionId};e.reconnectionToken&&(r.reconnectionToken=e.reconnectionToken);let o=n||i;return i.connect(this.buildEndpoint(e.room,r),e.devMode&&(()=>Qn(this,void 0,void 0,function*(){console.info(`[Colyseus devMode]: ${String.fromCodePoint(128260)} Re-establishing connection with room id '${i.roomId}'...`);let a=0,c=8,l=()=>Qn(this,void 0,void 0,function*(){a++;try{yield this.consumeSeatReservation(e,t,o),console.info(`[Colyseus devMode]: ${String.fromCodePoint(9989)} Successfully re-established connection with room '${i.roomId}'`)}catch{a<c?(console.info(`[Colyseus devMode]: ${String.fromCodePoint(128260)} retrying... (${a} out of ${c})`),setTimeout(l,2e3)):console.info(`[Colyseus devMode]: ${String.fromCodePoint(10060)} Failed to reconnect. Is your server running? Please check server logs.`)}});setTimeout(l,2e3)})),o,this.http.headers),new Promise((a,c)=>{let l=(h,u)=>c(new mb.ServerError(h,u));o.onError.once(l),o.onJoin.once(()=>{o.onError.remove(l),a(o)})})})}createMatchMakeRequest(e,t,n={},i,r){return Qn(this,void 0,void 0,function*(){let o=(yield this.http.post(`matchmake/${e}/${t}`,{headers:{Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify(n)})).data;if(o.error)throw new Sc(o.error,o.code);return e==="reconnect"&&(o.reconnectionToken=n.reconnectionToken),yield this.consumeSeatReservation(o,i,r)})}createRoom(e,t){return new gb.Room(e,t)}buildEndpoint(e,t={}){let n=[];for(let o in t)t.hasOwnProperty(o)&&n.push(`${o}=${t[o]}`);let i=this.settings.secure?"wss://":"ws://";e.publicAddress?i+=`${e.publicAddress}`:i+=`${this.settings.hostname}${this.getEndpointPort()}${this.settings.pathname}`;let r=`${i}/${e.processId}/${e.roomId}?${n.join("&")}`;return this.urlBuilder?this.urlBuilder(new URL(r)):r}getHttpEndpoint(e=""){let t=e.startsWith("/")?e:`/${e}`,n=`${this.settings.secure?"https":"http"}://${this.settings.hostname}${this.getEndpointPort()}${this.settings.pathname}${t}`;return this.urlBuilder?this.urlBuilder(new URL(n)):n}getEndpointPort(){return this.settings.port!==80&&this.settings.port!==443?`:${this.settings.port}`:""}};Qi.Client=Ru});var nm=Ot(Ec=>{"use strict";Object.defineProperty(Ec,"__esModule",{value:!0});Ec.SchemaSerializer=void 0;var tm=xu(),Cu=class{setState(e){return this.state.decode(e)}getState(){return this.state}patch(e){return this.state.decode(e)}teardown(){var e,t;(t=(e=this.state)===null||e===void 0?void 0:e.$changes)===null||t===void 0||t.root.clearRefs()}handshake(e,t){this.state?new tm.Reflection().decode(e,t):this.state=tm.Reflection.decode(e,t)}};Ec.SchemaSerializer=Cu});var im=Ot(wc=>{"use strict";Object.defineProperty(wc,"__esModule",{value:!0});wc.NoneSerializer=void 0;var Iu=class{setState(e){}getState(){return null}patch(e){}teardown(){}handshake(e){}};wc.NoneSerializer=Iu});var am=Ot(Kt=>{"use strict";Object.defineProperty(Kt,"__esModule",{value:!0});Kt.SchemaSerializer=Kt.registerSerializer=Kt.Auth=Kt.Room=Kt.ErrorCode=Kt.Protocol=Kt.MatchMakeError=Kt.Client=void 0;Up();var sm=em();Object.defineProperty(Kt,"Client",{enumerable:!0,get:function(){return sm.Client}});Object.defineProperty(Kt,"MatchMakeError",{enumerable:!0,get:function(){return sm.MatchMakeError}});var rm=mu();Object.defineProperty(Kt,"Protocol",{enumerable:!0,get:function(){return rm.Protocol}});Object.defineProperty(Kt,"ErrorCode",{enumerable:!0,get:function(){return rm.ErrorCode}});var _b=_u();Object.defineProperty(Kt,"Room",{enumerable:!0,get:function(){return _b.Room}});var Mb=Tu();Object.defineProperty(Kt,"Auth",{enumerable:!0,get:function(){return Mb.Auth}});var om=nm();Object.defineProperty(Kt,"SchemaSerializer",{enumerable:!0,get:function(){return om.SchemaSerializer}});var bb=im(),Pu=gu();Object.defineProperty(Kt,"registerSerializer",{enumerable:!0,get:function(){return Pu.registerSerializer}});(0,Pu.registerSerializer)("schema",om.SchemaSerializer);(0,Pu.registerSerializer)("none",bb.NoneSerializer)});var $h="170";var i0=0,Pd=1,s0=2;var Qf=1,Xh=2,ui=3,Yn=0,en=1,cn=2,Vi=0,qn=1,ys=2,Ld=3,Dd=4,r0=5,ms=100,o0=101,a0=102,c0=103,l0=104,h0=200,u0=201,d0=202,f0=203,wl=204,Tl=205,p0=206,m0=207,g0=208,y0=209,x0=210,v0=211,_0=212,M0=213,b0=214,Al=0,Rl=1,Cl=2,or=3,Il=4,Pl=5,Ll=6,Dl=7,ep=0,S0=1,E0=2,Gi=0,w0=1,T0=2,A0=3,qh=4,R0=5,C0=6,I0=7,Nd="attached",P0="detached",tp=300,ar=301,cr=302,Nl=303,Ul=304,ac=306,gi=1e3,fi=1001,po=1002,tn=1003,Yh=1004;var Qs=1005;var hn=1006,ao=1007;var Xn=1008;var yi=1009,np=1010,ip=1011,mo=1012,Kh=1013,xs=1014,On=1015,ws=1016,jh=1017,Zh=1018,lr=1020,sp=35902,rp=1021,op=1022,Sn=1023,ap=1024,cp=1025,ir=1026,hr=1027,Jh=1028,Qh=1029,lp=1030,eu=1031;var tu=1033,Sa=33776,Ea=33777,wa=33778,Ta=33779,Ol=35840,Fl=35841,Bl=35842,kl=35843,zl=36196,Hl=37492,Vl=37496,Gl=37808,Wl=37809,$l=37810,Xl=37811,ql=37812,Yl=37813,Kl=37814,jl=37815,Zl=37816,Jl=37817,Ql=37818,eh=37819,th=37820,nh=37821,Aa=36492,ih=36494,sh=36495,hp=36283,rh=36284,oh=36285,ah=36286,L0=2200,D0=2201,N0=2202,ur=2300,dr=2301,Gc=2302,er=2400,tr=2401,Ra=2402,nu=2500,U0=2501,up=0,lc=1,Ro=2,O0=3200,F0=3201;var dp=0,B0=1,ki="",At="srgb",nn="srgb-linear",hc="linear",St="srgb";var Ns=7680;var Ud=519,k0=512,z0=513,H0=514,fp=515,V0=516,G0=517,W0=518,$0=519,ch=35044;var Od="300 es",pi=2e3,Ca=2001,xi=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){if(this._listeners===void 0)return!1;let n=this._listeners;return n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){if(this._listeners===void 0)return;let i=this._listeners[e];if(i!==void 0){let r=i.indexOf(t);r!==-1&&i.splice(r,1)}}dispatchEvent(e){if(this._listeners===void 0)return;let n=this._listeners[e.type];if(n!==void 0){e.target=this;let i=n.slice(0);for(let r=0,o=i.length;r<o;r++)i[r].call(this,e);e.target=null}}},Zt=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],Fd=1234567,co=Math.PI/180,fr=180/Math.PI;function Fn(){let s=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(Zt[s&255]+Zt[s>>8&255]+Zt[s>>16&255]+Zt[s>>24&255]+"-"+Zt[e&255]+Zt[e>>8&255]+"-"+Zt[e>>16&15|64]+Zt[e>>24&255]+"-"+Zt[t&63|128]+Zt[t>>8&255]+"-"+Zt[t>>16&255]+Zt[t>>24&255]+Zt[n&255]+Zt[n>>8&255]+Zt[n>>16&255]+Zt[n>>24&255]).toLowerCase()}function kt(s,e,t){return Math.max(e,Math.min(t,s))}function iu(s,e){return(s%e+e)%e}function X0(s,e,t,n,i){return n+(s-e)*(i-n)/(t-e)}function q0(s,e,t){return s!==e?(t-s)/(e-s):0}function lo(s,e,t){return(1-t)*s+t*e}function Y0(s,e,t,n){return lo(s,e,1-Math.exp(-t*n))}function K0(s,e=1){return e-Math.abs(iu(s,e*2)-e)}function j0(s,e,t){return s<=e?0:s>=t?1:(s=(s-e)/(t-e),s*s*(3-2*s))}function Z0(s,e,t){return s<=e?0:s>=t?1:(s=(s-e)/(t-e),s*s*s*(s*(s*6-15)+10))}function J0(s,e){return s+Math.floor(Math.random()*(e-s+1))}function Q0(s,e){return s+Math.random()*(e-s)}function eg(s){return s*(.5-Math.random())}function tg(s){s!==void 0&&(Fd=s);let e=Fd+=1831565813;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}function ng(s){return s*co}function ig(s){return s*fr}function sg(s){return(s&s-1)===0&&s!==0}function rg(s){return Math.pow(2,Math.ceil(Math.log(s)/Math.LN2))}function og(s){return Math.pow(2,Math.floor(Math.log(s)/Math.LN2))}function ag(s,e,t,n,i){let r=Math.cos,o=Math.sin,a=r(t/2),c=o(t/2),l=r((e+n)/2),h=o((e+n)/2),u=r((e-n)/2),d=o((e-n)/2),f=r((n-e)/2),g=o((n-e)/2);switch(i){case"XYX":s.set(a*h,c*u,c*d,a*l);break;case"YZY":s.set(c*d,a*h,c*u,a*l);break;case"ZXZ":s.set(c*u,c*d,a*h,a*l);break;case"XZX":s.set(a*h,c*g,c*f,a*l);break;case"YXY":s.set(c*f,a*h,c*g,a*l);break;case"ZYZ":s.set(c*g,c*f,a*h,a*l);break;default:console.warn("THREE.MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+i)}}function Un(s,e){switch(e.constructor){case Float32Array:return s;case Uint32Array:return s/4294967295;case Uint16Array:return s/65535;case Uint8Array:return s/255;case Int32Array:return Math.max(s/2147483647,-1);case Int16Array:return Math.max(s/32767,-1);case Int8Array:return Math.max(s/127,-1);default:throw new Error("Invalid component type.")}}function bt(s,e){switch(e.constructor){case Float32Array:return s;case Uint32Array:return Math.round(s*4294967295);case Uint16Array:return Math.round(s*65535);case Uint8Array:return Math.round(s*255);case Int32Array:return Math.round(s*2147483647);case Int16Array:return Math.round(s*32767);case Int8Array:return Math.round(s*127);default:throw new Error("Invalid component type.")}}var Rn={DEG2RAD:co,RAD2DEG:fr,generateUUID:Fn,clamp:kt,euclideanModulo:iu,mapLinear:X0,inverseLerp:q0,lerp:lo,damp:Y0,pingpong:K0,smoothstep:j0,smootherstep:Z0,randInt:J0,randFloat:Q0,randFloatSpread:eg,seededRandom:tg,degToRad:ng,radToDeg:ig,isPowerOfTwo:sg,ceilPowerOfTwo:rg,floorPowerOfTwo:og,setQuaternionFromProperEuler:ag,normalize:bt,denormalize:Un},ve=class s{constructor(e=0,t=0){s.prototype.isVector2=!0,this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,i=e.elements;return this.x=i[0]*t+i[3]*n+i[6],this.y=i[1]*t+i[4]*n+i[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=Math.max(e.x,Math.min(t.x,this.x)),this.y=Math.max(e.y,Math.min(t.y,this.y)),this}clampScalar(e,t){return this.x=Math.max(e,Math.min(t,this.x)),this.y=Math.max(e,Math.min(t,this.y)),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Math.max(e,Math.min(t,n)))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(kt(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),i=Math.sin(t),r=this.x-e.x,o=this.y-e.y;return this.x=r*n-o*i+e.x,this.y=r*i+o*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},Je=class s{constructor(e,t,n,i,r,o,a,c,l){s.prototype.isMatrix3=!0,this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,i,r,o,a,c,l)}set(e,t,n,i,r,o,a,c,l){let h=this.elements;return h[0]=e,h[1]=i,h[2]=a,h[3]=t,h[4]=r,h[5]=c,h[6]=n,h[7]=o,h[8]=l,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,i=t.elements,r=this.elements,o=n[0],a=n[3],c=n[6],l=n[1],h=n[4],u=n[7],d=n[2],f=n[5],g=n[8],_=i[0],y=i[3],m=i[6],w=i[1],A=i[4],M=i[7],L=i[2],P=i[5],D=i[8];return r[0]=o*_+a*w+c*L,r[3]=o*y+a*A+c*P,r[6]=o*m+a*M+c*D,r[1]=l*_+h*w+u*L,r[4]=l*y+h*A+u*P,r[7]=l*m+h*M+u*D,r[2]=d*_+f*w+g*L,r[5]=d*y+f*A+g*P,r[8]=d*m+f*M+g*D,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],i=e[2],r=e[3],o=e[4],a=e[5],c=e[6],l=e[7],h=e[8];return t*o*h-t*a*l-n*r*h+n*a*c+i*r*l-i*o*c}invert(){let e=this.elements,t=e[0],n=e[1],i=e[2],r=e[3],o=e[4],a=e[5],c=e[6],l=e[7],h=e[8],u=h*o-a*l,d=a*c-h*r,f=l*r-o*c,g=t*u+n*d+i*f;if(g===0)return this.set(0,0,0,0,0,0,0,0,0);let _=1/g;return e[0]=u*_,e[1]=(i*l-h*n)*_,e[2]=(a*n-i*o)*_,e[3]=d*_,e[4]=(h*t-i*c)*_,e[5]=(i*r-a*t)*_,e[6]=f*_,e[7]=(n*c-l*t)*_,e[8]=(o*t-n*r)*_,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,i,r,o,a){let c=Math.cos(r),l=Math.sin(r);return this.set(n*c,n*l,-n*(c*o+l*a)+o+e,-i*l,i*c,-i*(-l*o+c*a)+a+t,0,0,1),this}scale(e,t){return this.premultiply(Wc.makeScale(e,t)),this}rotate(e){return this.premultiply(Wc.makeRotation(-e)),this}translate(e,t){return this.premultiply(Wc.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let i=0;i<9;i++)if(t[i]!==n[i])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}},Wc=new Je;function pp(s){for(let e=s.length-1;e>=0;--e)if(s[e]>=65535)return!0;return!1}function go(s){return document.createElementNS("http://www.w3.org/1999/xhtml",s)}function cg(){let s=go("canvas");return s.style.display="block",s}var Bd={};function ro(s){s in Bd||(Bd[s]=!0,console.warn(s))}function lg(s,e,t){return new Promise(function(n,i){function r(){switch(s.clientWaitSync(e,s.SYNC_FLUSH_COMMANDS_BIT,0)){case s.WAIT_FAILED:i();break;case s.TIMEOUT_EXPIRED:setTimeout(r,t);break;default:n()}}setTimeout(r,t)})}function hg(s){let e=s.elements;e[2]=.5*e[2]+.5*e[3],e[6]=.5*e[6]+.5*e[7],e[10]=.5*e[10]+.5*e[11],e[14]=.5*e[14]+.5*e[15]}function ug(s){let e=s.elements;e[11]===-1?(e[10]=-e[10]-1,e[14]=-e[14]):(e[10]=-e[10],e[14]=-e[14]+1)}var ft={enabled:!0,workingColorSpace:nn,spaces:{},convert:function(s,e,t){return this.enabled===!1||e===t||!e||!t||(this.spaces[e].transfer===St&&(s.r=mi(s.r),s.g=mi(s.g),s.b=mi(s.b)),this.spaces[e].primaries!==this.spaces[t].primaries&&(s.applyMatrix3(this.spaces[e].toXYZ),s.applyMatrix3(this.spaces[t].fromXYZ)),this.spaces[t].transfer===St&&(s.r=sr(s.r),s.g=sr(s.g),s.b=sr(s.b))),s},fromWorkingColorSpace:function(s,e){return this.convert(s,this.workingColorSpace,e)},toWorkingColorSpace:function(s,e){return this.convert(s,e,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===ki?hc:this.spaces[s].transfer},getLuminanceCoefficients:function(s,e=this.workingColorSpace){return s.fromArray(this.spaces[e].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,e,t){return s.copy(this.spaces[e].toXYZ).multiply(this.spaces[t].fromXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace}};function mi(s){return s<.04045?s*.0773993808:Math.pow(s*.9478672986+.0521327014,2.4)}function sr(s){return s<.0031308?s*12.92:1.055*Math.pow(s,.41666)-.055}var kd=[.64,.33,.3,.6,.15,.06],zd=[.2126,.7152,.0722],Hd=[.3127,.329],Vd=new Je().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Gd=new Je().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);ft.define({[nn]:{primaries:kd,whitePoint:Hd,transfer:hc,toXYZ:Vd,fromXYZ:Gd,luminanceCoefficients:zd,workingColorSpaceConfig:{unpackColorSpace:At},outputColorSpaceConfig:{drawingBufferColorSpace:At}},[At]:{primaries:kd,whitePoint:Hd,transfer:St,toXYZ:Vd,fromXYZ:Gd,luminanceCoefficients:zd,outputColorSpaceConfig:{drawingBufferColorSpace:At}}});var Us,lh=class{static getDataURL(e){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let t;if(e instanceof HTMLCanvasElement)t=e;else{Us===void 0&&(Us=go("canvas")),Us.width=e.width,Us.height=e.height;let n=Us.getContext("2d");e instanceof ImageData?n.putImageData(e,0,0):n.drawImage(e,0,0,e.width,e.height),t=Us}return t.width>2048||t.height>2048?(console.warn("THREE.ImageUtils.getDataURL: Image converted to jpg for performance reasons",e),t.toDataURL("image/jpeg",.6)):t.toDataURL("image/png")}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=go("canvas");t.width=e.width,t.height=e.height;let n=t.getContext("2d");n.drawImage(e,0,0,e.width,e.height);let i=n.getImageData(0,0,e.width,e.height),r=i.data;for(let o=0;o<r.length;o++)r[o]=mi(r[o]/255)*255;return n.putImageData(i,0,0),t}else if(e.data){let t=e.data.slice(0);for(let n=0;n<t.length;n++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[n]=Math.floor(mi(t[n]/255)*255):t[n]=mi(t[n]);return{data:t,width:e.width,height:e.height}}else return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},dg=0,Ia=class{constructor(e=null){this.isSource=!0,Object.defineProperty(this,"id",{value:dg++}),this.uuid=Fn(),this.data=e,this.dataReady=!0,this.version=0}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:""},i=this.data;if(i!==null){let r;if(Array.isArray(i)){r=[];for(let o=0,a=i.length;o<a;o++)i[o].isDataTexture?r.push($c(i[o].image)):r.push($c(i[o]))}else r=$c(i);n.url=r}return t||(e.images[this.uuid]=n),n}};function $c(s){return typeof HTMLImageElement<"u"&&s instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&s instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&s instanceof ImageBitmap?lh.getDataURL(s):s.data?{data:Array.from(s.data),width:s.width,height:s.height,type:s.data.constructor.name}:(console.warn("THREE.Texture: Unable to serialize Texture."),{})}var fg=0,qt=class s extends xi{constructor(e=s.DEFAULT_IMAGE,t=s.DEFAULT_MAPPING,n=fi,i=fi,r=hn,o=Xn,a=Sn,c=yi,l=s.DEFAULT_ANISOTROPY,h=ki){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:fg++}),this.uuid=Fn(),this.name="",this.source=new Ia(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=n,this.wrapT=i,this.magFilter=r,this.minFilter=o,this.anisotropy=l,this.format=a,this.internalFormat=null,this.type=c,this.offset=new ve(0,0),this.repeat=new ve(1,1),this.center=new ve(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Je,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.version=0,this.onUpdate=null,this.isRenderTargetTexture=!1,this.pmremVersion=0}get image(){return this.source.data}set image(e=null){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.6,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==tp)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case gi:e.x=e.x-Math.floor(e.x);break;case fi:e.x=e.x<0?0:1;break;case po:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case gi:e.y=e.y-Math.floor(e.y);break;case fi:e.y=e.y<0?0:1;break;case po:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};qt.DEFAULT_IMAGE=null;qt.DEFAULT_MAPPING=tp;qt.DEFAULT_ANISOTROPY=1;var yt=class s{constructor(e=0,t=0,n=0,i=1){s.prototype.isVector4=!0,this.x=e,this.y=t,this.z=n,this.w=i}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,i){return this.x=e,this.y=t,this.z=n,this.w=i,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,i=this.z,r=this.w,o=e.elements;return this.x=o[0]*t+o[4]*n+o[8]*i+o[12]*r,this.y=o[1]*t+o[5]*n+o[9]*i+o[13]*r,this.z=o[2]*t+o[6]*n+o[10]*i+o[14]*r,this.w=o[3]*t+o[7]*n+o[11]*i+o[15]*r,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,n,i,r,c=e.elements,l=c[0],h=c[4],u=c[8],d=c[1],f=c[5],g=c[9],_=c[2],y=c[6],m=c[10];if(Math.abs(h-d)<.01&&Math.abs(u-_)<.01&&Math.abs(g-y)<.01){if(Math.abs(h+d)<.1&&Math.abs(u+_)<.1&&Math.abs(g+y)<.1&&Math.abs(l+f+m-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let A=(l+1)/2,M=(f+1)/2,L=(m+1)/2,P=(h+d)/4,D=(u+_)/4,B=(g+y)/4;return A>M&&A>L?A<.01?(n=0,i=.707106781,r=.707106781):(n=Math.sqrt(A),i=P/n,r=D/n):M>L?M<.01?(n=.707106781,i=0,r=.707106781):(i=Math.sqrt(M),n=P/i,r=B/i):L<.01?(n=.707106781,i=.707106781,r=0):(r=Math.sqrt(L),n=D/r,i=B/r),this.set(n,i,r,t),this}let w=Math.sqrt((y-g)*(y-g)+(u-_)*(u-_)+(d-h)*(d-h));return Math.abs(w)<.001&&(w=1),this.x=(y-g)/w,this.y=(u-_)/w,this.z=(d-h)/w,this.w=Math.acos((l+f+m-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=Math.max(e.x,Math.min(t.x,this.x)),this.y=Math.max(e.y,Math.min(t.y,this.y)),this.z=Math.max(e.z,Math.min(t.z,this.z)),this.w=Math.max(e.w,Math.min(t.w,this.w)),this}clampScalar(e,t){return this.x=Math.max(e,Math.min(t,this.x)),this.y=Math.max(e,Math.min(t,this.y)),this.z=Math.max(e,Math.min(t,this.z)),this.w=Math.max(e,Math.min(t,this.w)),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Math.max(e,Math.min(t,n)))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},hh=class extends xi{constructor(e=1,t=1,n={}){super(),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=1,this.scissor=new yt(0,0,e,t),this.scissorTest=!1,this.viewport=new yt(0,0,e,t);let i={width:e,height:t,depth:1};n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:hn,depthBuffer:!0,stencilBuffer:!1,resolveDepthBuffer:!0,resolveStencilBuffer:!0,depthTexture:null,samples:0,count:1},n);let r=new qt(i,n.mapping,n.wrapS,n.wrapT,n.magFilter,n.minFilter,n.format,n.type,n.anisotropy,n.colorSpace);r.flipY=!1,r.generateMipmaps=n.generateMipmaps,r.internalFormat=n.internalFormat,this.textures=[];let o=n.count;for(let a=0;a<o;a++)this.textures[a]=r.clone(),this.textures[a].isRenderTargetTexture=!0;this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.depthTexture=n.depthTexture,this.samples=n.samples}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let i=0,r=this.textures.length;i<r;i++)this.textures[i].image.width=e,this.textures[i].image.height=t,this.textures[i].image.depth=n;this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let n=0,i=e.textures.length;n<i;n++)this.textures[n]=e.textures[n].clone(),this.textures[n].isRenderTargetTexture=!0;let t=Object.assign({},e.texture.image);return this.texture.source=new Ia(t),this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,e.depthTexture!==null&&(this.depthTexture=e.depthTexture.clone()),this.samples=e.samples,this}dispose(){this.dispatchEvent({type:"dispose"})}},vi=class extends hh{constructor(e=1,t=1,n={}){super(e,t,n),this.isWebGLRenderTarget=!0}},Pa=class extends qt{constructor(e=null,t=1,n=1,i=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:n,depth:i},this.magFilter=tn,this.minFilter=tn,this.wrapR=fi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}};var uh=class extends qt{constructor(e=null,t=1,n=1,i=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:n,depth:i},this.magFilter=tn,this.minFilter=tn,this.wrapR=fi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var Pt=class{constructor(e=0,t=0,n=0,i=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=i}static slerpFlat(e,t,n,i,r,o,a){let c=n[i+0],l=n[i+1],h=n[i+2],u=n[i+3],d=r[o+0],f=r[o+1],g=r[o+2],_=r[o+3];if(a===0){e[t+0]=c,e[t+1]=l,e[t+2]=h,e[t+3]=u;return}if(a===1){e[t+0]=d,e[t+1]=f,e[t+2]=g,e[t+3]=_;return}if(u!==_||c!==d||l!==f||h!==g){let y=1-a,m=c*d+l*f+h*g+u*_,w=m>=0?1:-1,A=1-m*m;if(A>Number.EPSILON){let L=Math.sqrt(A),P=Math.atan2(L,m*w);y=Math.sin(y*P)/L,a=Math.sin(a*P)/L}let M=a*w;if(c=c*y+d*M,l=l*y+f*M,h=h*y+g*M,u=u*y+_*M,y===1-a){let L=1/Math.sqrt(c*c+l*l+h*h+u*u);c*=L,l*=L,h*=L,u*=L}}e[t]=c,e[t+1]=l,e[t+2]=h,e[t+3]=u}static multiplyQuaternionsFlat(e,t,n,i,r,o){let a=n[i],c=n[i+1],l=n[i+2],h=n[i+3],u=r[o],d=r[o+1],f=r[o+2],g=r[o+3];return e[t]=a*g+h*u+c*f-l*d,e[t+1]=c*g+h*d+l*u-a*f,e[t+2]=l*g+h*f+a*d-c*u,e[t+3]=h*g-a*u-c*d-l*f,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,i){return this._x=e,this._y=t,this._z=n,this._w=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let n=e._x,i=e._y,r=e._z,o=e._order,a=Math.cos,c=Math.sin,l=a(n/2),h=a(i/2),u=a(r/2),d=c(n/2),f=c(i/2),g=c(r/2);switch(o){case"XYZ":this._x=d*h*u+l*f*g,this._y=l*f*u-d*h*g,this._z=l*h*g+d*f*u,this._w=l*h*u-d*f*g;break;case"YXZ":this._x=d*h*u+l*f*g,this._y=l*f*u-d*h*g,this._z=l*h*g-d*f*u,this._w=l*h*u+d*f*g;break;case"ZXY":this._x=d*h*u-l*f*g,this._y=l*f*u+d*h*g,this._z=l*h*g+d*f*u,this._w=l*h*u-d*f*g;break;case"ZYX":this._x=d*h*u-l*f*g,this._y=l*f*u+d*h*g,this._z=l*h*g-d*f*u,this._w=l*h*u+d*f*g;break;case"YZX":this._x=d*h*u+l*f*g,this._y=l*f*u+d*h*g,this._z=l*h*g-d*f*u,this._w=l*h*u-d*f*g;break;case"XZY":this._x=d*h*u-l*f*g,this._y=l*f*u-d*h*g,this._z=l*h*g+d*f*u,this._w=l*h*u+d*f*g;break;default:console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: "+o)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let n=t/2,i=Math.sin(n);return this._x=e.x*i,this._y=e.y*i,this._z=e.z*i,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],i=t[4],r=t[8],o=t[1],a=t[5],c=t[9],l=t[2],h=t[6],u=t[10],d=n+a+u;if(d>0){let f=.5/Math.sqrt(d+1);this._w=.25/f,this._x=(h-c)*f,this._y=(r-l)*f,this._z=(o-i)*f}else if(n>a&&n>u){let f=2*Math.sqrt(1+n-a-u);this._w=(h-c)/f,this._x=.25*f,this._y=(i+o)/f,this._z=(r+l)/f}else if(a>u){let f=2*Math.sqrt(1+a-n-u);this._w=(r-l)/f,this._x=(i+o)/f,this._y=.25*f,this._z=(c+h)/f}else{let f=2*Math.sqrt(1+u-n-a);this._w=(o-i)/f,this._x=(r+l)/f,this._y=(c+h)/f,this._z=.25*f}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<Number.EPSILON?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(kt(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let i=Math.min(1,t/n);return this.slerp(e,i),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let n=e._x,i=e._y,r=e._z,o=e._w,a=t._x,c=t._y,l=t._z,h=t._w;return this._x=n*h+o*a+i*l-r*c,this._y=i*h+o*c+r*a-n*l,this._z=r*h+o*l+n*c-i*a,this._w=o*h-n*a-i*c-r*l,this._onChangeCallback(),this}slerp(e,t){if(t===0)return this;if(t===1)return this.copy(e);let n=this._x,i=this._y,r=this._z,o=this._w,a=o*e._w+n*e._x+i*e._y+r*e._z;if(a<0?(this._w=-e._w,this._x=-e._x,this._y=-e._y,this._z=-e._z,a=-a):this.copy(e),a>=1)return this._w=o,this._x=n,this._y=i,this._z=r,this;let c=1-a*a;if(c<=Number.EPSILON){let f=1-t;return this._w=f*o+t*this._w,this._x=f*n+t*this._x,this._y=f*i+t*this._y,this._z=f*r+t*this._z,this.normalize(),this}let l=Math.sqrt(c),h=Math.atan2(l,a),u=Math.sin((1-t)*h)/l,d=Math.sin(t*h)/l;return this._w=o*u+this._w*d,this._x=n*u+this._x*d,this._y=i*u+this._y*d,this._z=r*u+this._z*d,this._onChangeCallback(),this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),i=Math.sqrt(1-n),r=Math.sqrt(n);return this.set(i*Math.sin(e),i*Math.cos(e),r*Math.sin(t),r*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},C=class s{constructor(e=0,t=0,n=0){s.prototype.isVector3=!0,this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Wd.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Wd.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,i=this.z,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6]*i,this.y=r[1]*t+r[4]*n+r[7]*i,this.z=r[2]*t+r[5]*n+r[8]*i,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,i=this.z,r=e.elements,o=1/(r[3]*t+r[7]*n+r[11]*i+r[15]);return this.x=(r[0]*t+r[4]*n+r[8]*i+r[12])*o,this.y=(r[1]*t+r[5]*n+r[9]*i+r[13])*o,this.z=(r[2]*t+r[6]*n+r[10]*i+r[14])*o,this}applyQuaternion(e){let t=this.x,n=this.y,i=this.z,r=e.x,o=e.y,a=e.z,c=e.w,l=2*(o*i-a*n),h=2*(a*t-r*i),u=2*(r*n-o*t);return this.x=t+c*l+o*u-a*h,this.y=n+c*h+a*l-r*u,this.z=i+c*u+r*h-o*l,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,i=this.z,r=e.elements;return this.x=r[0]*t+r[4]*n+r[8]*i,this.y=r[1]*t+r[5]*n+r[9]*i,this.z=r[2]*t+r[6]*n+r[10]*i,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=Math.max(e.x,Math.min(t.x,this.x)),this.y=Math.max(e.y,Math.min(t.y,this.y)),this.z=Math.max(e.z,Math.min(t.z,this.z)),this}clampScalar(e,t){return this.x=Math.max(e,Math.min(t,this.x)),this.y=Math.max(e,Math.min(t,this.y)),this.z=Math.max(e,Math.min(t,this.z)),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(Math.max(e,Math.min(t,n)))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let n=e.x,i=e.y,r=e.z,o=t.x,a=t.y,c=t.z;return this.x=i*c-r*a,this.y=r*o-n*c,this.z=n*a-i*o,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return Xc.copy(this).projectOnVector(e),this.sub(Xc)}reflect(e){return this.sub(Xc.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(kt(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,i=this.z-e.z;return t*t+n*n+i*i}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let i=Math.sin(t)*e;return this.x=i*Math.sin(n),this.y=Math.cos(t)*e,this.z=i*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),i=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=i,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},Xc=new C,Wd=new Pt,En=class{constructor(e=new C(1/0,1/0,1/0),t=new C(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(Ln.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(Ln.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let n=Ln.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let n=e.geometry;if(n!==void 0){let r=n.getAttribute("position");if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0)for(let o=0,a=r.count;o<a;o++)e.isMesh===!0?e.getVertexPosition(o,Ln):Ln.fromBufferAttribute(r,o),Ln.applyMatrix4(e.matrixWorld),this.expandByPoint(Ln);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),Xo.copy(e.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),Xo.copy(n.boundingBox)),Xo.applyMatrix4(e.matrixWorld),this.union(Xo)}let i=e.children;for(let r=0,o=i.length;r<o;r++)this.expandByObject(i[r],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,Ln),Ln.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(Yr),qo.subVectors(this.max,Yr),Os.subVectors(e.a,Yr),Fs.subVectors(e.b,Yr),Bs.subVectors(e.c,Yr),Di.subVectors(Fs,Os),Ni.subVectors(Bs,Fs),cs.subVectors(Os,Bs);let t=[0,-Di.z,Di.y,0,-Ni.z,Ni.y,0,-cs.z,cs.y,Di.z,0,-Di.x,Ni.z,0,-Ni.x,cs.z,0,-cs.x,-Di.y,Di.x,0,-Ni.y,Ni.x,0,-cs.y,cs.x,0];return!qc(t,Os,Fs,Bs,qo)||(t=[1,0,0,0,1,0,0,0,1],!qc(t,Os,Fs,Bs,qo))?!1:(Yo.crossVectors(Di,Ni),t=[Yo.x,Yo.y,Yo.z],qc(t,Os,Fs,Bs,qo))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,Ln).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(Ln).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(ri[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),ri[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),ri[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),ri[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),ri[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),ri[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),ri[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),ri[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(ri),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}},ri=[new C,new C,new C,new C,new C,new C,new C,new C],Ln=new C,Xo=new En,Os=new C,Fs=new C,Bs=new C,Di=new C,Ni=new C,cs=new C,Yr=new C,qo=new C,Yo=new C,ls=new C;function qc(s,e,t,n,i){for(let r=0,o=s.length-3;r<=o;r+=3){ls.fromArray(s,r);let a=i.x*Math.abs(ls.x)+i.y*Math.abs(ls.y)+i.z*Math.abs(ls.z),c=e.dot(ls),l=t.dot(ls),h=n.dot(ls);if(Math.max(-Math.max(c,l,h),Math.min(c,l,h))>a)return!1}return!0}var pg=new En,Kr=new C,Yc=new C,yn=class{constructor(e=new C,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let n=this.center;t!==void 0?n.copy(t):pg.setFromPoints(e).getCenter(n);let i=0;for(let r=0,o=e.length;r<o;r++)i=Math.max(i,n.distanceToSquared(e[r]));return this.radius=Math.sqrt(i),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;Kr.subVectors(e,this.center);let t=Kr.lengthSq();if(t>this.radius*this.radius){let n=Math.sqrt(t),i=(n-this.radius)*.5;this.center.addScaledVector(Kr,i/n),this.radius+=i}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(Yc.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(Kr.copy(e.center).add(Yc)),this.expandByPoint(Kr.copy(e.center).sub(Yc))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}},oi=new C,Kc=new C,Ko=new C,Ui=new C,jc=new C,jo=new C,Zc=new C,vs=class{constructor(e=new C,t=new C(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,oi)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=oi.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(oi.copy(this.origin).addScaledVector(this.direction,t),oi.distanceToSquared(e))}distanceSqToSegment(e,t,n,i){Kc.copy(e).add(t).multiplyScalar(.5),Ko.copy(t).sub(e).normalize(),Ui.copy(this.origin).sub(Kc);let r=e.distanceTo(t)*.5,o=-this.direction.dot(Ko),a=Ui.dot(this.direction),c=-Ui.dot(Ko),l=Ui.lengthSq(),h=Math.abs(1-o*o),u,d,f,g;if(h>0)if(u=o*c-a,d=o*a-c,g=r*h,u>=0)if(d>=-g)if(d<=g){let _=1/h;u*=_,d*=_,f=u*(u+o*d+2*a)+d*(o*u+d+2*c)+l}else d=r,u=Math.max(0,-(o*d+a)),f=-u*u+d*(d+2*c)+l;else d=-r,u=Math.max(0,-(o*d+a)),f=-u*u+d*(d+2*c)+l;else d<=-g?(u=Math.max(0,-(-o*r+a)),d=u>0?-r:Math.min(Math.max(-r,-c),r),f=-u*u+d*(d+2*c)+l):d<=g?(u=0,d=Math.min(Math.max(-r,-c),r),f=d*(d+2*c)+l):(u=Math.max(0,-(o*r+a)),d=u>0?r:Math.min(Math.max(-r,-c),r),f=-u*u+d*(d+2*c)+l);else d=o>0?-r:r,u=Math.max(0,-(o*d+a)),f=-u*u+d*(d+2*c)+l;return n&&n.copy(this.origin).addScaledVector(this.direction,u),i&&i.copy(Kc).addScaledVector(Ko,d),f}intersectSphere(e,t){oi.subVectors(e.center,this.origin);let n=oi.dot(this.direction),i=oi.dot(oi)-n*n,r=e.radius*e.radius;if(i>r)return null;let o=Math.sqrt(r-i),a=n-o,c=n+o;return c<0?null:a<0?this.at(c,t):this.at(a,t)}intersectsSphere(e){return this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){let n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,i,r,o,a,c,l=1/this.direction.x,h=1/this.direction.y,u=1/this.direction.z,d=this.origin;return l>=0?(n=(e.min.x-d.x)*l,i=(e.max.x-d.x)*l):(n=(e.max.x-d.x)*l,i=(e.min.x-d.x)*l),h>=0?(r=(e.min.y-d.y)*h,o=(e.max.y-d.y)*h):(r=(e.max.y-d.y)*h,o=(e.min.y-d.y)*h),n>o||r>i||((r>n||isNaN(n))&&(n=r),(o<i||isNaN(i))&&(i=o),u>=0?(a=(e.min.z-d.z)*u,c=(e.max.z-d.z)*u):(a=(e.max.z-d.z)*u,c=(e.min.z-d.z)*u),n>c||a>i)||((a>n||n!==n)&&(n=a),(c<i||i!==i)&&(i=c),i<0)?null:this.at(n>=0?n:i,t)}intersectsBox(e){return this.intersectBox(e,oi)!==null}intersectTriangle(e,t,n,i,r){jc.subVectors(t,e),jo.subVectors(n,e),Zc.crossVectors(jc,jo);let o=this.direction.dot(Zc),a;if(o>0){if(i)return null;a=1}else if(o<0)a=-1,o=-o;else return null;Ui.subVectors(this.origin,e);let c=a*this.direction.dot(jo.crossVectors(Ui,jo));if(c<0)return null;let l=a*this.direction.dot(jc.cross(Ui));if(l<0||c+l>o)return null;let h=-a*Ui.dot(Zc);return h<0?null:this.at(h/o,r)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Ye=class s{constructor(e,t,n,i,r,o,a,c,l,h,u,d,f,g,_,y){s.prototype.isMatrix4=!0,this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,i,r,o,a,c,l,h,u,d,f,g,_,y)}set(e,t,n,i,r,o,a,c,l,h,u,d,f,g,_,y){let m=this.elements;return m[0]=e,m[4]=t,m[8]=n,m[12]=i,m[1]=r,m[5]=o,m[9]=a,m[13]=c,m[2]=l,m[6]=h,m[10]=u,m[14]=d,m[3]=f,m[7]=g,m[11]=_,m[15]=y,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new s().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){let t=this.elements,n=e.elements,i=1/ks.setFromMatrixColumn(e,0).length(),r=1/ks.setFromMatrixColumn(e,1).length(),o=1/ks.setFromMatrixColumn(e,2).length();return t[0]=n[0]*i,t[1]=n[1]*i,t[2]=n[2]*i,t[3]=0,t[4]=n[4]*r,t[5]=n[5]*r,t[6]=n[6]*r,t[7]=0,t[8]=n[8]*o,t[9]=n[9]*o,t[10]=n[10]*o,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,n=e.x,i=e.y,r=e.z,o=Math.cos(n),a=Math.sin(n),c=Math.cos(i),l=Math.sin(i),h=Math.cos(r),u=Math.sin(r);if(e.order==="XYZ"){let d=o*h,f=o*u,g=a*h,_=a*u;t[0]=c*h,t[4]=-c*u,t[8]=l,t[1]=f+g*l,t[5]=d-_*l,t[9]=-a*c,t[2]=_-d*l,t[6]=g+f*l,t[10]=o*c}else if(e.order==="YXZ"){let d=c*h,f=c*u,g=l*h,_=l*u;t[0]=d+_*a,t[4]=g*a-f,t[8]=o*l,t[1]=o*u,t[5]=o*h,t[9]=-a,t[2]=f*a-g,t[6]=_+d*a,t[10]=o*c}else if(e.order==="ZXY"){let d=c*h,f=c*u,g=l*h,_=l*u;t[0]=d-_*a,t[4]=-o*u,t[8]=g+f*a,t[1]=f+g*a,t[5]=o*h,t[9]=_-d*a,t[2]=-o*l,t[6]=a,t[10]=o*c}else if(e.order==="ZYX"){let d=o*h,f=o*u,g=a*h,_=a*u;t[0]=c*h,t[4]=g*l-f,t[8]=d*l+_,t[1]=c*u,t[5]=_*l+d,t[9]=f*l-g,t[2]=-l,t[6]=a*c,t[10]=o*c}else if(e.order==="YZX"){let d=o*c,f=o*l,g=a*c,_=a*l;t[0]=c*h,t[4]=_-d*u,t[8]=g*u+f,t[1]=u,t[5]=o*h,t[9]=-a*h,t[2]=-l*h,t[6]=f*u+g,t[10]=d-_*u}else if(e.order==="XZY"){let d=o*c,f=o*l,g=a*c,_=a*l;t[0]=c*h,t[4]=-u,t[8]=l*h,t[1]=d*u+_,t[5]=o*h,t[9]=f*u-g,t[2]=g*u-f,t[6]=a*h,t[10]=_*u+d}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(mg,e,gg)}lookAt(e,t,n){let i=this.elements;return mn.subVectors(e,t),mn.lengthSq()===0&&(mn.z=1),mn.normalize(),Oi.crossVectors(n,mn),Oi.lengthSq()===0&&(Math.abs(n.z)===1?mn.x+=1e-4:mn.z+=1e-4,mn.normalize(),Oi.crossVectors(n,mn)),Oi.normalize(),Zo.crossVectors(mn,Oi),i[0]=Oi.x,i[4]=Zo.x,i[8]=mn.x,i[1]=Oi.y,i[5]=Zo.y,i[9]=mn.y,i[2]=Oi.z,i[6]=Zo.z,i[10]=mn.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,i=t.elements,r=this.elements,o=n[0],a=n[4],c=n[8],l=n[12],h=n[1],u=n[5],d=n[9],f=n[13],g=n[2],_=n[6],y=n[10],m=n[14],w=n[3],A=n[7],M=n[11],L=n[15],P=i[0],D=i[4],B=i[8],R=i[12],T=i[1],F=i[5],$=i[9],W=i[13],X=i[2],J=i[6],Z=i[10],ue=i[14],Y=i[3],K=i[7],ne=i[11],de=i[15];return r[0]=o*P+a*T+c*X+l*Y,r[4]=o*D+a*F+c*J+l*K,r[8]=o*B+a*$+c*Z+l*ne,r[12]=o*R+a*W+c*ue+l*de,r[1]=h*P+u*T+d*X+f*Y,r[5]=h*D+u*F+d*J+f*K,r[9]=h*B+u*$+d*Z+f*ne,r[13]=h*R+u*W+d*ue+f*de,r[2]=g*P+_*T+y*X+m*Y,r[6]=g*D+_*F+y*J+m*K,r[10]=g*B+_*$+y*Z+m*ne,r[14]=g*R+_*W+y*ue+m*de,r[3]=w*P+A*T+M*X+L*Y,r[7]=w*D+A*F+M*J+L*K,r[11]=w*B+A*$+M*Z+L*ne,r[15]=w*R+A*W+M*ue+L*de,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],i=e[8],r=e[12],o=e[1],a=e[5],c=e[9],l=e[13],h=e[2],u=e[6],d=e[10],f=e[14],g=e[3],_=e[7],y=e[11],m=e[15];return g*(+r*c*u-i*l*u-r*a*d+n*l*d+i*a*f-n*c*f)+_*(+t*c*f-t*l*d+r*o*d-i*o*f+i*l*h-r*c*h)+y*(+t*l*u-t*a*f-r*o*u+n*o*f+r*a*h-n*l*h)+m*(-i*a*h-t*c*u+t*a*d+i*o*u-n*o*d+n*c*h)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let i=this.elements;return e.isVector3?(i[12]=e.x,i[13]=e.y,i[14]=e.z):(i[12]=e,i[13]=t,i[14]=n),this}invert(){let e=this.elements,t=e[0],n=e[1],i=e[2],r=e[3],o=e[4],a=e[5],c=e[6],l=e[7],h=e[8],u=e[9],d=e[10],f=e[11],g=e[12],_=e[13],y=e[14],m=e[15],w=u*y*l-_*d*l+_*c*f-a*y*f-u*c*m+a*d*m,A=g*d*l-h*y*l-g*c*f+o*y*f+h*c*m-o*d*m,M=h*_*l-g*u*l+g*a*f-o*_*f-h*a*m+o*u*m,L=g*u*c-h*_*c-g*a*d+o*_*d+h*a*y-o*u*y,P=t*w+n*A+i*M+r*L;if(P===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let D=1/P;return e[0]=w*D,e[1]=(_*d*r-u*y*r-_*i*f+n*y*f+u*i*m-n*d*m)*D,e[2]=(a*y*r-_*c*r+_*i*l-n*y*l-a*i*m+n*c*m)*D,e[3]=(u*c*r-a*d*r-u*i*l+n*d*l+a*i*f-n*c*f)*D,e[4]=A*D,e[5]=(h*y*r-g*d*r+g*i*f-t*y*f-h*i*m+t*d*m)*D,e[6]=(g*c*r-o*y*r-g*i*l+t*y*l+o*i*m-t*c*m)*D,e[7]=(o*d*r-h*c*r+h*i*l-t*d*l-o*i*f+t*c*f)*D,e[8]=M*D,e[9]=(g*u*r-h*_*r-g*n*f+t*_*f+h*n*m-t*u*m)*D,e[10]=(o*_*r-g*a*r+g*n*l-t*_*l-o*n*m+t*a*m)*D,e[11]=(h*a*r-o*u*r-h*n*l+t*u*l+o*n*f-t*a*f)*D,e[12]=L*D,e[13]=(h*_*i-g*u*i+g*n*d-t*_*d-h*n*y+t*u*y)*D,e[14]=(g*a*i-o*_*i-g*n*c+t*_*c+o*n*y-t*a*y)*D,e[15]=(o*u*i-h*a*i+h*n*c-t*u*c-o*n*d+t*a*d)*D,this}scale(e){let t=this.elements,n=e.x,i=e.y,r=e.z;return t[0]*=n,t[4]*=i,t[8]*=r,t[1]*=n,t[5]*=i,t[9]*=r,t[2]*=n,t[6]*=i,t[10]*=r,t[3]*=n,t[7]*=i,t[11]*=r,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],i=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,i))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),i=Math.sin(t),r=1-n,o=e.x,a=e.y,c=e.z,l=r*o,h=r*a;return this.set(l*o+n,l*a-i*c,l*c+i*a,0,l*a+i*c,h*a+n,h*c-i*o,0,l*c-i*a,h*c+i*o,r*c*c+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,i,r,o){return this.set(1,n,r,0,e,1,o,0,t,i,1,0,0,0,0,1),this}compose(e,t,n){let i=this.elements,r=t._x,o=t._y,a=t._z,c=t._w,l=r+r,h=o+o,u=a+a,d=r*l,f=r*h,g=r*u,_=o*h,y=o*u,m=a*u,w=c*l,A=c*h,M=c*u,L=n.x,P=n.y,D=n.z;return i[0]=(1-(_+m))*L,i[1]=(f+M)*L,i[2]=(g-A)*L,i[3]=0,i[4]=(f-M)*P,i[5]=(1-(d+m))*P,i[6]=(y+w)*P,i[7]=0,i[8]=(g+A)*D,i[9]=(y-w)*D,i[10]=(1-(d+_))*D,i[11]=0,i[12]=e.x,i[13]=e.y,i[14]=e.z,i[15]=1,this}decompose(e,t,n){let i=this.elements,r=ks.set(i[0],i[1],i[2]).length(),o=ks.set(i[4],i[5],i[6]).length(),a=ks.set(i[8],i[9],i[10]).length();this.determinant()<0&&(r=-r),e.x=i[12],e.y=i[13],e.z=i[14],Dn.copy(this);let l=1/r,h=1/o,u=1/a;return Dn.elements[0]*=l,Dn.elements[1]*=l,Dn.elements[2]*=l,Dn.elements[4]*=h,Dn.elements[5]*=h,Dn.elements[6]*=h,Dn.elements[8]*=u,Dn.elements[9]*=u,Dn.elements[10]*=u,t.setFromRotationMatrix(Dn),n.x=r,n.y=o,n.z=a,this}makePerspective(e,t,n,i,r,o,a=pi){let c=this.elements,l=2*r/(t-e),h=2*r/(n-i),u=(t+e)/(t-e),d=(n+i)/(n-i),f,g;if(a===pi)f=-(o+r)/(o-r),g=-2*o*r/(o-r);else if(a===Ca)f=-o/(o-r),g=-o*r/(o-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+a);return c[0]=l,c[4]=0,c[8]=u,c[12]=0,c[1]=0,c[5]=h,c[9]=d,c[13]=0,c[2]=0,c[6]=0,c[10]=f,c[14]=g,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,n,i,r,o,a=pi){let c=this.elements,l=1/(t-e),h=1/(n-i),u=1/(o-r),d=(t+e)*l,f=(n+i)*h,g,_;if(a===pi)g=(o+r)*u,_=-2*u;else if(a===Ca)g=r*u,_=-1*u;else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+a);return c[0]=2*l,c[4]=0,c[8]=0,c[12]=-d,c[1]=0,c[5]=2*h,c[9]=0,c[13]=-f,c[2]=0,c[6]=0,c[10]=_,c[14]=-g,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let i=0;i<16;i++)if(t[i]!==n[i])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}},ks=new C,Dn=new Ye,mg=new C(0,0,0),gg=new C(1,1,1),Oi=new C,Zo=new C,mn=new C,$d=new Ye,Xd=new Pt,Kn=class s{constructor(e=0,t=0,n=0,i=s.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=n,this._order=i}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,i=this._order){return this._x=e,this._y=t,this._z=n,this._order=i,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let i=e.elements,r=i[0],o=i[4],a=i[8],c=i[1],l=i[5],h=i[9],u=i[2],d=i[6],f=i[10];switch(t){case"XYZ":this._y=Math.asin(kt(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(-h,f),this._z=Math.atan2(-o,r)):(this._x=Math.atan2(d,l),this._z=0);break;case"YXZ":this._x=Math.asin(-kt(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(a,f),this._z=Math.atan2(c,l)):(this._y=Math.atan2(-u,r),this._z=0);break;case"ZXY":this._x=Math.asin(kt(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-u,f),this._z=Math.atan2(-o,l)):(this._y=0,this._z=Math.atan2(c,r));break;case"ZYX":this._y=Math.asin(-kt(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(c,r)):(this._x=0,this._z=Math.atan2(-o,l));break;case"YZX":this._z=Math.asin(kt(c,-1,1)),Math.abs(c)<.9999999?(this._x=Math.atan2(-h,l),this._y=Math.atan2(-u,r)):(this._x=0,this._y=Math.atan2(a,f));break;case"XZY":this._z=Math.asin(-kt(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(d,l),this._y=Math.atan2(a,r)):(this._x=Math.atan2(-h,f),this._y=0);break;default:console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return $d.makeRotationFromQuaternion(e),this.setFromRotationMatrix($d,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return Xd.setFromEuler(this),this.setFromQuaternion(Xd,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Kn.DEFAULT_ORDER="XYZ";var yo=class{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}},yg=0,qd=new C,zs=new Pt,ai=new Ye,Jo=new C,jr=new C,xg=new C,vg=new Pt,Yd=new C(1,0,0),Kd=new C(0,1,0),jd=new C(0,0,1),Zd={type:"added"},_g={type:"removed"},Hs={type:"childadded",child:null},Jc={type:"childremoved",child:null},Lt=class s extends xi{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:yg++}),this.uuid=Fn(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=s.DEFAULT_UP.clone();let e=new C,t=new Kn,n=new Pt,i=new C(1,1,1);function r(){n.setFromEuler(t,!1)}function o(){t.setFromQuaternion(n,void 0,!1)}t._onChange(r),n._onChange(o),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:i},modelViewMatrix:{value:new Ye},normalMatrix:{value:new Je}}),this.matrix=new Ye,this.matrixWorld=new Ye,this.matrixAutoUpdate=s.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=s.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new yo,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.userData={}}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return zs.setFromAxisAngle(e,t),this.quaternion.multiply(zs),this}rotateOnWorldAxis(e,t){return zs.setFromAxisAngle(e,t),this.quaternion.premultiply(zs),this}rotateX(e){return this.rotateOnAxis(Yd,e)}rotateY(e){return this.rotateOnAxis(Kd,e)}rotateZ(e){return this.rotateOnAxis(jd,e)}translateOnAxis(e,t){return qd.copy(e).applyQuaternion(this.quaternion),this.position.add(qd.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(Yd,e)}translateY(e){return this.translateOnAxis(Kd,e)}translateZ(e){return this.translateOnAxis(jd,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(ai.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?Jo.copy(e):Jo.set(e,t,n);let i=this.parent;this.updateWorldMatrix(!0,!1),jr.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?ai.lookAt(jr,Jo,this.up):ai.lookAt(Jo,jr,this.up),this.quaternion.setFromRotationMatrix(ai),i&&(ai.extractRotation(i.matrixWorld),zs.setFromRotationMatrix(ai),this.quaternion.premultiply(zs.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(console.error("THREE.Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(Zd),Hs.child=e,this.dispatchEvent(Hs),Hs.child=null):console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(_g),Jc.child=e,this.dispatchEvent(Jc),Jc.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),ai.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),ai.multiply(e.parent.matrixWorld)),e.applyMatrix4(ai),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(Zd),Hs.child=e,this.dispatchEvent(Hs),Hs.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,i=this.children.length;n<i;n++){let o=this.children[n].getObjectByProperty(e,t);if(o!==void 0)return o}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);let i=this.children;for(let r=0,o=i.length;r<o;r++)i[r].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(jr,e,xg),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(jr,vg,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}traverse(e){e(this);let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale),this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let n=0,i=t.length;n<i;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t){let n=this.parent;if(e===!0&&n!==null&&n.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),t===!0){let i=this.children;for(let r=0,o=i.length;r<o;r++)i[r].updateWorldMatrix(!1,!0)}}toJSON(e){let t=e===void 0||typeof e=="string",n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.6,type:"Object",generator:"Object3D.toJSON"});let i={};i.uuid=this.uuid,i.type=this.type,this.name!==""&&(i.name=this.name),this.castShadow===!0&&(i.castShadow=!0),this.receiveShadow===!0&&(i.receiveShadow=!0),this.visible===!1&&(i.visible=!1),this.frustumCulled===!1&&(i.frustumCulled=!1),this.renderOrder!==0&&(i.renderOrder=this.renderOrder),Object.keys(this.userData).length>0&&(i.userData=this.userData),i.layers=this.layers.mask,i.matrix=this.matrix.toArray(),i.up=this.up.toArray(),this.matrixAutoUpdate===!1&&(i.matrixAutoUpdate=!1),this.isInstancedMesh&&(i.type="InstancedMesh",i.count=this.count,i.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(i.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(i.type="BatchedMesh",i.perObjectFrustumCulled=this.perObjectFrustumCulled,i.sortObjects=this.sortObjects,i.drawRanges=this._drawRanges,i.reservedRanges=this._reservedRanges,i.visibility=this._visibility,i.active=this._active,i.bounds=this._bounds.map(a=>({boxInitialized:a.boxInitialized,boxMin:a.box.min.toArray(),boxMax:a.box.max.toArray(),sphereInitialized:a.sphereInitialized,sphereRadius:a.sphere.radius,sphereCenter:a.sphere.center.toArray()})),i.maxInstanceCount=this._maxInstanceCount,i.maxVertexCount=this._maxVertexCount,i.maxIndexCount=this._maxIndexCount,i.geometryInitialized=this._geometryInitialized,i.geometryCount=this._geometryCount,i.matricesTexture=this._matricesTexture.toJSON(e),this._colorsTexture!==null&&(i.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(i.boundingSphere={center:i.boundingSphere.center.toArray(),radius:i.boundingSphere.radius}),this.boundingBox!==null&&(i.boundingBox={min:i.boundingBox.min.toArray(),max:i.boundingBox.max.toArray()}));function r(a,c){return a[c.uuid]===void 0&&(a[c.uuid]=c.toJSON(e)),c.uuid}if(this.isScene)this.background&&(this.background.isColor?i.background=this.background.toJSON():this.background.isTexture&&(i.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(i.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){i.geometry=r(e.geometries,this.geometry);let a=this.geometry.parameters;if(a!==void 0&&a.shapes!==void 0){let c=a.shapes;if(Array.isArray(c))for(let l=0,h=c.length;l<h;l++){let u=c[l];r(e.shapes,u)}else r(e.shapes,c)}}if(this.isSkinnedMesh&&(i.bindMode=this.bindMode,i.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(e.skeletons,this.skeleton),i.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let a=[];for(let c=0,l=this.material.length;c<l;c++)a.push(r(e.materials,this.material[c]));i.material=a}else i.material=r(e.materials,this.material);if(this.children.length>0){i.children=[];for(let a=0;a<this.children.length;a++)i.children.push(this.children[a].toJSON(e).object)}if(this.animations.length>0){i.animations=[];for(let a=0;a<this.animations.length;a++){let c=this.animations[a];i.animations.push(r(e.animations,c))}}if(t){let a=o(e.geometries),c=o(e.materials),l=o(e.textures),h=o(e.images),u=o(e.shapes),d=o(e.skeletons),f=o(e.animations),g=o(e.nodes);a.length>0&&(n.geometries=a),c.length>0&&(n.materials=c),l.length>0&&(n.textures=l),h.length>0&&(n.images=h),u.length>0&&(n.shapes=u),d.length>0&&(n.skeletons=d),f.length>0&&(n.animations=f),g.length>0&&(n.nodes=g)}return n.object=i,n;function o(a){let c=[];for(let l in a){let h=a[l];delete h.metadata,c.push(h)}return c}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let n=0;n<e.children.length;n++){let i=e.children[n];this.add(i.clone())}return this}};Lt.DEFAULT_UP=new C(0,1,0);Lt.DEFAULT_MATRIX_AUTO_UPDATE=!0;Lt.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var Nn=new C,ci=new C,Qc=new C,li=new C,Vs=new C,Gs=new C,Jd=new C,el=new C,tl=new C,nl=new C,il=new yt,sl=new yt,rl=new yt,zi=class s{constructor(e=new C,t=new C,n=new C){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,i){i.subVectors(n,t),Nn.subVectors(e,t),i.cross(Nn);let r=i.lengthSq();return r>0?i.multiplyScalar(1/Math.sqrt(r)):i.set(0,0,0)}static getBarycoord(e,t,n,i,r){Nn.subVectors(i,t),ci.subVectors(n,t),Qc.subVectors(e,t);let o=Nn.dot(Nn),a=Nn.dot(ci),c=Nn.dot(Qc),l=ci.dot(ci),h=ci.dot(Qc),u=o*l-a*a;if(u===0)return r.set(0,0,0),null;let d=1/u,f=(l*c-a*h)*d,g=(o*h-a*c)*d;return r.set(1-f-g,g,f)}static containsPoint(e,t,n,i){return this.getBarycoord(e,t,n,i,li)===null?!1:li.x>=0&&li.y>=0&&li.x+li.y<=1}static getInterpolation(e,t,n,i,r,o,a,c){return this.getBarycoord(e,t,n,i,li)===null?(c.x=0,c.y=0,"z"in c&&(c.z=0),"w"in c&&(c.w=0),null):(c.setScalar(0),c.addScaledVector(r,li.x),c.addScaledVector(o,li.y),c.addScaledVector(a,li.z),c)}static getInterpolatedAttribute(e,t,n,i,r,o){return il.setScalar(0),sl.setScalar(0),rl.setScalar(0),il.fromBufferAttribute(e,t),sl.fromBufferAttribute(e,n),rl.fromBufferAttribute(e,i),o.setScalar(0),o.addScaledVector(il,r.x),o.addScaledVector(sl,r.y),o.addScaledVector(rl,r.z),o}static isFrontFacing(e,t,n,i){return Nn.subVectors(n,t),ci.subVectors(e,t),Nn.cross(ci).dot(i)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,i){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[i]),this}setFromAttributeAndIndices(e,t,n,i){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,i),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return Nn.subVectors(this.c,this.b),ci.subVectors(this.a,this.b),Nn.cross(ci).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return s.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return s.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,n,i,r){return s.getInterpolation(e,this.a,this.b,this.c,t,n,i,r)}containsPoint(e){return s.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return s.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let n=this.a,i=this.b,r=this.c,o,a;Vs.subVectors(i,n),Gs.subVectors(r,n),el.subVectors(e,n);let c=Vs.dot(el),l=Gs.dot(el);if(c<=0&&l<=0)return t.copy(n);tl.subVectors(e,i);let h=Vs.dot(tl),u=Gs.dot(tl);if(h>=0&&u<=h)return t.copy(i);let d=c*u-h*l;if(d<=0&&c>=0&&h<=0)return o=c/(c-h),t.copy(n).addScaledVector(Vs,o);nl.subVectors(e,r);let f=Vs.dot(nl),g=Gs.dot(nl);if(g>=0&&f<=g)return t.copy(r);let _=f*l-c*g;if(_<=0&&l>=0&&g<=0)return a=l/(l-g),t.copy(n).addScaledVector(Gs,a);let y=h*g-f*u;if(y<=0&&u-h>=0&&f-g>=0)return Jd.subVectors(r,i),a=(u-h)/(u-h+(f-g)),t.copy(i).addScaledVector(Jd,a);let m=1/(y+_+d);return o=_*m,a=d*m,t.copy(n).addScaledVector(Vs,o).addScaledVector(Gs,a)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},mp={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Fi={h:0,s:0,l:0},Qo={h:0,s:0,l:0};function ol(s,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?s+(e-s)*6*t:t<1/2?e:t<2/3?s+(e-s)*6*(2/3-t):s}var Fe=class{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){let i=e;i&&i.isColor?this.copy(i):typeof i=="number"?this.setHex(i):typeof i=="string"&&this.setStyle(i)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=At){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,ft.toWorkingColorSpace(this,t),this}setRGB(e,t,n,i=ft.workingColorSpace){return this.r=e,this.g=t,this.b=n,ft.toWorkingColorSpace(this,i),this}setHSL(e,t,n,i=ft.workingColorSpace){if(e=iu(e,1),t=kt(t,0,1),n=kt(n,0,1),t===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+t):n+t-n*t,o=2*n-r;this.r=ol(o,r,e+1/3),this.g=ol(o,r,e),this.b=ol(o,r,e-1/3)}return ft.toWorkingColorSpace(this,i),this}setStyle(e,t=At){function n(r){r!==void 0&&parseFloat(r)<1&&console.warn("THREE.Color: Alpha component of "+e+" will be ignored.")}let i;if(i=/^(\w+)\(([^\)]*)\)/.exec(e)){let r,o=i[1],a=i[2];switch(o){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return n(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,t);if(r=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return n(r[4]),this.setRGB(Math.min(100,parseInt(r[1],10))/100,Math.min(100,parseInt(r[2],10))/100,Math.min(100,parseInt(r[3],10))/100,t);break;case"hsl":case"hsla":if(r=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return n(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,t);break;default:console.warn("THREE.Color: Unknown color model "+e)}}else if(i=/^\#([A-Fa-f\d]+)$/.exec(e)){let r=i[1],o=r.length;if(o===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,t);if(o===6)return this.setHex(parseInt(r,16),t);console.warn("THREE.Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=At){let n=mp[e.toLowerCase()];return n!==void 0?this.setHex(n,t):console.warn("THREE.Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=mi(e.r),this.g=mi(e.g),this.b=mi(e.b),this}copyLinearToSRGB(e){return this.r=sr(e.r),this.g=sr(e.g),this.b=sr(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=At){return ft.fromWorkingColorSpace(Jt.copy(this),e),Math.round(kt(Jt.r*255,0,255))*65536+Math.round(kt(Jt.g*255,0,255))*256+Math.round(kt(Jt.b*255,0,255))}getHexString(e=At){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=ft.workingColorSpace){ft.fromWorkingColorSpace(Jt.copy(this),t);let n=Jt.r,i=Jt.g,r=Jt.b,o=Math.max(n,i,r),a=Math.min(n,i,r),c,l,h=(a+o)/2;if(a===o)c=0,l=0;else{let u=o-a;switch(l=h<=.5?u/(o+a):u/(2-o-a),o){case n:c=(i-r)/u+(i<r?6:0);break;case i:c=(r-n)/u+2;break;case r:c=(n-i)/u+4;break}c/=6}return e.h=c,e.s=l,e.l=h,e}getRGB(e,t=ft.workingColorSpace){return ft.fromWorkingColorSpace(Jt.copy(this),t),e.r=Jt.r,e.g=Jt.g,e.b=Jt.b,e}getStyle(e=At){ft.fromWorkingColorSpace(Jt.copy(this),e);let t=Jt.r,n=Jt.g,i=Jt.b;return e!==At?`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${i.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(i*255)})`}offsetHSL(e,t,n){return this.getHSL(Fi),this.setHSL(Fi.h+e,Fi.s+t,Fi.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(Fi),e.getHSL(Qo);let n=lo(Fi.h,Qo.h,t),i=lo(Fi.s,Qo.s,t),r=lo(Fi.l,Qo.l,t);return this.setHSL(n,i,r),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,i=this.b,r=e.elements;return this.r=r[0]*t+r[3]*n+r[6]*i,this.g=r[1]*t+r[4]*n+r[7]*i,this.b=r[2]*t+r[5]*n+r[8]*i,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Jt=new Fe;Fe.NAMES=mp;var Mg=0,un=class extends xi{static get type(){return"Material"}get type(){return this.constructor.type}set type(e){}constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:Mg++}),this.uuid=Fn(),this.name="",this.blending=qn,this.side=Yn,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=wl,this.blendDst=Tl,this.blendEquation=ms,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Fe(0,0,0),this.blendAlpha=0,this.depthFunc=or,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=Ud,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Ns,this.stencilZFail=Ns,this.stencilZPass=Ns,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let n=e[t];if(n===void 0){console.warn(`THREE.Material: parameter '${t}' has value of undefined.`);continue}let i=this[t];if(i===void 0){console.warn(`THREE.Material: '${t}' is not a property of THREE.${this.type}.`);continue}i&&i.isColor?i.set(n):i&&i.isVector3&&n&&n.isVector3?i.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});let n={metadata:{version:4.6,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,this.name!==""&&(n.name=this.name),this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&this.emissiveIntensity!==1&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(n.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&this.attenuationDistance!==1/0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.shadowSide!==null&&(n.shadowSide=this.shadowSide),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),this.blending!==qn&&(n.blending=this.blending),this.side!==Yn&&(n.side=this.side),this.vertexColors===!0&&(n.vertexColors=!0),this.opacity<1&&(n.opacity=this.opacity),this.transparent===!0&&(n.transparent=!0),this.blendSrc!==wl&&(n.blendSrc=this.blendSrc),this.blendDst!==Tl&&(n.blendDst=this.blendDst),this.blendEquation!==ms&&(n.blendEquation=this.blendEquation),this.blendSrcAlpha!==null&&(n.blendSrcAlpha=this.blendSrcAlpha),this.blendDstAlpha!==null&&(n.blendDstAlpha=this.blendDstAlpha),this.blendEquationAlpha!==null&&(n.blendEquationAlpha=this.blendEquationAlpha),this.blendColor&&this.blendColor.isColor&&(n.blendColor=this.blendColor.getHex()),this.blendAlpha!==0&&(n.blendAlpha=this.blendAlpha),this.depthFunc!==or&&(n.depthFunc=this.depthFunc),this.depthTest===!1&&(n.depthTest=this.depthTest),this.depthWrite===!1&&(n.depthWrite=this.depthWrite),this.colorWrite===!1&&(n.colorWrite=this.colorWrite),this.stencilWriteMask!==255&&(n.stencilWriteMask=this.stencilWriteMask),this.stencilFunc!==Ud&&(n.stencilFunc=this.stencilFunc),this.stencilRef!==0&&(n.stencilRef=this.stencilRef),this.stencilFuncMask!==255&&(n.stencilFuncMask=this.stencilFuncMask),this.stencilFail!==Ns&&(n.stencilFail=this.stencilFail),this.stencilZFail!==Ns&&(n.stencilZFail=this.stencilZFail),this.stencilZPass!==Ns&&(n.stencilZPass=this.stencilZPass),this.stencilWrite===!0&&(n.stencilWrite=this.stencilWrite),this.rotation!==void 0&&this.rotation!==0&&(n.rotation=this.rotation),this.polygonOffset===!0&&(n.polygonOffset=!0),this.polygonOffsetFactor!==0&&(n.polygonOffsetFactor=this.polygonOffsetFactor),this.polygonOffsetUnits!==0&&(n.polygonOffsetUnits=this.polygonOffsetUnits),this.linewidth!==void 0&&this.linewidth!==1&&(n.linewidth=this.linewidth),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.dithering===!0&&(n.dithering=!0),this.alphaTest>0&&(n.alphaTest=this.alphaTest),this.alphaHash===!0&&(n.alphaHash=!0),this.alphaToCoverage===!0&&(n.alphaToCoverage=!0),this.premultipliedAlpha===!0&&(n.premultipliedAlpha=!0),this.forceSinglePass===!0&&(n.forceSinglePass=!0),this.wireframe===!0&&(n.wireframe=!0),this.wireframeLinewidth>1&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!=="round"&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!=="round"&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading===!0&&(n.flatShading=!0),this.visible===!1&&(n.visible=!1),this.toneMapped===!1&&(n.toneMapped=!1),this.fog===!1&&(n.fog=!1),Object.keys(this.userData).length>0&&(n.userData=this.userData);function i(r){let o=[];for(let a in r){let c=r[a];delete c.metadata,o.push(c)}return o}if(t){let r=i(e.textures),o=i(e.images);r.length>0&&(n.textures=r),o.length>0&&(n.images=o)}return n}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,n=null;if(t!==null){let i=t.length;n=new Array(i);for(let r=0;r!==i;++r)n[r]=t[r].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}onBuild(){console.warn("Material: onBuild() has been removed.")}},jt=class extends un{static get type(){return"MeshBasicMaterial"}constructor(e){super(),this.isMeshBasicMaterial=!0,this.color=new Fe(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Kn,this.combine=ep,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}};var Ft=new C,ea=new ve,Rt=class{constructor(e,t,n=!1){if(Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=n,this.usage=ch,this.updateRanges=[],this.gpuType=On,this.version=0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let i=0,r=this.itemSize;i<r;i++)this.array[e+i]=t.array[n+i];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)ea.fromBufferAttribute(this,t),ea.applyMatrix3(e),this.setXY(t,ea.x,ea.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)Ft.fromBufferAttribute(this,t),Ft.applyMatrix3(e),this.setXYZ(t,Ft.x,Ft.y,Ft.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)Ft.fromBufferAttribute(this,t),Ft.applyMatrix4(e),this.setXYZ(t,Ft.x,Ft.y,Ft.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)Ft.fromBufferAttribute(this,t),Ft.applyNormalMatrix(e),this.setXYZ(t,Ft.x,Ft.y,Ft.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)Ft.fromBufferAttribute(this,t),Ft.transformDirection(e),this.setXYZ(t,Ft.x,Ft.y,Ft.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=Un(n,this.array)),n}setComponent(e,t,n){return this.normalized&&(n=bt(n,this.array)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=Un(t,this.array)),t}setX(e,t){return this.normalized&&(t=bt(t,this.array)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=Un(t,this.array)),t}setY(e,t){return this.normalized&&(t=bt(t,this.array)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=Un(t,this.array)),t}setZ(e,t){return this.normalized&&(t=bt(t,this.array)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=Un(t,this.array)),t}setW(e,t){return this.normalized&&(t=bt(t,this.array)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=bt(t,this.array),n=bt(n,this.array)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,i){return e*=this.itemSize,this.normalized&&(t=bt(t,this.array),n=bt(n,this.array),i=bt(i,this.array)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=i,this}setXYZW(e,t,n,i,r){return e*=this.itemSize,this.normalized&&(t=bt(t,this.array),n=bt(n,this.array),i=bt(i,this.array),r=bt(r,this.array)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=i,this.array[e+3]=r,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return this.name!==""&&(e.name=this.name),this.usage!==ch&&(e.usage=this.usage),e}};var La=class extends Rt{constructor(e,t,n){super(new Uint16Array(e),t,n)}};var Da=class extends Rt{constructor(e,t,n){super(new Uint32Array(e),t,n)}};var Mt=class extends Rt{constructor(e,t,n){super(new Float32Array(e),t,n)}},bg=0,bn=new Ye,al=new Lt,Ws=new C,gn=new En,Zr=new En,Xt=new C,wt=class s extends xi{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:bg++}),this.uuid=Fn(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={}}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(pp(e)?Da:La)(e,1):this.index=e,this}setIndirect(e){return this.indirect=e,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let r=new Je().getNormalMatrix(e);n.applyNormalMatrix(r),n.needsUpdate=!0}let i=this.attributes.tangent;return i!==void 0&&(i.transformDirection(e),i.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}applyQuaternion(e){return bn.makeRotationFromQuaternion(e),this.applyMatrix4(bn),this}rotateX(e){return bn.makeRotationX(e),this.applyMatrix4(bn),this}rotateY(e){return bn.makeRotationY(e),this.applyMatrix4(bn),this}rotateZ(e){return bn.makeRotationZ(e),this.applyMatrix4(bn),this}translate(e,t,n){return bn.makeTranslation(e,t,n),this.applyMatrix4(bn),this}scale(e,t,n){return bn.makeScale(e,t,n),this.applyMatrix4(bn),this}lookAt(e){return al.lookAt(e),al.updateMatrix(),this.applyMatrix4(al.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Ws).negate(),this.translate(Ws.x,Ws.y,Ws.z),this}setFromPoints(e){let t=this.getAttribute("position");if(t===void 0){let n=[];for(let i=0,r=e.length;i<r;i++){let o=e[i];n.push(o.x,o.y,o.z||0)}this.setAttribute("position",new Mt(n,3))}else{for(let n=0,i=t.count;n<i;n++){let r=e[n];t.setXYZ(n,r.x,r.y,r.z||0)}e.length>t.count&&console.warn("THREE.BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new En);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new C(-1/0,-1/0,-1/0),new C(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let n=0,i=t.length;n<i;n++){let r=t[n];gn.setFromBufferAttribute(r),this.morphTargetsRelative?(Xt.addVectors(this.boundingBox.min,gn.min),this.boundingBox.expandByPoint(Xt),Xt.addVectors(this.boundingBox.max,gn.max),this.boundingBox.expandByPoint(Xt)):(this.boundingBox.expandByPoint(gn.min),this.boundingBox.expandByPoint(gn.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new yn);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new C,1/0);return}if(e){let n=this.boundingSphere.center;if(gn.setFromBufferAttribute(e),t)for(let r=0,o=t.length;r<o;r++){let a=t[r];Zr.setFromBufferAttribute(a),this.morphTargetsRelative?(Xt.addVectors(gn.min,Zr.min),gn.expandByPoint(Xt),Xt.addVectors(gn.max,Zr.max),gn.expandByPoint(Xt)):(gn.expandByPoint(Zr.min),gn.expandByPoint(Zr.max))}gn.getCenter(n);let i=0;for(let r=0,o=e.count;r<o;r++)Xt.fromBufferAttribute(e,r),i=Math.max(i,n.distanceToSquared(Xt));if(t)for(let r=0,o=t.length;r<o;r++){let a=t[r],c=this.morphTargetsRelative;for(let l=0,h=a.count;l<h;l++)Xt.fromBufferAttribute(a,l),c&&(Ws.fromBufferAttribute(e,l),Xt.add(Ws)),i=Math.max(i,n.distanceToSquared(Xt))}this.boundingSphere.radius=Math.sqrt(i),isNaN(this.boundingSphere.radius)&&console.error('THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let n=t.position,i=t.normal,r=t.uv;this.hasAttribute("tangent")===!1&&this.setAttribute("tangent",new Rt(new Float32Array(4*n.count),4));let o=this.getAttribute("tangent"),a=[],c=[];for(let B=0;B<n.count;B++)a[B]=new C,c[B]=new C;let l=new C,h=new C,u=new C,d=new ve,f=new ve,g=new ve,_=new C,y=new C;function m(B,R,T){l.fromBufferAttribute(n,B),h.fromBufferAttribute(n,R),u.fromBufferAttribute(n,T),d.fromBufferAttribute(r,B),f.fromBufferAttribute(r,R),g.fromBufferAttribute(r,T),h.sub(l),u.sub(l),f.sub(d),g.sub(d);let F=1/(f.x*g.y-g.x*f.y);isFinite(F)&&(_.copy(h).multiplyScalar(g.y).addScaledVector(u,-f.y).multiplyScalar(F),y.copy(u).multiplyScalar(f.x).addScaledVector(h,-g.x).multiplyScalar(F),a[B].add(_),a[R].add(_),a[T].add(_),c[B].add(y),c[R].add(y),c[T].add(y))}let w=this.groups;w.length===0&&(w=[{start:0,count:e.count}]);for(let B=0,R=w.length;B<R;++B){let T=w[B],F=T.start,$=T.count;for(let W=F,X=F+$;W<X;W+=3)m(e.getX(W+0),e.getX(W+1),e.getX(W+2))}let A=new C,M=new C,L=new C,P=new C;function D(B){L.fromBufferAttribute(i,B),P.copy(L);let R=a[B];A.copy(R),A.sub(L.multiplyScalar(L.dot(R))).normalize(),M.crossVectors(P,R);let F=M.dot(c[B])<0?-1:1;o.setXYZW(B,A.x,A.y,A.z,F)}for(let B=0,R=w.length;B<R;++B){let T=w[B],F=T.start,$=T.count;for(let W=F,X=F+$;W<X;W+=3)D(e.getX(W+0)),D(e.getX(W+1)),D(e.getX(W+2))}}computeVertexNormals(){let e=this.index,t=this.getAttribute("position");if(t!==void 0){let n=this.getAttribute("normal");if(n===void 0)n=new Rt(new Float32Array(t.count*3),3),this.setAttribute("normal",n);else for(let d=0,f=n.count;d<f;d++)n.setXYZ(d,0,0,0);let i=new C,r=new C,o=new C,a=new C,c=new C,l=new C,h=new C,u=new C;if(e)for(let d=0,f=e.count;d<f;d+=3){let g=e.getX(d+0),_=e.getX(d+1),y=e.getX(d+2);i.fromBufferAttribute(t,g),r.fromBufferAttribute(t,_),o.fromBufferAttribute(t,y),h.subVectors(o,r),u.subVectors(i,r),h.cross(u),a.fromBufferAttribute(n,g),c.fromBufferAttribute(n,_),l.fromBufferAttribute(n,y),a.add(h),c.add(h),l.add(h),n.setXYZ(g,a.x,a.y,a.z),n.setXYZ(_,c.x,c.y,c.z),n.setXYZ(y,l.x,l.y,l.z)}else for(let d=0,f=t.count;d<f;d+=3)i.fromBufferAttribute(t,d+0),r.fromBufferAttribute(t,d+1),o.fromBufferAttribute(t,d+2),h.subVectors(o,r),u.subVectors(i,r),h.cross(u),n.setXYZ(d+0,h.x,h.y,h.z),n.setXYZ(d+1,h.x,h.y,h.z),n.setXYZ(d+2,h.x,h.y,h.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)Xt.fromBufferAttribute(e,t),Xt.normalize(),e.setXYZ(t,Xt.x,Xt.y,Xt.z)}toNonIndexed(){function e(a,c){let l=a.array,h=a.itemSize,u=a.normalized,d=new l.constructor(c.length*h),f=0,g=0;for(let _=0,y=c.length;_<y;_++){a.isInterleavedBufferAttribute?f=c[_]*a.data.stride+a.offset:f=c[_]*h;for(let m=0;m<h;m++)d[g++]=l[f++]}return new Rt(d,h,u)}if(this.index===null)return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let t=new s,n=this.index.array,i=this.attributes;for(let a in i){let c=i[a],l=e(c,n);t.setAttribute(a,l)}let r=this.morphAttributes;for(let a in r){let c=[],l=r[a];for(let h=0,u=l.length;h<u;h++){let d=l[h],f=e(d,n);c.push(f)}t.morphAttributes[a]=c}t.morphTargetsRelative=this.morphTargetsRelative;let o=this.groups;for(let a=0,c=o.length;a<c;a++){let l=o[a];t.addGroup(l.start,l.count,l.materialIndex)}return t}toJSON(){let e={metadata:{version:4.6,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.type,this.name!==""&&(e.name=this.name),Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0){let c=this.parameters;for(let l in c)c[l]!==void 0&&(e[l]=c[l]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let n=this.attributes;for(let c in n){let l=n[c];e.data.attributes[c]=l.toJSON(e.data)}let i={},r=!1;for(let c in this.morphAttributes){let l=this.morphAttributes[c],h=[];for(let u=0,d=l.length;u<d;u++){let f=l[u];h.push(f.toJSON(e.data))}h.length>0&&(i[c]=h,r=!0)}r&&(e.data.morphAttributes=i,e.data.morphTargetsRelative=this.morphTargetsRelative);let o=this.groups;o.length>0&&(e.data.groups=JSON.parse(JSON.stringify(o)));let a=this.boundingSphere;return a!==null&&(e.data.boundingSphere={center:a.center.toArray(),radius:a.radius}),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let n=e.index;n!==null&&this.setIndex(n.clone(t));let i=e.attributes;for(let l in i){let h=i[l];this.setAttribute(l,h.clone(t))}let r=e.morphAttributes;for(let l in r){let h=[],u=r[l];for(let d=0,f=u.length;d<f;d++)h.push(u[d].clone(t));this.morphAttributes[l]=h}this.morphTargetsRelative=e.morphTargetsRelative;let o=e.groups;for(let l=0,h=o.length;l<h;l++){let u=o[l];this.addGroup(u.start,u.count,u.materialIndex)}let a=e.boundingBox;a!==null&&(this.boundingBox=a.clone());let c=e.boundingSphere;return c!==null&&(this.boundingSphere=c.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this}dispose(){this.dispatchEvent({type:"dispose"})}},Qd=new Ye,hs=new vs,ta=new yn,ef=new C,na=new C,ia=new C,sa=new C,cl=new C,ra=new C,tf=new C,oa=new C,ht=class extends Lt{constructor(e=new wt,t=new jt){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=e.morphTargetInfluences.slice()),e.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary)),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let i=t[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=i.length;r<o;r++){let a=i[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}getVertexPosition(e,t){let n=this.geometry,i=n.attributes.position,r=n.morphAttributes.position,o=n.morphTargetsRelative;t.fromBufferAttribute(i,e);let a=this.morphTargetInfluences;if(r&&a){ra.set(0,0,0);for(let c=0,l=r.length;c<l;c++){let h=a[c],u=r[c];h!==0&&(cl.fromBufferAttribute(u,e),o?ra.addScaledVector(cl,h):ra.addScaledVector(cl.sub(t),h))}t.add(ra)}return t}raycast(e,t){let n=this.geometry,i=this.material,r=this.matrixWorld;i!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),ta.copy(n.boundingSphere),ta.applyMatrix4(r),hs.copy(e.ray).recast(e.near),!(ta.containsPoint(hs.origin)===!1&&(hs.intersectSphere(ta,ef)===null||hs.origin.distanceToSquared(ef)>(e.far-e.near)**2))&&(Qd.copy(r).invert(),hs.copy(e.ray).applyMatrix4(Qd),!(n.boundingBox!==null&&hs.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(e,t,hs)))}_computeIntersections(e,t,n){let i,r=this.geometry,o=this.material,a=r.index,c=r.attributes.position,l=r.attributes.uv,h=r.attributes.uv1,u=r.attributes.normal,d=r.groups,f=r.drawRange;if(a!==null)if(Array.isArray(o))for(let g=0,_=d.length;g<_;g++){let y=d[g],m=o[y.materialIndex],w=Math.max(y.start,f.start),A=Math.min(a.count,Math.min(y.start+y.count,f.start+f.count));for(let M=w,L=A;M<L;M+=3){let P=a.getX(M),D=a.getX(M+1),B=a.getX(M+2);i=aa(this,m,e,n,l,h,u,P,D,B),i&&(i.faceIndex=Math.floor(M/3),i.face.materialIndex=y.materialIndex,t.push(i))}}else{let g=Math.max(0,f.start),_=Math.min(a.count,f.start+f.count);for(let y=g,m=_;y<m;y+=3){let w=a.getX(y),A=a.getX(y+1),M=a.getX(y+2);i=aa(this,o,e,n,l,h,u,w,A,M),i&&(i.faceIndex=Math.floor(y/3),t.push(i))}}else if(c!==void 0)if(Array.isArray(o))for(let g=0,_=d.length;g<_;g++){let y=d[g],m=o[y.materialIndex],w=Math.max(y.start,f.start),A=Math.min(c.count,Math.min(y.start+y.count,f.start+f.count));for(let M=w,L=A;M<L;M+=3){let P=M,D=M+1,B=M+2;i=aa(this,m,e,n,l,h,u,P,D,B),i&&(i.faceIndex=Math.floor(M/3),i.face.materialIndex=y.materialIndex,t.push(i))}}else{let g=Math.max(0,f.start),_=Math.min(c.count,f.start+f.count);for(let y=g,m=_;y<m;y+=3){let w=y,A=y+1,M=y+2;i=aa(this,o,e,n,l,h,u,w,A,M),i&&(i.faceIndex=Math.floor(y/3),t.push(i))}}}};function Sg(s,e,t,n,i,r,o,a){let c;if(e.side===en?c=n.intersectTriangle(o,r,i,!0,a):c=n.intersectTriangle(i,r,o,e.side===Yn,a),c===null)return null;oa.copy(a),oa.applyMatrix4(s.matrixWorld);let l=t.ray.origin.distanceTo(oa);return l<t.near||l>t.far?null:{distance:l,point:oa.clone(),object:s}}function aa(s,e,t,n,i,r,o,a,c,l){s.getVertexPosition(a,na),s.getVertexPosition(c,ia),s.getVertexPosition(l,sa);let h=Sg(s,e,t,n,na,ia,sa,tf);if(h){let u=new C;zi.getBarycoord(tf,na,ia,sa,u),i&&(h.uv=zi.getInterpolatedAttribute(i,a,c,l,u,new ve)),r&&(h.uv1=zi.getInterpolatedAttribute(r,a,c,l,u,new ve)),o&&(h.normal=zi.getInterpolatedAttribute(o,a,c,l,u,new C),h.normal.dot(n.direction)>0&&h.normal.multiplyScalar(-1));let d={a,b:c,c:l,normal:new C,materialIndex:0};zi.getNormal(na,ia,sa,d.normal),h.face=d,h.barycoord=u}return h}var Yt=class s extends wt{constructor(e=1,t=1,n=1,i=1,r=1,o=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:n,widthSegments:i,heightSegments:r,depthSegments:o};let a=this;i=Math.floor(i),r=Math.floor(r),o=Math.floor(o);let c=[],l=[],h=[],u=[],d=0,f=0;g("z","y","x",-1,-1,n,t,e,o,r,0),g("z","y","x",1,-1,n,t,-e,o,r,1),g("x","z","y",1,1,e,n,t,i,o,2),g("x","z","y",1,-1,e,n,-t,i,o,3),g("x","y","z",1,-1,e,t,n,i,r,4),g("x","y","z",-1,-1,e,t,-n,i,r,5),this.setIndex(c),this.setAttribute("position",new Mt(l,3)),this.setAttribute("normal",new Mt(h,3)),this.setAttribute("uv",new Mt(u,2));function g(_,y,m,w,A,M,L,P,D,B,R){let T=M/D,F=L/B,$=M/2,W=L/2,X=P/2,J=D+1,Z=B+1,ue=0,Y=0,K=new C;for(let ne=0;ne<Z;ne++){let de=ne*F-W;for(let we=0;we<J;we++){let He=we*T-$;K[_]=He*w,K[y]=de*A,K[m]=X,l.push(K.x,K.y,K.z),K[_]=0,K[y]=0,K[m]=P>0?1:-1,h.push(K.x,K.y,K.z),u.push(we/D),u.push(1-ne/B),ue+=1}}for(let ne=0;ne<B;ne++)for(let de=0;de<D;de++){let we=d+de+J*ne,He=d+de+J*(ne+1),q=d+(de+1)+J*(ne+1),ae=d+(de+1)+J*ne;c.push(we,He,ae),c.push(He,q,ae),Y+=6}a.addGroup(f,Y,R),f+=Y,d+=ue}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}};function pr(s){let e={};for(let t in s){e[t]={};for(let n in s[t]){let i=s[t][n];i&&(i.isColor||i.isMatrix3||i.isMatrix4||i.isVector2||i.isVector3||i.isVector4||i.isTexture||i.isQuaternion)?i.isRenderTargetTexture?(console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][n]=null):e[t][n]=i.clone():Array.isArray(i)?e[t][n]=i.slice():e[t][n]=i}}return e}function an(s){let e={};for(let t=0;t<s.length;t++){let n=pr(s[t]);for(let i in n)e[i]=n[i]}return e}function Eg(s){let e=[];for(let t=0;t<s.length;t++)e.push(s[t].clone());return e}function gp(s){let e=s.getRenderTarget();return e===null?s.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:ft.workingColorSpace}var su={clone:pr,merge:an},wg=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Tg=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,wn=class extends un{static get type(){return"ShaderMaterial"}constructor(e){super(),this.isShaderMaterial=!0,this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=wg,this.fragmentShader=Tg,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=pr(e.uniforms),this.uniformsGroups=Eg(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let i in this.uniforms){let o=this.uniforms[i].value;o&&o.isTexture?t.uniforms[i]={type:"t",value:o.toJSON(e).uuid}:o&&o.isColor?t.uniforms[i]={type:"c",value:o.getHex()}:o&&o.isVector2?t.uniforms[i]={type:"v2",value:o.toArray()}:o&&o.isVector3?t.uniforms[i]={type:"v3",value:o.toArray()}:o&&o.isVector4?t.uniforms[i]={type:"v4",value:o.toArray()}:o&&o.isMatrix3?t.uniforms[i]={type:"m3",value:o.toArray()}:o&&o.isMatrix4?t.uniforms[i]={type:"m4",value:o.toArray()}:t.uniforms[i]={value:o}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let n={};for(let i in this.extensions)this.extensions[i]===!0&&(n[i]=!0);return Object.keys(n).length>0&&(t.extensions=n),t}},Na=class extends Lt{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Ye,this.projectionMatrix=new Ye,this.projectionMatrixInverse=new Ye,this.coordinateSystem=pi}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorldInverse.copy(this.matrixWorld).invert()}updateWorldMatrix(e,t){super.updateWorldMatrix(e,t),this.matrixWorldInverse.copy(this.matrixWorld).invert()}clone(){return new this.constructor().copy(this)}},Bi=new C,nf=new ve,sf=new ve,zt=class extends Na{constructor(e=50,t=1,n=.1,i=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=n,this.far=i,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=fr*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(co*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return fr*2*Math.atan(Math.tan(co*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){Bi.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(Bi.x,Bi.y).multiplyScalar(-e/Bi.z),Bi.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Bi.x,Bi.y).multiplyScalar(-e/Bi.z)}getViewSize(e,t){return this.getViewBounds(e,nf,sf),t.subVectors(sf,nf)}setViewOffset(e,t,n,i,r,o){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=i,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(co*.5*this.fov)/this.zoom,n=2*t,i=this.aspect*n,r=-.5*i,o=this.view;if(this.view!==null&&this.view.enabled){let c=o.fullWidth,l=o.fullHeight;r+=o.offsetX*i/c,t-=o.offsetY*n/l,i*=o.width/c,n*=o.height/l}let a=this.filmOffset;a!==0&&(r+=e*a/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+i,t,t-n,e,this.far,this.coordinateSystem),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}},$s=-90,Xs=1,xo=class extends Lt{constructor(e,t,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let i=new zt($s,Xs,e,t);i.layers=this.layers,this.add(i);let r=new zt($s,Xs,e,t);r.layers=this.layers,this.add(r);let o=new zt($s,Xs,e,t);o.layers=this.layers,this.add(o);let a=new zt($s,Xs,e,t);a.layers=this.layers,this.add(a);let c=new zt($s,Xs,e,t);c.layers=this.layers,this.add(c);let l=new zt($s,Xs,e,t);l.layers=this.layers,this.add(l)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[n,i,r,o,a,c]=t;for(let l of t)this.remove(l);if(e===pi)n.up.set(0,1,0),n.lookAt(1,0,0),i.up.set(0,1,0),i.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),o.up.set(0,0,1),o.lookAt(0,-1,0),a.up.set(0,1,0),a.lookAt(0,0,1),c.up.set(0,1,0),c.lookAt(0,0,-1);else if(e===Ca)n.up.set(0,-1,0),n.lookAt(-1,0,0),i.up.set(0,-1,0),i.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),o.up.set(0,0,-1),o.lookAt(0,-1,0),a.up.set(0,-1,0),a.lookAt(0,0,1),c.up.set(0,-1,0),c.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(let l of t)this.add(l),l.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:i}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[r,o,a,c,l,h]=this.children,u=e.getRenderTarget(),d=e.getActiveCubeFace(),f=e.getActiveMipmapLevel(),g=e.xr.enabled;e.xr.enabled=!1;let _=n.texture.generateMipmaps;n.texture.generateMipmaps=!1,e.setRenderTarget(n,0,i),e.render(t,r),e.setRenderTarget(n,1,i),e.render(t,o),e.setRenderTarget(n,2,i),e.render(t,a),e.setRenderTarget(n,3,i),e.render(t,c),e.setRenderTarget(n,4,i),e.render(t,l),n.texture.generateMipmaps=_,e.setRenderTarget(n,5,i),e.render(t,h),e.setRenderTarget(u,d,f),e.xr.enabled=g,n.texture.needsPMREMUpdate=!0}},Ua=class extends qt{constructor(e,t,n,i,r,o,a,c,l,h){e=e!==void 0?e:[],t=t!==void 0?t:ar,super(e,t,n,i,r,o,a,c,l,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},vo=class extends vi{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let n={width:e,height:e,depth:1},i=[n,n,n,n,n,n];this.texture=new Ua(i,t.mapping,t.wrapS,t.wrapT,t.magFilter,t.minFilter,t.format,t.type,t.anisotropy,t.colorSpace),this.texture.isRenderTargetTexture=!0,this.texture.generateMipmaps=t.generateMipmaps!==void 0?t.generateMipmaps:!1,this.texture.minFilter=t.minFilter!==void 0?t.minFilter:hn}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},i=new Yt(5,5,5),r=new wn({name:"CubemapFromEquirect",uniforms:pr(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:en,blending:Vi});r.uniforms.tEquirect.value=t;let o=new ht(i,r),a=t.minFilter;return t.minFilter===Xn&&(t.minFilter=hn),new xo(1,10,this).update(e,o),t.minFilter=a,o.geometry.dispose(),o.material.dispose(),this}clear(e,t,n,i){let r=e.getRenderTarget();for(let o=0;o<6;o++)e.setRenderTarget(this,o),e.clear(t,n,i);e.setRenderTarget(r)}},ll=new C,Ag=new C,Rg=new Je,di=class{constructor(e=new C(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,i){return this.normal.set(e,t,n),this.constant=i,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){let i=ll.subVectors(n,t).cross(Ag.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(i,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t){let n=e.delta(ll),i=this.normal.dot(n);if(i===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let r=-(e.start.dot(this.normal)+this.constant)/i;return r<0||r>1?null:t.copy(e.start).addScaledVector(n,r)}intersectsLine(e){let t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let n=t||Rg.getNormalMatrix(e),i=this.coplanarPoint(ll).applyMatrix4(e),r=this.normal.applyMatrix3(n).normalize();return this.constant=-i.dot(r),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}},us=new yn,ca=new C,_o=class{constructor(e=new di,t=new di,n=new di,i=new di,r=new di,o=new di){this.planes=[e,t,n,i,r,o]}set(e,t,n,i,r,o){let a=this.planes;return a[0].copy(e),a[1].copy(t),a[2].copy(n),a[3].copy(i),a[4].copy(r),a[5].copy(o),this}copy(e){let t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=pi){let n=this.planes,i=e.elements,r=i[0],o=i[1],a=i[2],c=i[3],l=i[4],h=i[5],u=i[6],d=i[7],f=i[8],g=i[9],_=i[10],y=i[11],m=i[12],w=i[13],A=i[14],M=i[15];if(n[0].setComponents(c-r,d-l,y-f,M-m).normalize(),n[1].setComponents(c+r,d+l,y+f,M+m).normalize(),n[2].setComponents(c+o,d+h,y+g,M+w).normalize(),n[3].setComponents(c-o,d-h,y-g,M-w).normalize(),n[4].setComponents(c-a,d-u,y-_,M-A).normalize(),t===pi)n[5].setComponents(c+a,d+u,y+_,M+A).normalize();else if(t===Ca)n[5].setComponents(a,u,_,A).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),us.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),us.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(us)}intersectsSprite(e){return us.center.set(0,0,0),us.radius=.7071067811865476,us.applyMatrix4(e.matrixWorld),this.intersectsSphere(us)}intersectsSphere(e){let t=this.planes,n=e.center,i=-e.radius;for(let r=0;r<6;r++)if(t[r].distanceToPoint(n)<i)return!1;return!0}intersectsBox(e){let t=this.planes;for(let n=0;n<6;n++){let i=t[n];if(ca.x=i.normal.x>0?e.max.x:e.min.x,ca.y=i.normal.y>0?e.max.y:e.min.y,ca.z=i.normal.z>0?e.max.z:e.min.z,i.distanceToPoint(ca)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}};function yp(){let s=null,e=!1,t=null,n=null;function i(r,o){t(r,o),n=s.requestAnimationFrame(i)}return{start:function(){e!==!0&&t!==null&&(n=s.requestAnimationFrame(i),e=!0)},stop:function(){s.cancelAnimationFrame(n),e=!1},setAnimationLoop:function(r){t=r},setContext:function(r){s=r}}}function Cg(s){let e=new WeakMap;function t(a,c){let l=a.array,h=a.usage,u=l.byteLength,d=s.createBuffer();s.bindBuffer(c,d),s.bufferData(c,l,h),a.onUploadCallback();let f;if(l instanceof Float32Array)f=s.FLOAT;else if(l instanceof Uint16Array)a.isFloat16BufferAttribute?f=s.HALF_FLOAT:f=s.UNSIGNED_SHORT;else if(l instanceof Int16Array)f=s.SHORT;else if(l instanceof Uint32Array)f=s.UNSIGNED_INT;else if(l instanceof Int32Array)f=s.INT;else if(l instanceof Int8Array)f=s.BYTE;else if(l instanceof Uint8Array)f=s.UNSIGNED_BYTE;else if(l instanceof Uint8ClampedArray)f=s.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+l);return{buffer:d,type:f,bytesPerElement:l.BYTES_PER_ELEMENT,version:a.version,size:u}}function n(a,c,l){let h=c.array,u=c.updateRanges;if(s.bindBuffer(l,a),u.length===0)s.bufferSubData(l,0,h);else{u.sort((f,g)=>f.start-g.start);let d=0;for(let f=1;f<u.length;f++){let g=u[d],_=u[f];_.start<=g.start+g.count+1?g.count=Math.max(g.count,_.start+_.count-g.start):(++d,u[d]=_)}u.length=d+1;for(let f=0,g=u.length;f<g;f++){let _=u[f];s.bufferSubData(l,_.start*h.BYTES_PER_ELEMENT,h,_.start,_.count)}c.clearUpdateRanges()}c.onUploadCallback()}function i(a){return a.isInterleavedBufferAttribute&&(a=a.data),e.get(a)}function r(a){a.isInterleavedBufferAttribute&&(a=a.data);let c=e.get(a);c&&(s.deleteBuffer(c.buffer),e.delete(a))}function o(a,c){if(a.isInterleavedBufferAttribute&&(a=a.data),a.isGLBufferAttribute){let h=e.get(a);(!h||h.version<a.version)&&e.set(a,{buffer:a.buffer,type:a.type,bytesPerElement:a.elementSize,version:a.version});return}let l=e.get(a);if(l===void 0)e.set(a,t(a,c));else if(l.version<a.version){if(l.size!==a.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");n(l.buffer,a,c),l.version=a.version}}return{get:i,remove:r,update:o}}var _i=class s extends wt{constructor(e=1,t=1,n=1,i=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:n,heightSegments:i};let r=e/2,o=t/2,a=Math.floor(n),c=Math.floor(i),l=a+1,h=c+1,u=e/a,d=t/c,f=[],g=[],_=[],y=[];for(let m=0;m<h;m++){let w=m*d-o;for(let A=0;A<l;A++){let M=A*u-r;g.push(M,-w,0),_.push(0,0,1),y.push(A/a),y.push(1-m/c)}}for(let m=0;m<c;m++)for(let w=0;w<a;w++){let A=w+l*m,M=w+l*(m+1),L=w+1+l*(m+1),P=w+1+l*m;f.push(A,M,P),f.push(M,L,P)}this.setIndex(f),this.setAttribute("position",new Mt(g,3)),this.setAttribute("normal",new Mt(_,3)),this.setAttribute("uv",new Mt(y,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.width,e.height,e.widthSegments,e.heightSegments)}},Ig=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,Pg=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,Lg=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Dg=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Ng=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,Ug=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,Og=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,Fg=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Bg=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif`,kg=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,zg=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,Hg=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,Vg=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,Gg=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,Wg=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,$g=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,Xg=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,qg=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,Yg=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,Kg=`#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,jg=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,Zg=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`,Jg=`#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif`,Qg=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,ey=`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,ty=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,ny=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,iy=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,sy=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,ry=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,oy="gl_FragColor = linearToOutputTexel( gl_FragColor );",ay=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,cy=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,ly=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`,hy=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,uy=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,dy=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,fy=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,py=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,my=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,gy=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,yy=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,xy=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,vy=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,_y=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,My=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,by=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,Sy=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Ey=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,wy=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,Ty=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,Ay=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,Ry=`struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,Cy=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,Iy=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Py=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Ly=`#if defined( USE_LOGDEPTHBUF )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,Dy=`#if defined( USE_LOGDEPTHBUF )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Ny=`#ifdef USE_LOGDEPTHBUF
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Uy=`#ifdef USE_LOGDEPTHBUF
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,Oy=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Fy=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,By=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,ky=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,zy=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,Hy=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,Vy=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,Gy=`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,Wy=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,$y=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,Xy=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,qy=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,Yy=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,Ky=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,jy=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Zy=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,Jy=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,Qy=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,ex=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,tx=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,nx=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,ix=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,sx=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,rx=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,ox=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,ax=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,cx=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,lx=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,hx=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,ux=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		return step( compare, unpackRGBAToDepth( texture2D( depths, uv ) ) );
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow (sampler2D shadow, vec2 uv, float compare ){
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		float hard_shadow = step( compare , distribution.x );
		if (hard_shadow != 1.0 ) {
			float distance = compare - distribution.x ;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		
		float lightToPositionLength = length( lightToPosition );
		if ( lightToPositionLength - shadowCameraFar <= 0.0 && lightToPositionLength - shadowCameraNear >= 0.0 ) {
			float dp = ( lightToPositionLength - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
			#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
				shadow = (
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
				) * ( 1.0 / 9.0 );
			#else
				shadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
			#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
#endif`,dx=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,fx=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,px=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,mx=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,gx=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,yx=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,xx=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,vx=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,_x=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Mx=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,bx=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,Sx=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,Ex=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
		
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
		
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		
		#else
		
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,wx=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Tx=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Ax=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,Rx=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,Cx=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,Ix=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Px=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Lx=`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Dx=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Nx=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Ux=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,Ox=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	float fragCoordZ = 0.5 * vHighPrecisionZW[0] / vHighPrecisionZW[1] + 0.5;
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,Fx=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,Bx=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,kx=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,zx=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Hx=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Vx=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Gx=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,Wx=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,$x=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Xx=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,qx=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,Yx=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Kx=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,jx=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,Zx=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Jx=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Qx=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,ev=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,tv=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,nv=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,iv=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,sv=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,rv=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,ov=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,av=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,cv=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,nt={alphahash_fragment:Ig,alphahash_pars_fragment:Pg,alphamap_fragment:Lg,alphamap_pars_fragment:Dg,alphatest_fragment:Ng,alphatest_pars_fragment:Ug,aomap_fragment:Og,aomap_pars_fragment:Fg,batching_pars_vertex:Bg,batching_vertex:kg,begin_vertex:zg,beginnormal_vertex:Hg,bsdfs:Vg,iridescence_fragment:Gg,bumpmap_pars_fragment:Wg,clipping_planes_fragment:$g,clipping_planes_pars_fragment:Xg,clipping_planes_pars_vertex:qg,clipping_planes_vertex:Yg,color_fragment:Kg,color_pars_fragment:jg,color_pars_vertex:Zg,color_vertex:Jg,common:Qg,cube_uv_reflection_fragment:ey,defaultnormal_vertex:ty,displacementmap_pars_vertex:ny,displacementmap_vertex:iy,emissivemap_fragment:sy,emissivemap_pars_fragment:ry,colorspace_fragment:oy,colorspace_pars_fragment:ay,envmap_fragment:cy,envmap_common_pars_fragment:ly,envmap_pars_fragment:hy,envmap_pars_vertex:uy,envmap_physical_pars_fragment:by,envmap_vertex:dy,fog_vertex:fy,fog_pars_vertex:py,fog_fragment:my,fog_pars_fragment:gy,gradientmap_pars_fragment:yy,lightmap_pars_fragment:xy,lights_lambert_fragment:vy,lights_lambert_pars_fragment:_y,lights_pars_begin:My,lights_toon_fragment:Sy,lights_toon_pars_fragment:Ey,lights_phong_fragment:wy,lights_phong_pars_fragment:Ty,lights_physical_fragment:Ay,lights_physical_pars_fragment:Ry,lights_fragment_begin:Cy,lights_fragment_maps:Iy,lights_fragment_end:Py,logdepthbuf_fragment:Ly,logdepthbuf_pars_fragment:Dy,logdepthbuf_pars_vertex:Ny,logdepthbuf_vertex:Uy,map_fragment:Oy,map_pars_fragment:Fy,map_particle_fragment:By,map_particle_pars_fragment:ky,metalnessmap_fragment:zy,metalnessmap_pars_fragment:Hy,morphinstance_vertex:Vy,morphcolor_vertex:Gy,morphnormal_vertex:Wy,morphtarget_pars_vertex:$y,morphtarget_vertex:Xy,normal_fragment_begin:qy,normal_fragment_maps:Yy,normal_pars_fragment:Ky,normal_pars_vertex:jy,normal_vertex:Zy,normalmap_pars_fragment:Jy,clearcoat_normal_fragment_begin:Qy,clearcoat_normal_fragment_maps:ex,clearcoat_pars_fragment:tx,iridescence_pars_fragment:nx,opaque_fragment:ix,packing:sx,premultiplied_alpha_fragment:rx,project_vertex:ox,dithering_fragment:ax,dithering_pars_fragment:cx,roughnessmap_fragment:lx,roughnessmap_pars_fragment:hx,shadowmap_pars_fragment:ux,shadowmap_pars_vertex:dx,shadowmap_vertex:fx,shadowmask_pars_fragment:px,skinbase_vertex:mx,skinning_pars_vertex:gx,skinning_vertex:yx,skinnormal_vertex:xx,specularmap_fragment:vx,specularmap_pars_fragment:_x,tonemapping_fragment:Mx,tonemapping_pars_fragment:bx,transmission_fragment:Sx,transmission_pars_fragment:Ex,uv_pars_fragment:wx,uv_pars_vertex:Tx,uv_vertex:Ax,worldpos_vertex:Rx,background_vert:Cx,background_frag:Ix,backgroundCube_vert:Px,backgroundCube_frag:Lx,cube_vert:Dx,cube_frag:Nx,depth_vert:Ux,depth_frag:Ox,distanceRGBA_vert:Fx,distanceRGBA_frag:Bx,equirect_vert:kx,equirect_frag:zx,linedashed_vert:Hx,linedashed_frag:Vx,meshbasic_vert:Gx,meshbasic_frag:Wx,meshlambert_vert:$x,meshlambert_frag:Xx,meshmatcap_vert:qx,meshmatcap_frag:Yx,meshnormal_vert:Kx,meshnormal_frag:jx,meshphong_vert:Zx,meshphong_frag:Jx,meshphysical_vert:Qx,meshphysical_frag:ev,meshtoon_vert:tv,meshtoon_frag:nv,points_vert:iv,points_frag:sv,shadow_vert:rv,shadow_frag:ov,sprite_vert:av,sprite_frag:cv},ge={common:{diffuse:{value:new Fe(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Je},alphaMap:{value:null},alphaMapTransform:{value:new Je},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Je}},envmap:{envMap:{value:null},envMapRotation:{value:new Je},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Je}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Je}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Je},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Je},normalScale:{value:new ve(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Je},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Je}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Je}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Je}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Fe(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:new Fe(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Je},alphaTest:{value:0},uvTransform:{value:new Je}},sprite:{diffuse:{value:new Fe(16777215)},opacity:{value:1},center:{value:new ve(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Je},alphaMap:{value:null},alphaMapTransform:{value:new Je},alphaTest:{value:0}}},$n={basic:{uniforms:an([ge.common,ge.specularmap,ge.envmap,ge.aomap,ge.lightmap,ge.fog]),vertexShader:nt.meshbasic_vert,fragmentShader:nt.meshbasic_frag},lambert:{uniforms:an([ge.common,ge.specularmap,ge.envmap,ge.aomap,ge.lightmap,ge.emissivemap,ge.bumpmap,ge.normalmap,ge.displacementmap,ge.fog,ge.lights,{emissive:{value:new Fe(0)}}]),vertexShader:nt.meshlambert_vert,fragmentShader:nt.meshlambert_frag},phong:{uniforms:an([ge.common,ge.specularmap,ge.envmap,ge.aomap,ge.lightmap,ge.emissivemap,ge.bumpmap,ge.normalmap,ge.displacementmap,ge.fog,ge.lights,{emissive:{value:new Fe(0)},specular:{value:new Fe(1118481)},shininess:{value:30}}]),vertexShader:nt.meshphong_vert,fragmentShader:nt.meshphong_frag},standard:{uniforms:an([ge.common,ge.envmap,ge.aomap,ge.lightmap,ge.emissivemap,ge.bumpmap,ge.normalmap,ge.displacementmap,ge.roughnessmap,ge.metalnessmap,ge.fog,ge.lights,{emissive:{value:new Fe(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:nt.meshphysical_vert,fragmentShader:nt.meshphysical_frag},toon:{uniforms:an([ge.common,ge.aomap,ge.lightmap,ge.emissivemap,ge.bumpmap,ge.normalmap,ge.displacementmap,ge.gradientmap,ge.fog,ge.lights,{emissive:{value:new Fe(0)}}]),vertexShader:nt.meshtoon_vert,fragmentShader:nt.meshtoon_frag},matcap:{uniforms:an([ge.common,ge.bumpmap,ge.normalmap,ge.displacementmap,ge.fog,{matcap:{value:null}}]),vertexShader:nt.meshmatcap_vert,fragmentShader:nt.meshmatcap_frag},points:{uniforms:an([ge.points,ge.fog]),vertexShader:nt.points_vert,fragmentShader:nt.points_frag},dashed:{uniforms:an([ge.common,ge.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:nt.linedashed_vert,fragmentShader:nt.linedashed_frag},depth:{uniforms:an([ge.common,ge.displacementmap]),vertexShader:nt.depth_vert,fragmentShader:nt.depth_frag},normal:{uniforms:an([ge.common,ge.bumpmap,ge.normalmap,ge.displacementmap,{opacity:{value:1}}]),vertexShader:nt.meshnormal_vert,fragmentShader:nt.meshnormal_frag},sprite:{uniforms:an([ge.sprite,ge.fog]),vertexShader:nt.sprite_vert,fragmentShader:nt.sprite_frag},background:{uniforms:{uvTransform:{value:new Je},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:nt.background_vert,fragmentShader:nt.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Je}},vertexShader:nt.backgroundCube_vert,fragmentShader:nt.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:nt.cube_vert,fragmentShader:nt.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:nt.equirect_vert,fragmentShader:nt.equirect_frag},distanceRGBA:{uniforms:an([ge.common,ge.displacementmap,{referencePosition:{value:new C},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:nt.distanceRGBA_vert,fragmentShader:nt.distanceRGBA_frag},shadow:{uniforms:an([ge.lights,ge.fog,{color:{value:new Fe(0)},opacity:{value:1}}]),vertexShader:nt.shadow_vert,fragmentShader:nt.shadow_frag}};$n.physical={uniforms:an([$n.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Je},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Je},clearcoatNormalScale:{value:new ve(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Je},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Je},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Je},sheen:{value:0},sheenColor:{value:new Fe(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Je},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Je},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Je},transmissionSamplerSize:{value:new ve},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Je},attenuationDistance:{value:0},attenuationColor:{value:new Fe(0)},specularColor:{value:new Fe(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Je},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Je},anisotropyVector:{value:new ve},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Je}}]),vertexShader:nt.meshphysical_vert,fragmentShader:nt.meshphysical_frag};var la={r:0,b:0,g:0},ds=new Kn,lv=new Ye;function hv(s,e,t,n,i,r,o){let a=new Fe(0),c=r===!0?0:1,l,h,u=null,d=0,f=null;function g(w){let A=w.isScene===!0?w.background:null;return A&&A.isTexture&&(A=(w.backgroundBlurriness>0?t:e).get(A)),A}function _(w){let A=!1,M=g(w);M===null?m(a,c):M&&M.isColor&&(m(M,1),A=!0);let L=s.xr.getEnvironmentBlendMode();L==="additive"?n.buffers.color.setClear(0,0,0,1,o):L==="alpha-blend"&&n.buffers.color.setClear(0,0,0,0,o),(s.autoClear||A)&&(n.buffers.depth.setTest(!0),n.buffers.depth.setMask(!0),n.buffers.color.setMask(!0),s.clear(s.autoClearColor,s.autoClearDepth,s.autoClearStencil))}function y(w,A){let M=g(A);M&&(M.isCubeTexture||M.mapping===ac)?(h===void 0&&(h=new ht(new Yt(1,1,1),new wn({name:"BackgroundCubeMaterial",uniforms:pr($n.backgroundCube.uniforms),vertexShader:$n.backgroundCube.vertexShader,fragmentShader:$n.backgroundCube.fragmentShader,side:en,depthTest:!1,depthWrite:!1,fog:!1})),h.geometry.deleteAttribute("normal"),h.geometry.deleteAttribute("uv"),h.onBeforeRender=function(L,P,D){this.matrixWorld.copyPosition(D.matrixWorld)},Object.defineProperty(h.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),i.update(h)),ds.copy(A.backgroundRotation),ds.x*=-1,ds.y*=-1,ds.z*=-1,M.isCubeTexture&&M.isRenderTargetTexture===!1&&(ds.y*=-1,ds.z*=-1),h.material.uniforms.envMap.value=M,h.material.uniforms.flipEnvMap.value=M.isCubeTexture&&M.isRenderTargetTexture===!1?-1:1,h.material.uniforms.backgroundBlurriness.value=A.backgroundBlurriness,h.material.uniforms.backgroundIntensity.value=A.backgroundIntensity,h.material.uniforms.backgroundRotation.value.setFromMatrix4(lv.makeRotationFromEuler(ds)),h.material.toneMapped=ft.getTransfer(M.colorSpace)!==St,(u!==M||d!==M.version||f!==s.toneMapping)&&(h.material.needsUpdate=!0,u=M,d=M.version,f=s.toneMapping),h.layers.enableAll(),w.unshift(h,h.geometry,h.material,0,0,null)):M&&M.isTexture&&(l===void 0&&(l=new ht(new _i(2,2),new wn({name:"BackgroundMaterial",uniforms:pr($n.background.uniforms),vertexShader:$n.background.vertexShader,fragmentShader:$n.background.fragmentShader,side:Yn,depthTest:!1,depthWrite:!1,fog:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),i.update(l)),l.material.uniforms.t2D.value=M,l.material.uniforms.backgroundIntensity.value=A.backgroundIntensity,l.material.toneMapped=ft.getTransfer(M.colorSpace)!==St,M.matrixAutoUpdate===!0&&M.updateMatrix(),l.material.uniforms.uvTransform.value.copy(M.matrix),(u!==M||d!==M.version||f!==s.toneMapping)&&(l.material.needsUpdate=!0,u=M,d=M.version,f=s.toneMapping),l.layers.enableAll(),w.unshift(l,l.geometry,l.material,0,0,null))}function m(w,A){w.getRGB(la,gp(s)),n.buffers.color.setClear(la.r,la.g,la.b,A,o)}return{getClearColor:function(){return a},setClearColor:function(w,A=1){a.set(w),c=A,m(a,c)},getClearAlpha:function(){return c},setClearAlpha:function(w){c=w,m(a,c)},render:_,addToRenderList:y}}function uv(s,e){let t=s.getParameter(s.MAX_VERTEX_ATTRIBS),n={},i=d(null),r=i,o=!1;function a(T,F,$,W,X){let J=!1,Z=u(W,$,F);r!==Z&&(r=Z,l(r.object)),J=f(T,W,$,X),J&&g(T,W,$,X),X!==null&&e.update(X,s.ELEMENT_ARRAY_BUFFER),(J||o)&&(o=!1,M(T,F,$,W),X!==null&&s.bindBuffer(s.ELEMENT_ARRAY_BUFFER,e.get(X).buffer))}function c(){return s.createVertexArray()}function l(T){return s.bindVertexArray(T)}function h(T){return s.deleteVertexArray(T)}function u(T,F,$){let W=$.wireframe===!0,X=n[T.id];X===void 0&&(X={},n[T.id]=X);let J=X[F.id];J===void 0&&(J={},X[F.id]=J);let Z=J[W];return Z===void 0&&(Z=d(c()),J[W]=Z),Z}function d(T){let F=[],$=[],W=[];for(let X=0;X<t;X++)F[X]=0,$[X]=0,W[X]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:F,enabledAttributes:$,attributeDivisors:W,object:T,attributes:{},index:null}}function f(T,F,$,W){let X=r.attributes,J=F.attributes,Z=0,ue=$.getAttributes();for(let Y in ue)if(ue[Y].location>=0){let ne=X[Y],de=J[Y];if(de===void 0&&(Y==="instanceMatrix"&&T.instanceMatrix&&(de=T.instanceMatrix),Y==="instanceColor"&&T.instanceColor&&(de=T.instanceColor)),ne===void 0||ne.attribute!==de||de&&ne.data!==de.data)return!0;Z++}return r.attributesNum!==Z||r.index!==W}function g(T,F,$,W){let X={},J=F.attributes,Z=0,ue=$.getAttributes();for(let Y in ue)if(ue[Y].location>=0){let ne=J[Y];ne===void 0&&(Y==="instanceMatrix"&&T.instanceMatrix&&(ne=T.instanceMatrix),Y==="instanceColor"&&T.instanceColor&&(ne=T.instanceColor));let de={};de.attribute=ne,ne&&ne.data&&(de.data=ne.data),X[Y]=de,Z++}r.attributes=X,r.attributesNum=Z,r.index=W}function _(){let T=r.newAttributes;for(let F=0,$=T.length;F<$;F++)T[F]=0}function y(T){m(T,0)}function m(T,F){let $=r.newAttributes,W=r.enabledAttributes,X=r.attributeDivisors;$[T]=1,W[T]===0&&(s.enableVertexAttribArray(T),W[T]=1),X[T]!==F&&(s.vertexAttribDivisor(T,F),X[T]=F)}function w(){let T=r.newAttributes,F=r.enabledAttributes;for(let $=0,W=F.length;$<W;$++)F[$]!==T[$]&&(s.disableVertexAttribArray($),F[$]=0)}function A(T,F,$,W,X,J,Z){Z===!0?s.vertexAttribIPointer(T,F,$,X,J):s.vertexAttribPointer(T,F,$,W,X,J)}function M(T,F,$,W){_();let X=W.attributes,J=$.getAttributes(),Z=F.defaultAttributeValues;for(let ue in J){let Y=J[ue];if(Y.location>=0){let K=X[ue];if(K===void 0&&(ue==="instanceMatrix"&&T.instanceMatrix&&(K=T.instanceMatrix),ue==="instanceColor"&&T.instanceColor&&(K=T.instanceColor)),K!==void 0){let ne=K.normalized,de=K.itemSize,we=e.get(K);if(we===void 0)continue;let He=we.buffer,q=we.type,ae=we.bytesPerElement,Ee=q===s.INT||q===s.UNSIGNED_INT||K.gpuType===Kh;if(K.isInterleavedBufferAttribute){let pe=K.data,Ce=pe.stride,Xe=K.offset;if(pe.isInstancedInterleavedBuffer){for(let Ke=0;Ke<Y.locationSize;Ke++)m(Y.location+Ke,pe.meshPerAttribute);T.isInstancedMesh!==!0&&W._maxInstanceCount===void 0&&(W._maxInstanceCount=pe.meshPerAttribute*pe.count)}else for(let Ke=0;Ke<Y.locationSize;Ke++)y(Y.location+Ke);s.bindBuffer(s.ARRAY_BUFFER,He);for(let Ke=0;Ke<Y.locationSize;Ke++)A(Y.location+Ke,de/Y.locationSize,q,ne,Ce*ae,(Xe+de/Y.locationSize*Ke)*ae,Ee)}else{if(K.isInstancedBufferAttribute){for(let pe=0;pe<Y.locationSize;pe++)m(Y.location+pe,K.meshPerAttribute);T.isInstancedMesh!==!0&&W._maxInstanceCount===void 0&&(W._maxInstanceCount=K.meshPerAttribute*K.count)}else for(let pe=0;pe<Y.locationSize;pe++)y(Y.location+pe);s.bindBuffer(s.ARRAY_BUFFER,He);for(let pe=0;pe<Y.locationSize;pe++)A(Y.location+pe,de/Y.locationSize,q,ne,de*ae,de/Y.locationSize*pe*ae,Ee)}}else if(Z!==void 0){let ne=Z[ue];if(ne!==void 0)switch(ne.length){case 2:s.vertexAttrib2fv(Y.location,ne);break;case 3:s.vertexAttrib3fv(Y.location,ne);break;case 4:s.vertexAttrib4fv(Y.location,ne);break;default:s.vertexAttrib1fv(Y.location,ne)}}}}w()}function L(){B();for(let T in n){let F=n[T];for(let $ in F){let W=F[$];for(let X in W)h(W[X].object),delete W[X];delete F[$]}delete n[T]}}function P(T){if(n[T.id]===void 0)return;let F=n[T.id];for(let $ in F){let W=F[$];for(let X in W)h(W[X].object),delete W[X];delete F[$]}delete n[T.id]}function D(T){for(let F in n){let $=n[F];if($[T.id]===void 0)continue;let W=$[T.id];for(let X in W)h(W[X].object),delete W[X];delete $[T.id]}}function B(){R(),o=!0,r!==i&&(r=i,l(r.object))}function R(){i.geometry=null,i.program=null,i.wireframe=!1}return{setup:a,reset:B,resetDefaultState:R,dispose:L,releaseStatesOfGeometry:P,releaseStatesOfProgram:D,initAttributes:_,enableAttribute:y,disableUnusedAttributes:w}}function dv(s,e,t){let n;function i(l){n=l}function r(l,h){s.drawArrays(n,l,h),t.update(h,n,1)}function o(l,h,u){u!==0&&(s.drawArraysInstanced(n,l,h,u),t.update(h,n,u))}function a(l,h,u){if(u===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,l,0,h,0,u);let f=0;for(let g=0;g<u;g++)f+=h[g];t.update(f,n,1)}function c(l,h,u,d){if(u===0)return;let f=e.get("WEBGL_multi_draw");if(f===null)for(let g=0;g<l.length;g++)o(l[g],h[g],d[g]);else{f.multiDrawArraysInstancedWEBGL(n,l,0,h,0,d,0,u);let g=0;for(let _=0;_<u;_++)g+=h[_]*d[_];t.update(g,n,1)}}this.setMode=i,this.render=r,this.renderInstances=o,this.renderMultiDraw=a,this.renderMultiDrawInstances=c}function fv(s,e,t,n){let i;function r(){if(i!==void 0)return i;if(e.has("EXT_texture_filter_anisotropic")===!0){let D=e.get("EXT_texture_filter_anisotropic");i=s.getParameter(D.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else i=0;return i}function o(D){return!(D!==Sn&&n.convert(D)!==s.getParameter(s.IMPLEMENTATION_COLOR_READ_FORMAT))}function a(D){let B=D===ws&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(D!==yi&&n.convert(D)!==s.getParameter(s.IMPLEMENTATION_COLOR_READ_TYPE)&&D!==On&&!B)}function c(D){if(D==="highp"){if(s.getShaderPrecisionFormat(s.VERTEX_SHADER,s.HIGH_FLOAT).precision>0&&s.getShaderPrecisionFormat(s.FRAGMENT_SHADER,s.HIGH_FLOAT).precision>0)return"highp";D="mediump"}return D==="mediump"&&s.getShaderPrecisionFormat(s.VERTEX_SHADER,s.MEDIUM_FLOAT).precision>0&&s.getShaderPrecisionFormat(s.FRAGMENT_SHADER,s.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let l=t.precision!==void 0?t.precision:"highp",h=c(l);h!==l&&(console.warn("THREE.WebGLRenderer:",l,"not supported, using",h,"instead."),l=h);let u=t.logarithmicDepthBuffer===!0,d=t.reverseDepthBuffer===!0&&e.has("EXT_clip_control"),f=s.getParameter(s.MAX_TEXTURE_IMAGE_UNITS),g=s.getParameter(s.MAX_VERTEX_TEXTURE_IMAGE_UNITS),_=s.getParameter(s.MAX_TEXTURE_SIZE),y=s.getParameter(s.MAX_CUBE_MAP_TEXTURE_SIZE),m=s.getParameter(s.MAX_VERTEX_ATTRIBS),w=s.getParameter(s.MAX_VERTEX_UNIFORM_VECTORS),A=s.getParameter(s.MAX_VARYING_VECTORS),M=s.getParameter(s.MAX_FRAGMENT_UNIFORM_VECTORS),L=g>0,P=s.getParameter(s.MAX_SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:c,textureFormatReadable:o,textureTypeReadable:a,precision:l,logarithmicDepthBuffer:u,reverseDepthBuffer:d,maxTextures:f,maxVertexTextures:g,maxTextureSize:_,maxCubemapSize:y,maxAttributes:m,maxVertexUniforms:w,maxVaryings:A,maxFragmentUniforms:M,vertexTextures:L,maxSamples:P}}function pv(s){let e=this,t=null,n=0,i=!1,r=!1,o=new di,a=new Je,c={value:null,needsUpdate:!1};this.uniform=c,this.numPlanes=0,this.numIntersection=0,this.init=function(u,d){let f=u.length!==0||d||n!==0||i;return i=d,n=u.length,f},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(u,d){t=h(u,d,0)},this.setState=function(u,d,f){let g=u.clippingPlanes,_=u.clipIntersection,y=u.clipShadows,m=s.get(u);if(!i||g===null||g.length===0||r&&!y)r?h(null):l();else{let w=r?0:n,A=w*4,M=m.clippingState||null;c.value=M,M=h(g,d,A,f);for(let L=0;L!==A;++L)M[L]=t[L];m.clippingState=M,this.numIntersection=_?this.numPlanes:0,this.numPlanes+=w}};function l(){c.value!==t&&(c.value=t,c.needsUpdate=n>0),e.numPlanes=n,e.numIntersection=0}function h(u,d,f,g){let _=u!==null?u.length:0,y=null;if(_!==0){if(y=c.value,g!==!0||y===null){let m=f+_*4,w=d.matrixWorldInverse;a.getNormalMatrix(w),(y===null||y.length<m)&&(y=new Float32Array(m));for(let A=0,M=f;A!==_;++A,M+=4)o.copy(u[A]).applyMatrix4(w,a),o.normal.toArray(y,M),y[M+3]=o.constant}c.value=y,c.needsUpdate=!0}return e.numPlanes=_,e.numIntersection=0,y}}function mv(s){let e=new WeakMap;function t(o,a){return a===Nl?o.mapping=ar:a===Ul&&(o.mapping=cr),o}function n(o){if(o&&o.isTexture){let a=o.mapping;if(a===Nl||a===Ul)if(e.has(o)){let c=e.get(o).texture;return t(c,o.mapping)}else{let c=o.image;if(c&&c.height>0){let l=new vo(c.height);return l.fromEquirectangularTexture(s,o),e.set(o,l),o.addEventListener("dispose",i),t(l.texture,o.mapping)}else return null}}return o}function i(o){let a=o.target;a.removeEventListener("dispose",i);let c=e.get(a);c!==void 0&&(e.delete(a),c.dispose())}function r(){e=new WeakMap}return{get:n,dispose:r}}var mr=class extends Na{constructor(e=-1,t=1,n=1,i=-1,r=.1,o=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=i,this.near=r,this.far=o,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,i,r,o){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=i,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,i=(this.top+this.bottom)/2,r=n-e,o=n+e,a=i+t,c=i-t;if(this.view!==null&&this.view.enabled){let l=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=l*this.view.offsetX,o=r+l*this.view.width,a-=h*this.view.offsetY,c=a-h*this.view.height}this.projectionMatrix.makeOrthographic(r,o,a,c,this.near,this.far,this.coordinateSystem),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},nr=4,rf=[.125,.215,.35,.446,.526,.582],gs=20,hl=new mr,of=new Fe,ul=null,dl=0,fl=0,pl=!1,ps=(1+Math.sqrt(5))/2,qs=1/ps,af=[new C(-ps,qs,0),new C(ps,qs,0),new C(-qs,0,ps),new C(qs,0,ps),new C(0,ps,-qs),new C(0,ps,qs),new C(-1,1,-1),new C(1,1,-1),new C(-1,1,1),new C(1,1,1)],gr=class{constructor(e){this._renderer=e,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._lodPlanes=[],this._sizeLods=[],this._sigmas=[],this._blurMaterial=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._compileMaterial(this._blurMaterial)}fromScene(e,t=0,n=.1,i=100){ul=this._renderer.getRenderTarget(),dl=this._renderer.getActiveCubeFace(),fl=this._renderer.getActiveMipmapLevel(),pl=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(256);let r=this._allocateTargets();return r.depthBuffer=!0,this._sceneToCubeUV(e,n,i,r),t>0&&this._blur(r,0,0,t),this._applyPMREM(r),this._cleanup(r),r}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=hf(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=lf(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose()}_setSize(e){this._lodMax=Math.floor(Math.log2(e)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let e=0;e<this._lodPlanes.length;e++)this._lodPlanes[e].dispose()}_cleanup(e){this._renderer.setRenderTarget(ul,dl,fl),this._renderer.xr.enabled=pl,e.scissorTest=!1,ha(e,0,0,e.width,e.height)}_fromTexture(e,t){e.mapping===ar||e.mapping===cr?this._setSize(e.image.length===0?16:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4),ul=this._renderer.getRenderTarget(),dl=this._renderer.getActiveCubeFace(),fl=this._renderer.getActiveMipmapLevel(),pl=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;let n=t||this._allocateTargets();return this._textureToCubeUV(e,n),this._applyPMREM(n),this._cleanup(n),n}_allocateTargets(){let e=3*Math.max(this._cubeSize,112),t=4*this._cubeSize,n={magFilter:hn,minFilter:hn,generateMipmaps:!1,type:ws,format:Sn,colorSpace:nn,depthBuffer:!1},i=cf(e,t,n);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==e||this._pingPongRenderTarget.height!==t){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=cf(e,t,n);let{_lodMax:r}=this;({sizeLods:this._sizeLods,lodPlanes:this._lodPlanes,sigmas:this._sigmas}=gv(r)),this._blurMaterial=yv(r,e,t)}return i}_compileMaterial(e){let t=new ht(this._lodPlanes[0],e);this._renderer.compile(t,hl)}_sceneToCubeUV(e,t,n,i){let a=new zt(90,1,t,n),c=[1,-1,1,1,1,1],l=[1,1,1,-1,-1,-1],h=this._renderer,u=h.autoClear,d=h.toneMapping;h.getClearColor(of),h.toneMapping=Gi,h.autoClear=!1;let f=new jt({name:"PMREM.Background",side:en,depthWrite:!1,depthTest:!1}),g=new ht(new Yt,f),_=!1,y=e.background;y?y.isColor&&(f.color.copy(y),e.background=null,_=!0):(f.color.copy(of),_=!0);for(let m=0;m<6;m++){let w=m%3;w===0?(a.up.set(0,c[m],0),a.lookAt(l[m],0,0)):w===1?(a.up.set(0,0,c[m]),a.lookAt(0,l[m],0)):(a.up.set(0,c[m],0),a.lookAt(0,0,l[m]));let A=this._cubeSize;ha(i,w*A,m>2?A:0,A,A),h.setRenderTarget(i),_&&h.render(g,a),h.render(e,a)}g.geometry.dispose(),g.material.dispose(),h.toneMapping=d,h.autoClear=u,e.background=y}_textureToCubeUV(e,t){let n=this._renderer,i=e.mapping===ar||e.mapping===cr;i?(this._cubemapMaterial===null&&(this._cubemapMaterial=hf()),this._cubemapMaterial.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=lf());let r=i?this._cubemapMaterial:this._equirectMaterial,o=new ht(this._lodPlanes[0],r),a=r.uniforms;a.envMap.value=e;let c=this._cubeSize;ha(t,0,0,3*c,2*c),n.setRenderTarget(t),n.render(o,hl)}_applyPMREM(e){let t=this._renderer,n=t.autoClear;t.autoClear=!1;let i=this._lodPlanes.length;for(let r=1;r<i;r++){let o=Math.sqrt(this._sigmas[r]*this._sigmas[r]-this._sigmas[r-1]*this._sigmas[r-1]),a=af[(i-r-1)%af.length];this._blur(e,r-1,r,o,a)}t.autoClear=n}_blur(e,t,n,i,r){let o=this._pingPongRenderTarget;this._halfBlur(e,o,t,n,i,"latitudinal",r),this._halfBlur(o,e,n,n,i,"longitudinal",r)}_halfBlur(e,t,n,i,r,o,a){let c=this._renderer,l=this._blurMaterial;o!=="latitudinal"&&o!=="longitudinal"&&console.error("blur direction must be either latitudinal or longitudinal!");let h=3,u=new ht(this._lodPlanes[i],l),d=l.uniforms,f=this._sizeLods[n]-1,g=isFinite(r)?Math.PI/(2*f):2*Math.PI/(2*gs-1),_=r/g,y=isFinite(r)?1+Math.floor(h*_):gs;y>gs&&console.warn(`sigmaRadians, ${r}, is too large and will clip, as it requested ${y} samples when the maximum is set to ${gs}`);let m=[],w=0;for(let D=0;D<gs;++D){let B=D/_,R=Math.exp(-B*B/2);m.push(R),D===0?w+=R:D<y&&(w+=2*R)}for(let D=0;D<m.length;D++)m[D]=m[D]/w;d.envMap.value=e.texture,d.samples.value=y,d.weights.value=m,d.latitudinal.value=o==="latitudinal",a&&(d.poleAxis.value=a);let{_lodMax:A}=this;d.dTheta.value=g,d.mipInt.value=A-n;let M=this._sizeLods[i],L=3*M*(i>A-nr?i-A+nr:0),P=4*(this._cubeSize-M);ha(t,L,P,3*M,2*M),c.setRenderTarget(t),c.render(u,hl)}};function gv(s){let e=[],t=[],n=[],i=s,r=s-nr+1+rf.length;for(let o=0;o<r;o++){let a=Math.pow(2,i);t.push(a);let c=1/a;o>s-nr?c=rf[o-s+nr-1]:o===0&&(c=0),n.push(c);let l=1/(a-2),h=-l,u=1+l,d=[h,h,u,h,u,u,h,h,u,u,h,u],f=6,g=6,_=3,y=2,m=1,w=new Float32Array(_*g*f),A=new Float32Array(y*g*f),M=new Float32Array(m*g*f);for(let P=0;P<f;P++){let D=P%3*2/3-1,B=P>2?0:-1,R=[D,B,0,D+2/3,B,0,D+2/3,B+1,0,D,B,0,D+2/3,B+1,0,D,B+1,0];w.set(R,_*g*P),A.set(d,y*g*P);let T=[P,P,P,P,P,P];M.set(T,m*g*P)}let L=new wt;L.setAttribute("position",new Rt(w,_)),L.setAttribute("uv",new Rt(A,y)),L.setAttribute("faceIndex",new Rt(M,m)),e.push(L),i>nr&&i--}return{lodPlanes:e,sizeLods:t,sigmas:n}}function cf(s,e,t){let n=new vi(s,e,t);return n.texture.mapping=ac,n.texture.name="PMREM.cubeUv",n.scissorTest=!0,n}function ha(s,e,t,n,i){s.viewport.set(e,t,n,i),s.scissor.set(e,t,n,i)}function yv(s,e,t){let n=new Float32Array(gs),i=new C(0,1,0);return new wn({name:"SphericalGaussianBlur",defines:{n:gs,CUBEUV_TEXEL_WIDTH:1/e,CUBEUV_TEXEL_HEIGHT:1/t,CUBEUV_MAX_MIP:`${s}.0`},uniforms:{envMap:{value:null},samples:{value:1},weights:{value:n},latitudinal:{value:!1},dTheta:{value:0},mipInt:{value:0},poleAxis:{value:i}},vertexShader:ru(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`,blending:Vi,depthTest:!1,depthWrite:!1})}function lf(){return new wn({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:ru(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,blending:Vi,depthTest:!1,depthWrite:!1})}function hf(){return new wn({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:ru(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:Vi,depthTest:!1,depthWrite:!1})}function ru(){return`

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`}function xv(s){let e=new WeakMap,t=null;function n(a){if(a&&a.isTexture){let c=a.mapping,l=c===Nl||c===Ul,h=c===ar||c===cr;if(l||h){let u=e.get(a),d=u!==void 0?u.texture.pmremVersion:0;if(a.isRenderTargetTexture&&a.pmremVersion!==d)return t===null&&(t=new gr(s)),u=l?t.fromEquirectangular(a,u):t.fromCubemap(a,u),u.texture.pmremVersion=a.pmremVersion,e.set(a,u),u.texture;if(u!==void 0)return u.texture;{let f=a.image;return l&&f&&f.height>0||h&&f&&i(f)?(t===null&&(t=new gr(s)),u=l?t.fromEquirectangular(a):t.fromCubemap(a),u.texture.pmremVersion=a.pmremVersion,e.set(a,u),a.addEventListener("dispose",r),u.texture):null}}}return a}function i(a){let c=0,l=6;for(let h=0;h<l;h++)a[h]!==void 0&&c++;return c===l}function r(a){let c=a.target;c.removeEventListener("dispose",r);let l=e.get(c);l!==void 0&&(e.delete(c),l.dispose())}function o(){e=new WeakMap,t!==null&&(t.dispose(),t=null)}return{get:n,dispose:o}}function vv(s){let e={};function t(n){if(e[n]!==void 0)return e[n];let i;switch(n){case"WEBGL_depth_texture":i=s.getExtension("WEBGL_depth_texture")||s.getExtension("MOZ_WEBGL_depth_texture")||s.getExtension("WEBKIT_WEBGL_depth_texture");break;case"EXT_texture_filter_anisotropic":i=s.getExtension("EXT_texture_filter_anisotropic")||s.getExtension("MOZ_EXT_texture_filter_anisotropic")||s.getExtension("WEBKIT_EXT_texture_filter_anisotropic");break;case"WEBGL_compressed_texture_s3tc":i=s.getExtension("WEBGL_compressed_texture_s3tc")||s.getExtension("MOZ_WEBGL_compressed_texture_s3tc")||s.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");break;case"WEBGL_compressed_texture_pvrtc":i=s.getExtension("WEBGL_compressed_texture_pvrtc")||s.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");break;default:i=s.getExtension(n)}return e[n]=i,i}return{has:function(n){return t(n)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(n){let i=t(n);return i===null&&ro("THREE.WebGLRenderer: "+n+" extension not supported."),i}}}function _v(s,e,t,n){let i={},r=new WeakMap;function o(u){let d=u.target;d.index!==null&&e.remove(d.index);for(let g in d.attributes)e.remove(d.attributes[g]);for(let g in d.morphAttributes){let _=d.morphAttributes[g];for(let y=0,m=_.length;y<m;y++)e.remove(_[y])}d.removeEventListener("dispose",o),delete i[d.id];let f=r.get(d);f&&(e.remove(f),r.delete(d)),n.releaseStatesOfGeometry(d),d.isInstancedBufferGeometry===!0&&delete d._maxInstanceCount,t.memory.geometries--}function a(u,d){return i[d.id]===!0||(d.addEventListener("dispose",o),i[d.id]=!0,t.memory.geometries++),d}function c(u){let d=u.attributes;for(let g in d)e.update(d[g],s.ARRAY_BUFFER);let f=u.morphAttributes;for(let g in f){let _=f[g];for(let y=0,m=_.length;y<m;y++)e.update(_[y],s.ARRAY_BUFFER)}}function l(u){let d=[],f=u.index,g=u.attributes.position,_=0;if(f!==null){let w=f.array;_=f.version;for(let A=0,M=w.length;A<M;A+=3){let L=w[A+0],P=w[A+1],D=w[A+2];d.push(L,P,P,D,D,L)}}else if(g!==void 0){let w=g.array;_=g.version;for(let A=0,M=w.length/3-1;A<M;A+=3){let L=A+0,P=A+1,D=A+2;d.push(L,P,P,D,D,L)}}else return;let y=new(pp(d)?Da:La)(d,1);y.version=_;let m=r.get(u);m&&e.remove(m),r.set(u,y)}function h(u){let d=r.get(u);if(d){let f=u.index;f!==null&&d.version<f.version&&l(u)}else l(u);return r.get(u)}return{get:a,update:c,getWireframeAttribute:h}}function Mv(s,e,t){let n;function i(d){n=d}let r,o;function a(d){r=d.type,o=d.bytesPerElement}function c(d,f){s.drawElements(n,f,r,d*o),t.update(f,n,1)}function l(d,f,g){g!==0&&(s.drawElementsInstanced(n,f,r,d*o,g),t.update(f,n,g))}function h(d,f,g){if(g===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,f,0,r,d,0,g);let y=0;for(let m=0;m<g;m++)y+=f[m];t.update(y,n,1)}function u(d,f,g,_){if(g===0)return;let y=e.get("WEBGL_multi_draw");if(y===null)for(let m=0;m<d.length;m++)l(d[m]/o,f[m],_[m]);else{y.multiDrawElementsInstancedWEBGL(n,f,0,r,d,0,_,0,g);let m=0;for(let w=0;w<g;w++)m+=f[w]*_[w];t.update(m,n,1)}}this.setMode=i,this.setIndex=a,this.render=c,this.renderInstances=l,this.renderMultiDraw=h,this.renderMultiDrawInstances=u}function bv(s){let e={geometries:0,textures:0},t={frame:0,calls:0,triangles:0,points:0,lines:0};function n(r,o,a){switch(t.calls++,o){case s.TRIANGLES:t.triangles+=a*(r/3);break;case s.LINES:t.lines+=a*(r/2);break;case s.LINE_STRIP:t.lines+=a*(r-1);break;case s.LINE_LOOP:t.lines+=a*r;break;case s.POINTS:t.points+=a*r;break;default:console.error("THREE.WebGLInfo: Unknown draw mode:",o);break}}function i(){t.calls=0,t.triangles=0,t.points=0,t.lines=0}return{memory:e,render:t,programs:null,autoReset:!0,reset:i,update:n}}function Sv(s,e,t){let n=new WeakMap,i=new yt;function r(o,a,c){let l=o.morphTargetInfluences,h=a.morphAttributes.position||a.morphAttributes.normal||a.morphAttributes.color,u=h!==void 0?h.length:0,d=n.get(a);if(d===void 0||d.count!==u){let R=function(){D.dispose(),n.delete(a),a.removeEventListener("dispose",R)};d!==void 0&&d.texture.dispose();let f=a.morphAttributes.position!==void 0,g=a.morphAttributes.normal!==void 0,_=a.morphAttributes.color!==void 0,y=a.morphAttributes.position||[],m=a.morphAttributes.normal||[],w=a.morphAttributes.color||[],A=0;f===!0&&(A=1),g===!0&&(A=2),_===!0&&(A=3);let M=a.attributes.position.count*A,L=1;M>e.maxTextureSize&&(L=Math.ceil(M/e.maxTextureSize),M=e.maxTextureSize);let P=new Float32Array(M*L*4*u),D=new Pa(P,M,L,u);D.type=On,D.needsUpdate=!0;let B=A*4;for(let T=0;T<u;T++){let F=y[T],$=m[T],W=w[T],X=M*L*4*T;for(let J=0;J<F.count;J++){let Z=J*B;f===!0&&(i.fromBufferAttribute(F,J),P[X+Z+0]=i.x,P[X+Z+1]=i.y,P[X+Z+2]=i.z,P[X+Z+3]=0),g===!0&&(i.fromBufferAttribute($,J),P[X+Z+4]=i.x,P[X+Z+5]=i.y,P[X+Z+6]=i.z,P[X+Z+7]=0),_===!0&&(i.fromBufferAttribute(W,J),P[X+Z+8]=i.x,P[X+Z+9]=i.y,P[X+Z+10]=i.z,P[X+Z+11]=W.itemSize===4?i.w:1)}}d={count:u,texture:D,size:new ve(M,L)},n.set(a,d),a.addEventListener("dispose",R)}if(o.isInstancedMesh===!0&&o.morphTexture!==null)c.getUniforms().setValue(s,"morphTexture",o.morphTexture,t);else{let f=0;for(let _=0;_<l.length;_++)f+=l[_];let g=a.morphTargetsRelative?1:1-f;c.getUniforms().setValue(s,"morphTargetBaseInfluence",g),c.getUniforms().setValue(s,"morphTargetInfluences",l)}c.getUniforms().setValue(s,"morphTargetsTexture",d.texture,t),c.getUniforms().setValue(s,"morphTargetsTextureSize",d.size)}return{update:r}}function Ev(s,e,t,n){let i=new WeakMap;function r(c){let l=n.render.frame,h=c.geometry,u=e.get(c,h);if(i.get(u)!==l&&(e.update(u),i.set(u,l)),c.isInstancedMesh&&(c.hasEventListener("dispose",a)===!1&&c.addEventListener("dispose",a),i.get(c)!==l&&(t.update(c.instanceMatrix,s.ARRAY_BUFFER),c.instanceColor!==null&&t.update(c.instanceColor,s.ARRAY_BUFFER),i.set(c,l))),c.isSkinnedMesh){let d=c.skeleton;i.get(d)!==l&&(d.update(),i.set(d,l))}return u}function o(){i=new WeakMap}function a(c){let l=c.target;l.removeEventListener("dispose",a),t.remove(l.instanceMatrix),l.instanceColor!==null&&t.remove(l.instanceColor)}return{update:r,dispose:o}}var Oa=class extends qt{constructor(e,t,n,i,r,o,a,c,l,h=ir){if(h!==ir&&h!==hr)throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");n===void 0&&h===ir&&(n=xs),n===void 0&&h===hr&&(n=lr),super(null,i,r,o,a,c,h,n,l),this.isDepthTexture=!0,this.image={width:e,height:t},this.magFilter=a!==void 0?a:tn,this.minFilter=c!==void 0?c:tn,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return this.compareFunction!==null&&(t.compareFunction=this.compareFunction),t}},xp=new qt,uf=new Oa(1,1),vp=new Pa,_p=new uh,Mp=new Ua,df=[],ff=[],pf=new Float32Array(16),mf=new Float32Array(9),gf=new Float32Array(4);function Er(s,e,t){let n=s[0];if(n<=0||n>0)return s;let i=e*t,r=df[i];if(r===void 0&&(r=new Float32Array(i),df[i]=r),e!==0){n.toArray(r,0);for(let o=1,a=0;o!==e;++o)a+=t,s[o].toArray(r,a)}return r}function Ht(s,e){if(s.length!==e.length)return!1;for(let t=0,n=s.length;t<n;t++)if(s[t]!==e[t])return!1;return!0}function Vt(s,e){for(let t=0,n=e.length;t<n;t++)s[t]=e[t]}function uc(s,e){let t=ff[e];t===void 0&&(t=new Int32Array(e),ff[e]=t);for(let n=0;n!==e;++n)t[n]=s.allocateTextureUnit();return t}function wv(s,e){let t=this.cache;t[0]!==e&&(s.uniform1f(this.addr,e),t[0]=e)}function Tv(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(s.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Ht(t,e))return;s.uniform2fv(this.addr,e),Vt(t,e)}}function Av(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(s.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)(t[0]!==e.r||t[1]!==e.g||t[2]!==e.b)&&(s.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(Ht(t,e))return;s.uniform3fv(this.addr,e),Vt(t,e)}}function Rv(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(s.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Ht(t,e))return;s.uniform4fv(this.addr,e),Vt(t,e)}}function Cv(s,e){let t=this.cache,n=e.elements;if(n===void 0){if(Ht(t,e))return;s.uniformMatrix2fv(this.addr,!1,e),Vt(t,e)}else{if(Ht(t,n))return;gf.set(n),s.uniformMatrix2fv(this.addr,!1,gf),Vt(t,n)}}function Iv(s,e){let t=this.cache,n=e.elements;if(n===void 0){if(Ht(t,e))return;s.uniformMatrix3fv(this.addr,!1,e),Vt(t,e)}else{if(Ht(t,n))return;mf.set(n),s.uniformMatrix3fv(this.addr,!1,mf),Vt(t,n)}}function Pv(s,e){let t=this.cache,n=e.elements;if(n===void 0){if(Ht(t,e))return;s.uniformMatrix4fv(this.addr,!1,e),Vt(t,e)}else{if(Ht(t,n))return;pf.set(n),s.uniformMatrix4fv(this.addr,!1,pf),Vt(t,n)}}function Lv(s,e){let t=this.cache;t[0]!==e&&(s.uniform1i(this.addr,e),t[0]=e)}function Dv(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(s.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Ht(t,e))return;s.uniform2iv(this.addr,e),Vt(t,e)}}function Nv(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(s.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(Ht(t,e))return;s.uniform3iv(this.addr,e),Vt(t,e)}}function Uv(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(s.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Ht(t,e))return;s.uniform4iv(this.addr,e),Vt(t,e)}}function Ov(s,e){let t=this.cache;t[0]!==e&&(s.uniform1ui(this.addr,e),t[0]=e)}function Fv(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(s.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Ht(t,e))return;s.uniform2uiv(this.addr,e),Vt(t,e)}}function Bv(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(s.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(Ht(t,e))return;s.uniform3uiv(this.addr,e),Vt(t,e)}}function kv(s,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(s.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Ht(t,e))return;s.uniform4uiv(this.addr,e),Vt(t,e)}}function zv(s,e,t){let n=this.cache,i=t.allocateTextureUnit();n[0]!==i&&(s.uniform1i(this.addr,i),n[0]=i);let r;this.type===s.SAMPLER_2D_SHADOW?(uf.compareFunction=fp,r=uf):r=xp,t.setTexture2D(e||r,i)}function Hv(s,e,t){let n=this.cache,i=t.allocateTextureUnit();n[0]!==i&&(s.uniform1i(this.addr,i),n[0]=i),t.setTexture3D(e||_p,i)}function Vv(s,e,t){let n=this.cache,i=t.allocateTextureUnit();n[0]!==i&&(s.uniform1i(this.addr,i),n[0]=i),t.setTextureCube(e||Mp,i)}function Gv(s,e,t){let n=this.cache,i=t.allocateTextureUnit();n[0]!==i&&(s.uniform1i(this.addr,i),n[0]=i),t.setTexture2DArray(e||vp,i)}function Wv(s){switch(s){case 5126:return wv;case 35664:return Tv;case 35665:return Av;case 35666:return Rv;case 35674:return Cv;case 35675:return Iv;case 35676:return Pv;case 5124:case 35670:return Lv;case 35667:case 35671:return Dv;case 35668:case 35672:return Nv;case 35669:case 35673:return Uv;case 5125:return Ov;case 36294:return Fv;case 36295:return Bv;case 36296:return kv;case 35678:case 36198:case 36298:case 36306:case 35682:return zv;case 35679:case 36299:case 36307:return Hv;case 35680:case 36300:case 36308:case 36293:return Vv;case 36289:case 36303:case 36311:case 36292:return Gv}}function $v(s,e){s.uniform1fv(this.addr,e)}function Xv(s,e){let t=Er(e,this.size,2);s.uniform2fv(this.addr,t)}function qv(s,e){let t=Er(e,this.size,3);s.uniform3fv(this.addr,t)}function Yv(s,e){let t=Er(e,this.size,4);s.uniform4fv(this.addr,t)}function Kv(s,e){let t=Er(e,this.size,4);s.uniformMatrix2fv(this.addr,!1,t)}function jv(s,e){let t=Er(e,this.size,9);s.uniformMatrix3fv(this.addr,!1,t)}function Zv(s,e){let t=Er(e,this.size,16);s.uniformMatrix4fv(this.addr,!1,t)}function Jv(s,e){s.uniform1iv(this.addr,e)}function Qv(s,e){s.uniform2iv(this.addr,e)}function e_(s,e){s.uniform3iv(this.addr,e)}function t_(s,e){s.uniform4iv(this.addr,e)}function n_(s,e){s.uniform1uiv(this.addr,e)}function i_(s,e){s.uniform2uiv(this.addr,e)}function s_(s,e){s.uniform3uiv(this.addr,e)}function r_(s,e){s.uniform4uiv(this.addr,e)}function o_(s,e,t){let n=this.cache,i=e.length,r=uc(t,i);Ht(n,r)||(s.uniform1iv(this.addr,r),Vt(n,r));for(let o=0;o!==i;++o)t.setTexture2D(e[o]||xp,r[o])}function a_(s,e,t){let n=this.cache,i=e.length,r=uc(t,i);Ht(n,r)||(s.uniform1iv(this.addr,r),Vt(n,r));for(let o=0;o!==i;++o)t.setTexture3D(e[o]||_p,r[o])}function c_(s,e,t){let n=this.cache,i=e.length,r=uc(t,i);Ht(n,r)||(s.uniform1iv(this.addr,r),Vt(n,r));for(let o=0;o!==i;++o)t.setTextureCube(e[o]||Mp,r[o])}function l_(s,e,t){let n=this.cache,i=e.length,r=uc(t,i);Ht(n,r)||(s.uniform1iv(this.addr,r),Vt(n,r));for(let o=0;o!==i;++o)t.setTexture2DArray(e[o]||vp,r[o])}function h_(s){switch(s){case 5126:return $v;case 35664:return Xv;case 35665:return qv;case 35666:return Yv;case 35674:return Kv;case 35675:return jv;case 35676:return Zv;case 5124:case 35670:return Jv;case 35667:case 35671:return Qv;case 35668:case 35672:return e_;case 35669:case 35673:return t_;case 5125:return n_;case 36294:return i_;case 36295:return s_;case 36296:return r_;case 35678:case 36198:case 36298:case 36306:case 35682:return o_;case 35679:case 36299:case 36307:return a_;case 35680:case 36300:case 36308:case 36293:return c_;case 36289:case 36303:case 36311:case 36292:return l_}}var dh=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=Wv(t.type)}},fh=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=h_(t.type)}},ph=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){let i=this.seq;for(let r=0,o=i.length;r!==o;++r){let a=i[r];a.setValue(e,t[a.id],n)}}},ml=/(\w+)(\])?(\[|\.)?/g;function yf(s,e){s.seq.push(e),s.map[e.id]=e}function u_(s,e,t){let n=s.name,i=n.length;for(ml.lastIndex=0;;){let r=ml.exec(n),o=ml.lastIndex,a=r[1],c=r[2]==="]",l=r[3];if(c&&(a=a|0),l===void 0||l==="["&&o+2===i){yf(t,l===void 0?new dh(a,s,e):new fh(a,s,e));break}else{let u=t.map[a];u===void 0&&(u=new ph(a),yf(t,u)),t=u}}}var rr=class{constructor(e,t){this.seq=[],this.map={};let n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let i=0;i<n;++i){let r=e.getActiveUniform(t,i),o=e.getUniformLocation(t,r.name);u_(r,o,this)}}setValue(e,t,n,i){let r=this.map[t];r!==void 0&&r.setValue(e,n,i)}setOptional(e,t,n){let i=t[n];i!==void 0&&this.setValue(e,n,i)}static upload(e,t,n,i){for(let r=0,o=t.length;r!==o;++r){let a=t[r],c=n[a.id];c.needsUpdate!==!1&&a.setValue(e,c.value,i)}}static seqWithValue(e,t){let n=[];for(let i=0,r=e.length;i!==r;++i){let o=e[i];o.id in t&&n.push(o)}return n}};function xf(s,e,t){let n=s.createShader(e);return s.shaderSource(n,t),s.compileShader(n),n}var d_=37297,f_=0;function p_(s,e){let t=s.split(`
`),n=[],i=Math.max(e-6,0),r=Math.min(e+6,t.length);for(let o=i;o<r;o++){let a=o+1;n.push(`${a===e?">":" "} ${a}: ${t[o]}`)}return n.join(`
`)}var vf=new Je;function m_(s){ft._getMatrix(vf,ft.workingColorSpace,s);let e=`mat3( ${vf.elements.map(t=>t.toFixed(4))} )`;switch(ft.getTransfer(s)){case hc:return[e,"LinearTransferOETF"];case St:return[e,"sRGBTransferOETF"];default:return console.warn("THREE.WebGLProgram: Unsupported color space: ",s),[e,"LinearTransferOETF"]}}function _f(s,e,t){let n=s.getShaderParameter(e,s.COMPILE_STATUS),i=s.getShaderInfoLog(e).trim();if(n&&i==="")return"";let r=/ERROR: 0:(\d+)/.exec(i);if(r){let o=parseInt(r[1]);return t.toUpperCase()+`

`+i+`

`+p_(s.getShaderSource(e),o)}else return i}function g_(s,e){let t=m_(e);return[`vec4 ${s}( vec4 value ) {`,`	return ${t[1]}( vec4( value.rgb * ${t[0]}, value.a ) );`,"}"].join(`
`)}function y_(s,e){let t;switch(e){case w0:t="Linear";break;case T0:t="Reinhard";break;case A0:t="Cineon";break;case qh:t="ACESFilmic";break;case C0:t="AgX";break;case I0:t="Neutral";break;case R0:t="Custom";break;default:console.warn("THREE.WebGLProgram: Unsupported toneMapping:",e),t="Linear"}return"vec3 "+s+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}var ua=new C;function x_(){ft.getLuminanceCoefficients(ua);let s=ua.x.toFixed(4),e=ua.y.toFixed(4),t=ua.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${s}, ${e}, ${t} );`,"	return dot( weights, rgb );","}"].join(`
`)}function v_(s){return[s.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",s.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(oo).join(`
`)}function __(s){let e=[];for(let t in s){let n=s[t];n!==!1&&e.push("#define "+t+" "+n)}return e.join(`
`)}function M_(s,e){let t={},n=s.getProgramParameter(e,s.ACTIVE_ATTRIBUTES);for(let i=0;i<n;i++){let r=s.getActiveAttrib(e,i),o=r.name,a=1;r.type===s.FLOAT_MAT2&&(a=2),r.type===s.FLOAT_MAT3&&(a=3),r.type===s.FLOAT_MAT4&&(a=4),t[o]={type:r.type,location:s.getAttribLocation(e,o),locationSize:a}}return t}function oo(s){return s!==""}function Mf(s,e){let t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return s.replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows)}function bf(s,e){return s.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var b_=/^[ \t]*#include +<([\w\d./]+)>/gm;function mh(s){return s.replace(b_,E_)}var S_=new Map;function E_(s,e){let t=nt[e];if(t===void 0){let n=S_.get(e);if(n!==void 0)t=nt[n],console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',e,n);else throw new Error("Can not resolve #include <"+e+">")}return mh(t)}var w_=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function Sf(s){return s.replace(w_,T_)}function T_(s,e,t,n){let i="";for(let r=parseInt(e);r<parseInt(t);r++)i+=n.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return i}function Ef(s){let e=`precision ${s.precision} float;
	precision ${s.precision} int;
	precision ${s.precision} sampler2D;
	precision ${s.precision} samplerCube;
	precision ${s.precision} sampler3D;
	precision ${s.precision} sampler2DArray;
	precision ${s.precision} sampler2DShadow;
	precision ${s.precision} samplerCubeShadow;
	precision ${s.precision} sampler2DArrayShadow;
	precision ${s.precision} isampler2D;
	precision ${s.precision} isampler3D;
	precision ${s.precision} isamplerCube;
	precision ${s.precision} isampler2DArray;
	precision ${s.precision} usampler2D;
	precision ${s.precision} usampler3D;
	precision ${s.precision} usamplerCube;
	precision ${s.precision} usampler2DArray;
	`;return s.precision==="highp"?e+=`
#define HIGH_PRECISION`:s.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:s.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}function A_(s){let e="SHADOWMAP_TYPE_BASIC";return s.shadowMapType===Qf?e="SHADOWMAP_TYPE_PCF":s.shadowMapType===Xh?e="SHADOWMAP_TYPE_PCF_SOFT":s.shadowMapType===ui&&(e="SHADOWMAP_TYPE_VSM"),e}function R_(s){let e="ENVMAP_TYPE_CUBE";if(s.envMap)switch(s.envMapMode){case ar:case cr:e="ENVMAP_TYPE_CUBE";break;case ac:e="ENVMAP_TYPE_CUBE_UV";break}return e}function C_(s){let e="ENVMAP_MODE_REFLECTION";if(s.envMap)switch(s.envMapMode){case cr:e="ENVMAP_MODE_REFRACTION";break}return e}function I_(s){let e="ENVMAP_BLENDING_NONE";if(s.envMap)switch(s.combine){case ep:e="ENVMAP_BLENDING_MULTIPLY";break;case S0:e="ENVMAP_BLENDING_MIX";break;case E0:e="ENVMAP_BLENDING_ADD";break}return e}function P_(s){let e=s.envMapCubeUVHeight;if(e===null)return null;let t=Math.log2(e)-2,n=1/e;return{texelWidth:1/(3*Math.max(Math.pow(2,t),7*16)),texelHeight:n,maxMip:t}}function L_(s,e,t,n){let i=s.getContext(),r=t.defines,o=t.vertexShader,a=t.fragmentShader,c=A_(t),l=R_(t),h=C_(t),u=I_(t),d=P_(t),f=v_(t),g=__(r),_=i.createProgram(),y,m,w=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(y=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,g].filter(oo).join(`
`),y.length>0&&(y+=`
`),m=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,g].filter(oo).join(`
`),m.length>0&&(m+=`
`)):(y=[Ef(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,g,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+h:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+c:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.logarithmicDepthBuffer?"#define USE_LOGDEPTHBUF":"",t.reverseDepthBuffer?"#define USE_REVERSEDEPTHBUF":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(oo).join(`
`),m=[Ef(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,g,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+l:"",t.envMap?"#define "+h:"",t.envMap?"#define "+u:"",d?"#define CUBEUV_TEXEL_WIDTH "+d.texelWidth:"",d?"#define CUBEUV_TEXEL_HEIGHT "+d.texelHeight:"",d?"#define CUBEUV_MAX_MIP "+d.maxMip+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor||t.batchingColor?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+c:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGDEPTHBUF":"",t.reverseDepthBuffer?"#define USE_REVERSEDEPTHBUF":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==Gi?"#define TONE_MAPPING":"",t.toneMapping!==Gi?nt.tonemapping_pars_fragment:"",t.toneMapping!==Gi?y_("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",nt.colorspace_pars_fragment,g_("linearToOutputTexel",t.outputColorSpace),x_(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(oo).join(`
`)),o=mh(o),o=Mf(o,t),o=bf(o,t),a=mh(a),a=Mf(a,t),a=bf(a,t),o=Sf(o),a=Sf(a),t.isRawShaderMaterial!==!0&&(w=`#version 300 es
`,y=[f,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+y,m=["#define varying in",t.glslVersion===Od?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===Od?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+m);let A=w+y+o,M=w+m+a,L=xf(i,i.VERTEX_SHADER,A),P=xf(i,i.FRAGMENT_SHADER,M);i.attachShader(_,L),i.attachShader(_,P),t.index0AttributeName!==void 0?i.bindAttribLocation(_,0,t.index0AttributeName):t.morphTargets===!0&&i.bindAttribLocation(_,0,"position"),i.linkProgram(_);function D(F){if(s.debug.checkShaderErrors){let $=i.getProgramInfoLog(_).trim(),W=i.getShaderInfoLog(L).trim(),X=i.getShaderInfoLog(P).trim(),J=!0,Z=!0;if(i.getProgramParameter(_,i.LINK_STATUS)===!1)if(J=!1,typeof s.debug.onShaderError=="function")s.debug.onShaderError(i,_,L,P);else{let ue=_f(i,L,"vertex"),Y=_f(i,P,"fragment");console.error("THREE.WebGLProgram: Shader Error "+i.getError()+" - VALIDATE_STATUS "+i.getProgramParameter(_,i.VALIDATE_STATUS)+`

Material Name: `+F.name+`
Material Type: `+F.type+`

Program Info Log: `+$+`
`+ue+`
`+Y)}else $!==""?console.warn("THREE.WebGLProgram: Program Info Log:",$):(W===""||X==="")&&(Z=!1);Z&&(F.diagnostics={runnable:J,programLog:$,vertexShader:{log:W,prefix:y},fragmentShader:{log:X,prefix:m}})}i.deleteShader(L),i.deleteShader(P),B=new rr(i,_),R=M_(i,_)}let B;this.getUniforms=function(){return B===void 0&&D(this),B};let R;this.getAttributes=function(){return R===void 0&&D(this),R};let T=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return T===!1&&(T=i.getProgramParameter(_,d_)),T},this.destroy=function(){n.releaseStatesOfProgram(this),i.deleteProgram(_),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=f_++,this.cacheKey=e,this.usedTimes=1,this.program=_,this.vertexShader=L,this.fragmentShader=P,this}var D_=0,gh=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e){let t=e.vertexShader,n=e.fragmentShader,i=this._getShaderStage(t),r=this._getShaderStage(n),o=this._getShaderCacheForMaterial(e);return o.has(i)===!1&&(o.add(i),i.usedTimes++),o.has(r)===!1&&(o.add(r),r.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let n of t)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(e),this}getVertexShaderID(e){return this._getShaderStage(e.vertexShader).id}getFragmentShaderID(e){return this._getShaderStage(e.fragmentShader).id}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,n=t.get(e);return n===void 0&&(n=new Set,t.set(e,n)),n}_getShaderStage(e){let t=this.shaderCache,n=t.get(e);return n===void 0&&(n=new yh(e),t.set(e,n)),n}},yh=class{constructor(e){this.id=D_++,this.code=e,this.usedTimes=0}};function N_(s,e,t,n,i,r,o){let a=new yo,c=new gh,l=new Set,h=[],u=i.logarithmicDepthBuffer,d=i.vertexTextures,f=i.precision,g={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distanceRGBA",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function _(R){return l.add(R),R===0?"uv":`uv${R}`}function y(R,T,F,$,W){let X=$.fog,J=W.geometry,Z=R.isMeshStandardMaterial?$.environment:null,ue=(R.isMeshStandardMaterial?t:e).get(R.envMap||Z),Y=ue&&ue.mapping===ac?ue.image.height:null,K=g[R.type];R.precision!==null&&(f=i.getMaxPrecision(R.precision),f!==R.precision&&console.warn("THREE.WebGLProgram.getParameters:",R.precision,"not supported, using",f,"instead."));let ne=J.morphAttributes.position||J.morphAttributes.normal||J.morphAttributes.color,de=ne!==void 0?ne.length:0,we=0;J.morphAttributes.position!==void 0&&(we=1),J.morphAttributes.normal!==void 0&&(we=2),J.morphAttributes.color!==void 0&&(we=3);let He,q,ae,Ee;if(K){let lt=$n[K];He=lt.vertexShader,q=lt.fragmentShader}else He=R.vertexShader,q=R.fragmentShader,c.update(R),ae=c.getVertexShaderID(R),Ee=c.getFragmentShaderID(R);let pe=s.getRenderTarget(),Ce=s.state.buffers.depth.getReversed(),Xe=W.isInstancedMesh===!0,Ke=W.isBatchedMesh===!0,et=!!R.map,ot=!!R.matcap,Nt=!!ue,V=!!R.aoMap,Wt=!!R.lightMap,at=!!R.bumpMap,it=!!R.normalMap,De=!!R.displacementMap,gt=!!R.emissiveMap,ze=!!R.metalnessMap,I=!!R.roughnessMap,S=R.anisotropy>0,G=R.clearcoat>0,te=R.dispersion>0,se=R.iridescence>0,ee=R.sheen>0,Pe=R.transmission>0,me=S&&!!R.anisotropyMap,Te=G&&!!R.clearcoatMap,dt=G&&!!R.clearcoatNormalMap,fe=G&&!!R.clearcoatRoughnessMap,be=se&&!!R.iridescenceMap,Ve=se&&!!R.iridescenceThicknessMap,$e=ee&&!!R.sheenColorMap,Ae=ee&&!!R.sheenRoughnessMap,ct=!!R.specularMap,je=!!R.specularColorMap,xt=!!R.specularIntensityMap,k=Pe&&!!R.transmissionMap,ye=Pe&&!!R.thicknessMap,j=!!R.gradientMap,ie=!!R.alphaMap,_e=R.alphaTest>0,Me=!!R.alphaHash,Ze=!!R.extensions,pt=Gi;R.toneMapped&&(pe===null||pe.isXRRenderTarget===!0)&&(pt=s.toneMapping);let $t={shaderID:K,shaderType:R.type,shaderName:R.name,vertexShader:He,fragmentShader:q,defines:R.defines,customVertexShaderID:ae,customFragmentShaderID:Ee,isRawShaderMaterial:R.isRawShaderMaterial===!0,glslVersion:R.glslVersion,precision:f,batching:Ke,batchingColor:Ke&&W._colorsTexture!==null,instancing:Xe,instancingColor:Xe&&W.instanceColor!==null,instancingMorph:Xe&&W.morphTexture!==null,supportsVertexTextures:d,outputColorSpace:pe===null?s.outputColorSpace:pe.isXRRenderTarget===!0?pe.texture.colorSpace:nn,alphaToCoverage:!!R.alphaToCoverage,map:et,matcap:ot,envMap:Nt,envMapMode:Nt&&ue.mapping,envMapCubeUVHeight:Y,aoMap:V,lightMap:Wt,bumpMap:at,normalMap:it,displacementMap:d&&De,emissiveMap:gt,normalMapObjectSpace:it&&R.normalMapType===B0,normalMapTangentSpace:it&&R.normalMapType===dp,metalnessMap:ze,roughnessMap:I,anisotropy:S,anisotropyMap:me,clearcoat:G,clearcoatMap:Te,clearcoatNormalMap:dt,clearcoatRoughnessMap:fe,dispersion:te,iridescence:se,iridescenceMap:be,iridescenceThicknessMap:Ve,sheen:ee,sheenColorMap:$e,sheenRoughnessMap:Ae,specularMap:ct,specularColorMap:je,specularIntensityMap:xt,transmission:Pe,transmissionMap:k,thicknessMap:ye,gradientMap:j,opaque:R.transparent===!1&&R.blending===qn&&R.alphaToCoverage===!1,alphaMap:ie,alphaTest:_e,alphaHash:Me,combine:R.combine,mapUv:et&&_(R.map.channel),aoMapUv:V&&_(R.aoMap.channel),lightMapUv:Wt&&_(R.lightMap.channel),bumpMapUv:at&&_(R.bumpMap.channel),normalMapUv:it&&_(R.normalMap.channel),displacementMapUv:De&&_(R.displacementMap.channel),emissiveMapUv:gt&&_(R.emissiveMap.channel),metalnessMapUv:ze&&_(R.metalnessMap.channel),roughnessMapUv:I&&_(R.roughnessMap.channel),anisotropyMapUv:me&&_(R.anisotropyMap.channel),clearcoatMapUv:Te&&_(R.clearcoatMap.channel),clearcoatNormalMapUv:dt&&_(R.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:fe&&_(R.clearcoatRoughnessMap.channel),iridescenceMapUv:be&&_(R.iridescenceMap.channel),iridescenceThicknessMapUv:Ve&&_(R.iridescenceThicknessMap.channel),sheenColorMapUv:$e&&_(R.sheenColorMap.channel),sheenRoughnessMapUv:Ae&&_(R.sheenRoughnessMap.channel),specularMapUv:ct&&_(R.specularMap.channel),specularColorMapUv:je&&_(R.specularColorMap.channel),specularIntensityMapUv:xt&&_(R.specularIntensityMap.channel),transmissionMapUv:k&&_(R.transmissionMap.channel),thicknessMapUv:ye&&_(R.thicknessMap.channel),alphaMapUv:ie&&_(R.alphaMap.channel),vertexTangents:!!J.attributes.tangent&&(it||S),vertexColors:R.vertexColors,vertexAlphas:R.vertexColors===!0&&!!J.attributes.color&&J.attributes.color.itemSize===4,pointsUvs:W.isPoints===!0&&!!J.attributes.uv&&(et||ie),fog:!!X,useFog:R.fog===!0,fogExp2:!!X&&X.isFogExp2,flatShading:R.flatShading===!0,sizeAttenuation:R.sizeAttenuation===!0,logarithmicDepthBuffer:u,reverseDepthBuffer:Ce,skinning:W.isSkinnedMesh===!0,morphTargets:J.morphAttributes.position!==void 0,morphNormals:J.morphAttributes.normal!==void 0,morphColors:J.morphAttributes.color!==void 0,morphTargetsCount:de,morphTextureStride:we,numDirLights:T.directional.length,numPointLights:T.point.length,numSpotLights:T.spot.length,numSpotLightMaps:T.spotLightMap.length,numRectAreaLights:T.rectArea.length,numHemiLights:T.hemi.length,numDirLightShadows:T.directionalShadowMap.length,numPointLightShadows:T.pointShadowMap.length,numSpotLightShadows:T.spotShadowMap.length,numSpotLightShadowsWithMaps:T.numSpotLightShadowsWithMaps,numLightProbes:T.numLightProbes,numClippingPlanes:o.numPlanes,numClipIntersection:o.numIntersection,dithering:R.dithering,shadowMapEnabled:s.shadowMap.enabled&&F.length>0,shadowMapType:s.shadowMap.type,toneMapping:pt,decodeVideoTexture:et&&R.map.isVideoTexture===!0&&ft.getTransfer(R.map.colorSpace)===St,decodeVideoTextureEmissive:gt&&R.emissiveMap.isVideoTexture===!0&&ft.getTransfer(R.emissiveMap.colorSpace)===St,premultipliedAlpha:R.premultipliedAlpha,doubleSided:R.side===cn,flipSided:R.side===en,useDepthPacking:R.depthPacking>=0,depthPacking:R.depthPacking||0,index0AttributeName:R.index0AttributeName,extensionClipCullDistance:Ze&&R.extensions.clipCullDistance===!0&&n.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Ze&&R.extensions.multiDraw===!0||Ke)&&n.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:n.has("KHR_parallel_shader_compile"),customProgramCacheKey:R.customProgramCacheKey()};return $t.vertexUv1s=l.has(1),$t.vertexUv2s=l.has(2),$t.vertexUv3s=l.has(3),l.clear(),$t}function m(R){let T=[];if(R.shaderID?T.push(R.shaderID):(T.push(R.customVertexShaderID),T.push(R.customFragmentShaderID)),R.defines!==void 0)for(let F in R.defines)T.push(F),T.push(R.defines[F]);return R.isRawShaderMaterial===!1&&(w(T,R),A(T,R),T.push(s.outputColorSpace)),T.push(R.customProgramCacheKey),T.join()}function w(R,T){R.push(T.precision),R.push(T.outputColorSpace),R.push(T.envMapMode),R.push(T.envMapCubeUVHeight),R.push(T.mapUv),R.push(T.alphaMapUv),R.push(T.lightMapUv),R.push(T.aoMapUv),R.push(T.bumpMapUv),R.push(T.normalMapUv),R.push(T.displacementMapUv),R.push(T.emissiveMapUv),R.push(T.metalnessMapUv),R.push(T.roughnessMapUv),R.push(T.anisotropyMapUv),R.push(T.clearcoatMapUv),R.push(T.clearcoatNormalMapUv),R.push(T.clearcoatRoughnessMapUv),R.push(T.iridescenceMapUv),R.push(T.iridescenceThicknessMapUv),R.push(T.sheenColorMapUv),R.push(T.sheenRoughnessMapUv),R.push(T.specularMapUv),R.push(T.specularColorMapUv),R.push(T.specularIntensityMapUv),R.push(T.transmissionMapUv),R.push(T.thicknessMapUv),R.push(T.combine),R.push(T.fogExp2),R.push(T.sizeAttenuation),R.push(T.morphTargetsCount),R.push(T.morphAttributeCount),R.push(T.numDirLights),R.push(T.numPointLights),R.push(T.numSpotLights),R.push(T.numSpotLightMaps),R.push(T.numHemiLights),R.push(T.numRectAreaLights),R.push(T.numDirLightShadows),R.push(T.numPointLightShadows),R.push(T.numSpotLightShadows),R.push(T.numSpotLightShadowsWithMaps),R.push(T.numLightProbes),R.push(T.shadowMapType),R.push(T.toneMapping),R.push(T.numClippingPlanes),R.push(T.numClipIntersection),R.push(T.depthPacking)}function A(R,T){a.disableAll(),T.supportsVertexTextures&&a.enable(0),T.instancing&&a.enable(1),T.instancingColor&&a.enable(2),T.instancingMorph&&a.enable(3),T.matcap&&a.enable(4),T.envMap&&a.enable(5),T.normalMapObjectSpace&&a.enable(6),T.normalMapTangentSpace&&a.enable(7),T.clearcoat&&a.enable(8),T.iridescence&&a.enable(9),T.alphaTest&&a.enable(10),T.vertexColors&&a.enable(11),T.vertexAlphas&&a.enable(12),T.vertexUv1s&&a.enable(13),T.vertexUv2s&&a.enable(14),T.vertexUv3s&&a.enable(15),T.vertexTangents&&a.enable(16),T.anisotropy&&a.enable(17),T.alphaHash&&a.enable(18),T.batching&&a.enable(19),T.dispersion&&a.enable(20),T.batchingColor&&a.enable(21),R.push(a.mask),a.disableAll(),T.fog&&a.enable(0),T.useFog&&a.enable(1),T.flatShading&&a.enable(2),T.logarithmicDepthBuffer&&a.enable(3),T.reverseDepthBuffer&&a.enable(4),T.skinning&&a.enable(5),T.morphTargets&&a.enable(6),T.morphNormals&&a.enable(7),T.morphColors&&a.enable(8),T.premultipliedAlpha&&a.enable(9),T.shadowMapEnabled&&a.enable(10),T.doubleSided&&a.enable(11),T.flipSided&&a.enable(12),T.useDepthPacking&&a.enable(13),T.dithering&&a.enable(14),T.transmission&&a.enable(15),T.sheen&&a.enable(16),T.opaque&&a.enable(17),T.pointsUvs&&a.enable(18),T.decodeVideoTexture&&a.enable(19),T.decodeVideoTextureEmissive&&a.enable(20),T.alphaToCoverage&&a.enable(21),R.push(a.mask)}function M(R){let T=g[R.type],F;if(T){let $=$n[T];F=su.clone($.uniforms)}else F=R.uniforms;return F}function L(R,T){let F;for(let $=0,W=h.length;$<W;$++){let X=h[$];if(X.cacheKey===T){F=X,++F.usedTimes;break}}return F===void 0&&(F=new L_(s,T,R,r),h.push(F)),F}function P(R){if(--R.usedTimes===0){let T=h.indexOf(R);h[T]=h[h.length-1],h.pop(),R.destroy()}}function D(R){c.remove(R)}function B(){c.dispose()}return{getParameters:y,getProgramCacheKey:m,getUniforms:M,acquireProgram:L,releaseProgram:P,releaseShaderCache:D,programs:h,dispose:B}}function U_(){let s=new WeakMap;function e(o){return s.has(o)}function t(o){let a=s.get(o);return a===void 0&&(a={},s.set(o,a)),a}function n(o){s.delete(o)}function i(o,a,c){s.get(o)[a]=c}function r(){s=new WeakMap}return{has:e,get:t,remove:n,update:i,dispose:r}}function O_(s,e){return s.groupOrder!==e.groupOrder?s.groupOrder-e.groupOrder:s.renderOrder!==e.renderOrder?s.renderOrder-e.renderOrder:s.material.id!==e.material.id?s.material.id-e.material.id:s.z!==e.z?s.z-e.z:s.id-e.id}function wf(s,e){return s.groupOrder!==e.groupOrder?s.groupOrder-e.groupOrder:s.renderOrder!==e.renderOrder?s.renderOrder-e.renderOrder:s.z!==e.z?e.z-s.z:s.id-e.id}function Tf(){let s=[],e=0,t=[],n=[],i=[];function r(){e=0,t.length=0,n.length=0,i.length=0}function o(u,d,f,g,_,y){let m=s[e];return m===void 0?(m={id:u.id,object:u,geometry:d,material:f,groupOrder:g,renderOrder:u.renderOrder,z:_,group:y},s[e]=m):(m.id=u.id,m.object=u,m.geometry=d,m.material=f,m.groupOrder=g,m.renderOrder=u.renderOrder,m.z=_,m.group=y),e++,m}function a(u,d,f,g,_,y){let m=o(u,d,f,g,_,y);f.transmission>0?n.push(m):f.transparent===!0?i.push(m):t.push(m)}function c(u,d,f,g,_,y){let m=o(u,d,f,g,_,y);f.transmission>0?n.unshift(m):f.transparent===!0?i.unshift(m):t.unshift(m)}function l(u,d){t.length>1&&t.sort(u||O_),n.length>1&&n.sort(d||wf),i.length>1&&i.sort(d||wf)}function h(){for(let u=e,d=s.length;u<d;u++){let f=s[u];if(f.id===null)break;f.id=null,f.object=null,f.geometry=null,f.material=null,f.group=null}}return{opaque:t,transmissive:n,transparent:i,init:r,push:a,unshift:c,finish:h,sort:l}}function F_(){let s=new WeakMap;function e(n,i){let r=s.get(n),o;return r===void 0?(o=new Tf,s.set(n,[o])):i>=r.length?(o=new Tf,r.push(o)):o=r[i],o}function t(){s=new WeakMap}return{get:e,dispose:t}}function B_(){let s={};return{get:function(e){if(s[e.id]!==void 0)return s[e.id];let t;switch(e.type){case"DirectionalLight":t={direction:new C,color:new Fe};break;case"SpotLight":t={position:new C,direction:new C,color:new Fe,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new C,color:new Fe,distance:0,decay:0};break;case"HemisphereLight":t={direction:new C,skyColor:new Fe,groundColor:new Fe};break;case"RectAreaLight":t={color:new Fe,position:new C,halfWidth:new C,halfHeight:new C};break}return s[e.id]=t,t}}}function k_(){let s={};return{get:function(e){if(s[e.id]!==void 0)return s[e.id];let t;switch(e.type){case"DirectionalLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new ve};break;case"SpotLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new ve};break;case"PointLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new ve,shadowCameraNear:1,shadowCameraFar:1e3};break}return s[e.id]=t,t}}}var z_=0;function H_(s,e){return(e.castShadow?2:0)-(s.castShadow?2:0)+(e.map?1:0)-(s.map?1:0)}function V_(s){let e=new B_,t=k_(),n={version:0,hash:{directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let l=0;l<9;l++)n.probe.push(new C);let i=new C,r=new Ye,o=new Ye;function a(l){let h=0,u=0,d=0;for(let R=0;R<9;R++)n.probe[R].set(0,0,0);let f=0,g=0,_=0,y=0,m=0,w=0,A=0,M=0,L=0,P=0,D=0;l.sort(H_);for(let R=0,T=l.length;R<T;R++){let F=l[R],$=F.color,W=F.intensity,X=F.distance,J=F.shadow&&F.shadow.map?F.shadow.map.texture:null;if(F.isAmbientLight)h+=$.r*W,u+=$.g*W,d+=$.b*W;else if(F.isLightProbe){for(let Z=0;Z<9;Z++)n.probe[Z].addScaledVector(F.sh.coefficients[Z],W);D++}else if(F.isDirectionalLight){let Z=e.get(F);if(Z.color.copy(F.color).multiplyScalar(F.intensity),F.castShadow){let ue=F.shadow,Y=t.get(F);Y.shadowIntensity=ue.intensity,Y.shadowBias=ue.bias,Y.shadowNormalBias=ue.normalBias,Y.shadowRadius=ue.radius,Y.shadowMapSize=ue.mapSize,n.directionalShadow[f]=Y,n.directionalShadowMap[f]=J,n.directionalShadowMatrix[f]=F.shadow.matrix,w++}n.directional[f]=Z,f++}else if(F.isSpotLight){let Z=e.get(F);Z.position.setFromMatrixPosition(F.matrixWorld),Z.color.copy($).multiplyScalar(W),Z.distance=X,Z.coneCos=Math.cos(F.angle),Z.penumbraCos=Math.cos(F.angle*(1-F.penumbra)),Z.decay=F.decay,n.spot[_]=Z;let ue=F.shadow;if(F.map&&(n.spotLightMap[L]=F.map,L++,ue.updateMatrices(F),F.castShadow&&P++),n.spotLightMatrix[_]=ue.matrix,F.castShadow){let Y=t.get(F);Y.shadowIntensity=ue.intensity,Y.shadowBias=ue.bias,Y.shadowNormalBias=ue.normalBias,Y.shadowRadius=ue.radius,Y.shadowMapSize=ue.mapSize,n.spotShadow[_]=Y,n.spotShadowMap[_]=J,M++}_++}else if(F.isRectAreaLight){let Z=e.get(F);Z.color.copy($).multiplyScalar(W),Z.halfWidth.set(F.width*.5,0,0),Z.halfHeight.set(0,F.height*.5,0),n.rectArea[y]=Z,y++}else if(F.isPointLight){let Z=e.get(F);if(Z.color.copy(F.color).multiplyScalar(F.intensity),Z.distance=F.distance,Z.decay=F.decay,F.castShadow){let ue=F.shadow,Y=t.get(F);Y.shadowIntensity=ue.intensity,Y.shadowBias=ue.bias,Y.shadowNormalBias=ue.normalBias,Y.shadowRadius=ue.radius,Y.shadowMapSize=ue.mapSize,Y.shadowCameraNear=ue.camera.near,Y.shadowCameraFar=ue.camera.far,n.pointShadow[g]=Y,n.pointShadowMap[g]=J,n.pointShadowMatrix[g]=F.shadow.matrix,A++}n.point[g]=Z,g++}else if(F.isHemisphereLight){let Z=e.get(F);Z.skyColor.copy(F.color).multiplyScalar(W),Z.groundColor.copy(F.groundColor).multiplyScalar(W),n.hemi[m]=Z,m++}}y>0&&(s.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=ge.LTC_FLOAT_1,n.rectAreaLTC2=ge.LTC_FLOAT_2):(n.rectAreaLTC1=ge.LTC_HALF_1,n.rectAreaLTC2=ge.LTC_HALF_2)),n.ambient[0]=h,n.ambient[1]=u,n.ambient[2]=d;let B=n.hash;(B.directionalLength!==f||B.pointLength!==g||B.spotLength!==_||B.rectAreaLength!==y||B.hemiLength!==m||B.numDirectionalShadows!==w||B.numPointShadows!==A||B.numSpotShadows!==M||B.numSpotMaps!==L||B.numLightProbes!==D)&&(n.directional.length=f,n.spot.length=_,n.rectArea.length=y,n.point.length=g,n.hemi.length=m,n.directionalShadow.length=w,n.directionalShadowMap.length=w,n.pointShadow.length=A,n.pointShadowMap.length=A,n.spotShadow.length=M,n.spotShadowMap.length=M,n.directionalShadowMatrix.length=w,n.pointShadowMatrix.length=A,n.spotLightMatrix.length=M+L-P,n.spotLightMap.length=L,n.numSpotLightShadowsWithMaps=P,n.numLightProbes=D,B.directionalLength=f,B.pointLength=g,B.spotLength=_,B.rectAreaLength=y,B.hemiLength=m,B.numDirectionalShadows=w,B.numPointShadows=A,B.numSpotShadows=M,B.numSpotMaps=L,B.numLightProbes=D,n.version=z_++)}function c(l,h){let u=0,d=0,f=0,g=0,_=0,y=h.matrixWorldInverse;for(let m=0,w=l.length;m<w;m++){let A=l[m];if(A.isDirectionalLight){let M=n.directional[u];M.direction.setFromMatrixPosition(A.matrixWorld),i.setFromMatrixPosition(A.target.matrixWorld),M.direction.sub(i),M.direction.transformDirection(y),u++}else if(A.isSpotLight){let M=n.spot[f];M.position.setFromMatrixPosition(A.matrixWorld),M.position.applyMatrix4(y),M.direction.setFromMatrixPosition(A.matrixWorld),i.setFromMatrixPosition(A.target.matrixWorld),M.direction.sub(i),M.direction.transformDirection(y),f++}else if(A.isRectAreaLight){let M=n.rectArea[g];M.position.setFromMatrixPosition(A.matrixWorld),M.position.applyMatrix4(y),o.identity(),r.copy(A.matrixWorld),r.premultiply(y),o.extractRotation(r),M.halfWidth.set(A.width*.5,0,0),M.halfHeight.set(0,A.height*.5,0),M.halfWidth.applyMatrix4(o),M.halfHeight.applyMatrix4(o),g++}else if(A.isPointLight){let M=n.point[d];M.position.setFromMatrixPosition(A.matrixWorld),M.position.applyMatrix4(y),d++}else if(A.isHemisphereLight){let M=n.hemi[_];M.direction.setFromMatrixPosition(A.matrixWorld),M.direction.transformDirection(y),_++}}}return{setup:a,setupView:c,state:n}}function Af(s){let e=new V_(s),t=[],n=[];function i(h){l.camera=h,t.length=0,n.length=0}function r(h){t.push(h)}function o(h){n.push(h)}function a(){e.setup(t)}function c(h){e.setupView(t,h)}let l={lightsArray:t,shadowsArray:n,camera:null,lights:e,transmissionRenderTarget:{}};return{init:i,state:l,setupLights:a,setupLightsView:c,pushLight:r,pushShadow:o}}function G_(s){let e=new WeakMap;function t(i,r=0){let o=e.get(i),a;return o===void 0?(a=new Af(s),e.set(i,[a])):r>=o.length?(a=new Af(s),o.push(a)):a=o[r],a}function n(){e=new WeakMap}return{get:t,dispose:n}}var xh=class extends un{static get type(){return"MeshDepthMaterial"}constructor(e){super(),this.isMeshDepthMaterial=!0,this.depthPacking=O0,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},vh=class extends un{static get type(){return"MeshDistanceMaterial"}constructor(e){super(),this.isMeshDistanceMaterial=!0,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}},W_=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,$_=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`;function X_(s,e,t){let n=new _o,i=new ve,r=new ve,o=new yt,a=new xh({depthPacking:F0}),c=new vh,l={},h=t.maxTextureSize,u={[Yn]:en,[en]:Yn,[cn]:cn},d=new wn({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new ve},radius:{value:4}},vertexShader:W_,fragmentShader:$_}),f=d.clone();f.defines.HORIZONTAL_PASS=1;let g=new wt;g.setAttribute("position",new Rt(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let _=new ht(g,d),y=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=Qf;let m=this.type;this.render=function(P,D,B){if(y.enabled===!1||y.autoUpdate===!1&&y.needsUpdate===!1||P.length===0)return;let R=s.getRenderTarget(),T=s.getActiveCubeFace(),F=s.getActiveMipmapLevel(),$=s.state;$.setBlending(Vi),$.buffers.color.setClear(1,1,1,1),$.buffers.depth.setTest(!0),$.setScissorTest(!1);let W=m!==ui&&this.type===ui,X=m===ui&&this.type!==ui;for(let J=0,Z=P.length;J<Z;J++){let ue=P[J],Y=ue.shadow;if(Y===void 0){console.warn("THREE.WebGLShadowMap:",ue,"has no shadow.");continue}if(Y.autoUpdate===!1&&Y.needsUpdate===!1)continue;i.copy(Y.mapSize);let K=Y.getFrameExtents();if(i.multiply(K),r.copy(Y.mapSize),(i.x>h||i.y>h)&&(i.x>h&&(r.x=Math.floor(h/K.x),i.x=r.x*K.x,Y.mapSize.x=r.x),i.y>h&&(r.y=Math.floor(h/K.y),i.y=r.y*K.y,Y.mapSize.y=r.y)),Y.map===null||W===!0||X===!0){let de=this.type!==ui?{minFilter:tn,magFilter:tn}:{};Y.map!==null&&Y.map.dispose(),Y.map=new vi(i.x,i.y,de),Y.map.texture.name=ue.name+".shadowMap",Y.camera.updateProjectionMatrix()}s.setRenderTarget(Y.map),s.clear();let ne=Y.getViewportCount();for(let de=0;de<ne;de++){let we=Y.getViewport(de);o.set(r.x*we.x,r.y*we.y,r.x*we.z,r.y*we.w),$.viewport(o),Y.updateMatrices(ue,de),n=Y.getFrustum(),M(D,B,Y.camera,ue,this.type)}Y.isPointLightShadow!==!0&&this.type===ui&&w(Y,B),Y.needsUpdate=!1}m=this.type,y.needsUpdate=!1,s.setRenderTarget(R,T,F)};function w(P,D){let B=e.update(_);d.defines.VSM_SAMPLES!==P.blurSamples&&(d.defines.VSM_SAMPLES=P.blurSamples,f.defines.VSM_SAMPLES=P.blurSamples,d.needsUpdate=!0,f.needsUpdate=!0),P.mapPass===null&&(P.mapPass=new vi(i.x,i.y)),d.uniforms.shadow_pass.value=P.map.texture,d.uniforms.resolution.value=P.mapSize,d.uniforms.radius.value=P.radius,s.setRenderTarget(P.mapPass),s.clear(),s.renderBufferDirect(D,null,B,d,_,null),f.uniforms.shadow_pass.value=P.mapPass.texture,f.uniforms.resolution.value=P.mapSize,f.uniforms.radius.value=P.radius,s.setRenderTarget(P.map),s.clear(),s.renderBufferDirect(D,null,B,f,_,null)}function A(P,D,B,R){let T=null,F=B.isPointLight===!0?P.customDistanceMaterial:P.customDepthMaterial;if(F!==void 0)T=F;else if(T=B.isPointLight===!0?c:a,s.localClippingEnabled&&D.clipShadows===!0&&Array.isArray(D.clippingPlanes)&&D.clippingPlanes.length!==0||D.displacementMap&&D.displacementScale!==0||D.alphaMap&&D.alphaTest>0||D.map&&D.alphaTest>0){let $=T.uuid,W=D.uuid,X=l[$];X===void 0&&(X={},l[$]=X);let J=X[W];J===void 0&&(J=T.clone(),X[W]=J,D.addEventListener("dispose",L)),T=J}if(T.visible=D.visible,T.wireframe=D.wireframe,R===ui?T.side=D.shadowSide!==null?D.shadowSide:D.side:T.side=D.shadowSide!==null?D.shadowSide:u[D.side],T.alphaMap=D.alphaMap,T.alphaTest=D.alphaTest,T.map=D.map,T.clipShadows=D.clipShadows,T.clippingPlanes=D.clippingPlanes,T.clipIntersection=D.clipIntersection,T.displacementMap=D.displacementMap,T.displacementScale=D.displacementScale,T.displacementBias=D.displacementBias,T.wireframeLinewidth=D.wireframeLinewidth,T.linewidth=D.linewidth,B.isPointLight===!0&&T.isMeshDistanceMaterial===!0){let $=s.properties.get(T);$.light=B}return T}function M(P,D,B,R,T){if(P.visible===!1)return;if(P.layers.test(D.layers)&&(P.isMesh||P.isLine||P.isPoints)&&(P.castShadow||P.receiveShadow&&T===ui)&&(!P.frustumCulled||n.intersectsObject(P))){P.modelViewMatrix.multiplyMatrices(B.matrixWorldInverse,P.matrixWorld);let W=e.update(P),X=P.material;if(Array.isArray(X)){let J=W.groups;for(let Z=0,ue=J.length;Z<ue;Z++){let Y=J[Z],K=X[Y.materialIndex];if(K&&K.visible){let ne=A(P,K,R,T);P.onBeforeShadow(s,P,D,B,W,ne,Y),s.renderBufferDirect(B,null,W,ne,P,Y),P.onAfterShadow(s,P,D,B,W,ne,Y)}}}else if(X.visible){let J=A(P,X,R,T);P.onBeforeShadow(s,P,D,B,W,J,null),s.renderBufferDirect(B,null,W,J,P,null),P.onAfterShadow(s,P,D,B,W,J,null)}}let $=P.children;for(let W=0,X=$.length;W<X;W++)M($[W],D,B,R,T)}function L(P){P.target.removeEventListener("dispose",L);for(let B in l){let R=l[B],T=P.target.uuid;T in R&&(R[T].dispose(),delete R[T])}}}var q_={[Al]:Rl,[Cl]:Ll,[Il]:Dl,[or]:Pl,[Rl]:Al,[Ll]:Cl,[Dl]:Il,[Pl]:or};function Y_(s,e){function t(){let k=!1,ye=new yt,j=null,ie=new yt(0,0,0,0);return{setMask:function(_e){j!==_e&&!k&&(s.colorMask(_e,_e,_e,_e),j=_e)},setLocked:function(_e){k=_e},setClear:function(_e,Me,Ze,pt,$t){$t===!0&&(_e*=pt,Me*=pt,Ze*=pt),ye.set(_e,Me,Ze,pt),ie.equals(ye)===!1&&(s.clearColor(_e,Me,Ze,pt),ie.copy(ye))},reset:function(){k=!1,j=null,ie.set(-1,0,0,0)}}}function n(){let k=!1,ye=!1,j=null,ie=null,_e=null;return{setReversed:function(Me){if(ye!==Me){let Ze=e.get("EXT_clip_control");ye?Ze.clipControlEXT(Ze.LOWER_LEFT_EXT,Ze.ZERO_TO_ONE_EXT):Ze.clipControlEXT(Ze.LOWER_LEFT_EXT,Ze.NEGATIVE_ONE_TO_ONE_EXT);let pt=_e;_e=null,this.setClear(pt)}ye=Me},getReversed:function(){return ye},setTest:function(Me){Me?pe(s.DEPTH_TEST):Ce(s.DEPTH_TEST)},setMask:function(Me){j!==Me&&!k&&(s.depthMask(Me),j=Me)},setFunc:function(Me){if(ye&&(Me=q_[Me]),ie!==Me){switch(Me){case Al:s.depthFunc(s.NEVER);break;case Rl:s.depthFunc(s.ALWAYS);break;case Cl:s.depthFunc(s.LESS);break;case or:s.depthFunc(s.LEQUAL);break;case Il:s.depthFunc(s.EQUAL);break;case Pl:s.depthFunc(s.GEQUAL);break;case Ll:s.depthFunc(s.GREATER);break;case Dl:s.depthFunc(s.NOTEQUAL);break;default:s.depthFunc(s.LEQUAL)}ie=Me}},setLocked:function(Me){k=Me},setClear:function(Me){_e!==Me&&(ye&&(Me=1-Me),s.clearDepth(Me),_e=Me)},reset:function(){k=!1,j=null,ie=null,_e=null,ye=!1}}}function i(){let k=!1,ye=null,j=null,ie=null,_e=null,Me=null,Ze=null,pt=null,$t=null;return{setTest:function(lt){k||(lt?pe(s.STENCIL_TEST):Ce(s.STENCIL_TEST))},setMask:function(lt){ye!==lt&&!k&&(s.stencilMask(lt),ye=lt)},setFunc:function(lt,rn,fn){(j!==lt||ie!==rn||_e!==fn)&&(s.stencilFunc(lt,rn,fn),j=lt,ie=rn,_e=fn)},setOp:function(lt,rn,fn){(Me!==lt||Ze!==rn||pt!==fn)&&(s.stencilOp(lt,rn,fn),Me=lt,Ze=rn,pt=fn)},setLocked:function(lt){k=lt},setClear:function(lt){$t!==lt&&(s.clearStencil(lt),$t=lt)},reset:function(){k=!1,ye=null,j=null,ie=null,_e=null,Me=null,Ze=null,pt=null,$t=null}}}let r=new t,o=new n,a=new i,c=new WeakMap,l=new WeakMap,h={},u={},d=new WeakMap,f=[],g=null,_=!1,y=null,m=null,w=null,A=null,M=null,L=null,P=null,D=new Fe(0,0,0),B=0,R=!1,T=null,F=null,$=null,W=null,X=null,J=s.getParameter(s.MAX_COMBINED_TEXTURE_IMAGE_UNITS),Z=!1,ue=0,Y=s.getParameter(s.VERSION);Y.indexOf("WebGL")!==-1?(ue=parseFloat(/^WebGL (\d)/.exec(Y)[1]),Z=ue>=1):Y.indexOf("OpenGL ES")!==-1&&(ue=parseFloat(/^OpenGL ES (\d)/.exec(Y)[1]),Z=ue>=2);let K=null,ne={},de=s.getParameter(s.SCISSOR_BOX),we=s.getParameter(s.VIEWPORT),He=new yt().fromArray(de),q=new yt().fromArray(we);function ae(k,ye,j,ie){let _e=new Uint8Array(4),Me=s.createTexture();s.bindTexture(k,Me),s.texParameteri(k,s.TEXTURE_MIN_FILTER,s.NEAREST),s.texParameteri(k,s.TEXTURE_MAG_FILTER,s.NEAREST);for(let Ze=0;Ze<j;Ze++)k===s.TEXTURE_3D||k===s.TEXTURE_2D_ARRAY?s.texImage3D(ye,0,s.RGBA,1,1,ie,0,s.RGBA,s.UNSIGNED_BYTE,_e):s.texImage2D(ye+Ze,0,s.RGBA,1,1,0,s.RGBA,s.UNSIGNED_BYTE,_e);return Me}let Ee={};Ee[s.TEXTURE_2D]=ae(s.TEXTURE_2D,s.TEXTURE_2D,1),Ee[s.TEXTURE_CUBE_MAP]=ae(s.TEXTURE_CUBE_MAP,s.TEXTURE_CUBE_MAP_POSITIVE_X,6),Ee[s.TEXTURE_2D_ARRAY]=ae(s.TEXTURE_2D_ARRAY,s.TEXTURE_2D_ARRAY,1,1),Ee[s.TEXTURE_3D]=ae(s.TEXTURE_3D,s.TEXTURE_3D,1,1),r.setClear(0,0,0,1),o.setClear(1),a.setClear(0),pe(s.DEPTH_TEST),o.setFunc(or),at(!1),it(Pd),pe(s.CULL_FACE),V(Vi);function pe(k){h[k]!==!0&&(s.enable(k),h[k]=!0)}function Ce(k){h[k]!==!1&&(s.disable(k),h[k]=!1)}function Xe(k,ye){return u[k]!==ye?(s.bindFramebuffer(k,ye),u[k]=ye,k===s.DRAW_FRAMEBUFFER&&(u[s.FRAMEBUFFER]=ye),k===s.FRAMEBUFFER&&(u[s.DRAW_FRAMEBUFFER]=ye),!0):!1}function Ke(k,ye){let j=f,ie=!1;if(k){j=d.get(ye),j===void 0&&(j=[],d.set(ye,j));let _e=k.textures;if(j.length!==_e.length||j[0]!==s.COLOR_ATTACHMENT0){for(let Me=0,Ze=_e.length;Me<Ze;Me++)j[Me]=s.COLOR_ATTACHMENT0+Me;j.length=_e.length,ie=!0}}else j[0]!==s.BACK&&(j[0]=s.BACK,ie=!0);ie&&s.drawBuffers(j)}function et(k){return g!==k?(s.useProgram(k),g=k,!0):!1}let ot={[ms]:s.FUNC_ADD,[o0]:s.FUNC_SUBTRACT,[a0]:s.FUNC_REVERSE_SUBTRACT};ot[c0]=s.MIN,ot[l0]=s.MAX;let Nt={[h0]:s.ZERO,[u0]:s.ONE,[d0]:s.SRC_COLOR,[wl]:s.SRC_ALPHA,[x0]:s.SRC_ALPHA_SATURATE,[g0]:s.DST_COLOR,[p0]:s.DST_ALPHA,[f0]:s.ONE_MINUS_SRC_COLOR,[Tl]:s.ONE_MINUS_SRC_ALPHA,[y0]:s.ONE_MINUS_DST_COLOR,[m0]:s.ONE_MINUS_DST_ALPHA,[v0]:s.CONSTANT_COLOR,[_0]:s.ONE_MINUS_CONSTANT_COLOR,[M0]:s.CONSTANT_ALPHA,[b0]:s.ONE_MINUS_CONSTANT_ALPHA};function V(k,ye,j,ie,_e,Me,Ze,pt,$t,lt){if(k===Vi){_===!0&&(Ce(s.BLEND),_=!1);return}if(_===!1&&(pe(s.BLEND),_=!0),k!==r0){if(k!==y||lt!==R){if((m!==ms||M!==ms)&&(s.blendEquation(s.FUNC_ADD),m=ms,M=ms),lt)switch(k){case qn:s.blendFuncSeparate(s.ONE,s.ONE_MINUS_SRC_ALPHA,s.ONE,s.ONE_MINUS_SRC_ALPHA);break;case ys:s.blendFunc(s.ONE,s.ONE);break;case Ld:s.blendFuncSeparate(s.ZERO,s.ONE_MINUS_SRC_COLOR,s.ZERO,s.ONE);break;case Dd:s.blendFuncSeparate(s.ZERO,s.SRC_COLOR,s.ZERO,s.SRC_ALPHA);break;default:console.error("THREE.WebGLState: Invalid blending: ",k);break}else switch(k){case qn:s.blendFuncSeparate(s.SRC_ALPHA,s.ONE_MINUS_SRC_ALPHA,s.ONE,s.ONE_MINUS_SRC_ALPHA);break;case ys:s.blendFunc(s.SRC_ALPHA,s.ONE);break;case Ld:s.blendFuncSeparate(s.ZERO,s.ONE_MINUS_SRC_COLOR,s.ZERO,s.ONE);break;case Dd:s.blendFunc(s.ZERO,s.SRC_COLOR);break;default:console.error("THREE.WebGLState: Invalid blending: ",k);break}w=null,A=null,L=null,P=null,D.set(0,0,0),B=0,y=k,R=lt}return}_e=_e||ye,Me=Me||j,Ze=Ze||ie,(ye!==m||_e!==M)&&(s.blendEquationSeparate(ot[ye],ot[_e]),m=ye,M=_e),(j!==w||ie!==A||Me!==L||Ze!==P)&&(s.blendFuncSeparate(Nt[j],Nt[ie],Nt[Me],Nt[Ze]),w=j,A=ie,L=Me,P=Ze),(pt.equals(D)===!1||$t!==B)&&(s.blendColor(pt.r,pt.g,pt.b,$t),D.copy(pt),B=$t),y=k,R=!1}function Wt(k,ye){k.side===cn?Ce(s.CULL_FACE):pe(s.CULL_FACE);let j=k.side===en;ye&&(j=!j),at(j),k.blending===qn&&k.transparent===!1?V(Vi):V(k.blending,k.blendEquation,k.blendSrc,k.blendDst,k.blendEquationAlpha,k.blendSrcAlpha,k.blendDstAlpha,k.blendColor,k.blendAlpha,k.premultipliedAlpha),o.setFunc(k.depthFunc),o.setTest(k.depthTest),o.setMask(k.depthWrite),r.setMask(k.colorWrite);let ie=k.stencilWrite;a.setTest(ie),ie&&(a.setMask(k.stencilWriteMask),a.setFunc(k.stencilFunc,k.stencilRef,k.stencilFuncMask),a.setOp(k.stencilFail,k.stencilZFail,k.stencilZPass)),gt(k.polygonOffset,k.polygonOffsetFactor,k.polygonOffsetUnits),k.alphaToCoverage===!0?pe(s.SAMPLE_ALPHA_TO_COVERAGE):Ce(s.SAMPLE_ALPHA_TO_COVERAGE)}function at(k){T!==k&&(k?s.frontFace(s.CW):s.frontFace(s.CCW),T=k)}function it(k){k!==i0?(pe(s.CULL_FACE),k!==F&&(k===Pd?s.cullFace(s.BACK):k===s0?s.cullFace(s.FRONT):s.cullFace(s.FRONT_AND_BACK))):Ce(s.CULL_FACE),F=k}function De(k){k!==$&&(Z&&s.lineWidth(k),$=k)}function gt(k,ye,j){k?(pe(s.POLYGON_OFFSET_FILL),(W!==ye||X!==j)&&(s.polygonOffset(ye,j),W=ye,X=j)):Ce(s.POLYGON_OFFSET_FILL)}function ze(k){k?pe(s.SCISSOR_TEST):Ce(s.SCISSOR_TEST)}function I(k){k===void 0&&(k=s.TEXTURE0+J-1),K!==k&&(s.activeTexture(k),K=k)}function S(k,ye,j){j===void 0&&(K===null?j=s.TEXTURE0+J-1:j=K);let ie=ne[j];ie===void 0&&(ie={type:void 0,texture:void 0},ne[j]=ie),(ie.type!==k||ie.texture!==ye)&&(K!==j&&(s.activeTexture(j),K=j),s.bindTexture(k,ye||Ee[k]),ie.type=k,ie.texture=ye)}function G(){let k=ne[K];k!==void 0&&k.type!==void 0&&(s.bindTexture(k.type,null),k.type=void 0,k.texture=void 0)}function te(){try{s.compressedTexImage2D.apply(s,arguments)}catch(k){console.error("THREE.WebGLState:",k)}}function se(){try{s.compressedTexImage3D.apply(s,arguments)}catch(k){console.error("THREE.WebGLState:",k)}}function ee(){try{s.texSubImage2D.apply(s,arguments)}catch(k){console.error("THREE.WebGLState:",k)}}function Pe(){try{s.texSubImage3D.apply(s,arguments)}catch(k){console.error("THREE.WebGLState:",k)}}function me(){try{s.compressedTexSubImage2D.apply(s,arguments)}catch(k){console.error("THREE.WebGLState:",k)}}function Te(){try{s.compressedTexSubImage3D.apply(s,arguments)}catch(k){console.error("THREE.WebGLState:",k)}}function dt(){try{s.texStorage2D.apply(s,arguments)}catch(k){console.error("THREE.WebGLState:",k)}}function fe(){try{s.texStorage3D.apply(s,arguments)}catch(k){console.error("THREE.WebGLState:",k)}}function be(){try{s.texImage2D.apply(s,arguments)}catch(k){console.error("THREE.WebGLState:",k)}}function Ve(){try{s.texImage3D.apply(s,arguments)}catch(k){console.error("THREE.WebGLState:",k)}}function $e(k){He.equals(k)===!1&&(s.scissor(k.x,k.y,k.z,k.w),He.copy(k))}function Ae(k){q.equals(k)===!1&&(s.viewport(k.x,k.y,k.z,k.w),q.copy(k))}function ct(k,ye){let j=l.get(ye);j===void 0&&(j=new WeakMap,l.set(ye,j));let ie=j.get(k);ie===void 0&&(ie=s.getUniformBlockIndex(ye,k.name),j.set(k,ie))}function je(k,ye){let ie=l.get(ye).get(k);c.get(ye)!==ie&&(s.uniformBlockBinding(ye,ie,k.__bindingPointIndex),c.set(ye,ie))}function xt(){s.disable(s.BLEND),s.disable(s.CULL_FACE),s.disable(s.DEPTH_TEST),s.disable(s.POLYGON_OFFSET_FILL),s.disable(s.SCISSOR_TEST),s.disable(s.STENCIL_TEST),s.disable(s.SAMPLE_ALPHA_TO_COVERAGE),s.blendEquation(s.FUNC_ADD),s.blendFunc(s.ONE,s.ZERO),s.blendFuncSeparate(s.ONE,s.ZERO,s.ONE,s.ZERO),s.blendColor(0,0,0,0),s.colorMask(!0,!0,!0,!0),s.clearColor(0,0,0,0),s.depthMask(!0),s.depthFunc(s.LESS),o.setReversed(!1),s.clearDepth(1),s.stencilMask(4294967295),s.stencilFunc(s.ALWAYS,0,4294967295),s.stencilOp(s.KEEP,s.KEEP,s.KEEP),s.clearStencil(0),s.cullFace(s.BACK),s.frontFace(s.CCW),s.polygonOffset(0,0),s.activeTexture(s.TEXTURE0),s.bindFramebuffer(s.FRAMEBUFFER,null),s.bindFramebuffer(s.DRAW_FRAMEBUFFER,null),s.bindFramebuffer(s.READ_FRAMEBUFFER,null),s.useProgram(null),s.lineWidth(1),s.scissor(0,0,s.canvas.width,s.canvas.height),s.viewport(0,0,s.canvas.width,s.canvas.height),h={},K=null,ne={},u={},d=new WeakMap,f=[],g=null,_=!1,y=null,m=null,w=null,A=null,M=null,L=null,P=null,D=new Fe(0,0,0),B=0,R=!1,T=null,F=null,$=null,W=null,X=null,He.set(0,0,s.canvas.width,s.canvas.height),q.set(0,0,s.canvas.width,s.canvas.height),r.reset(),o.reset(),a.reset()}return{buffers:{color:r,depth:o,stencil:a},enable:pe,disable:Ce,bindFramebuffer:Xe,drawBuffers:Ke,useProgram:et,setBlending:V,setMaterial:Wt,setFlipSided:at,setCullFace:it,setLineWidth:De,setPolygonOffset:gt,setScissorTest:ze,activeTexture:I,bindTexture:S,unbindTexture:G,compressedTexImage2D:te,compressedTexImage3D:se,texImage2D:be,texImage3D:Ve,updateUBOMapping:ct,uniformBlockBinding:je,texStorage2D:dt,texStorage3D:fe,texSubImage2D:ee,texSubImage3D:Pe,compressedTexSubImage2D:me,compressedTexSubImage3D:Te,scissor:$e,viewport:Ae,reset:xt}}function Rf(s,e,t,n){let i=K_(n);switch(t){case rp:return s*e;case ap:return s*e;case cp:return s*e*2;case Jh:return s*e/i.components*i.byteLength;case Qh:return s*e/i.components*i.byteLength;case lp:return s*e*2/i.components*i.byteLength;case eu:return s*e*2/i.components*i.byteLength;case op:return s*e*3/i.components*i.byteLength;case Sn:return s*e*4/i.components*i.byteLength;case tu:return s*e*4/i.components*i.byteLength;case Sa:case Ea:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*8;case wa:case Ta:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*16;case Fl:case kl:return Math.max(s,16)*Math.max(e,8)/4;case Ol:case Bl:return Math.max(s,8)*Math.max(e,8)/2;case zl:case Hl:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*8;case Vl:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*16;case Gl:return Math.floor((s+3)/4)*Math.floor((e+3)/4)*16;case Wl:return Math.floor((s+4)/5)*Math.floor((e+3)/4)*16;case $l:return Math.floor((s+4)/5)*Math.floor((e+4)/5)*16;case Xl:return Math.floor((s+5)/6)*Math.floor((e+4)/5)*16;case ql:return Math.floor((s+5)/6)*Math.floor((e+5)/6)*16;case Yl:return Math.floor((s+7)/8)*Math.floor((e+4)/5)*16;case Kl:return Math.floor((s+7)/8)*Math.floor((e+5)/6)*16;case jl:return Math.floor((s+7)/8)*Math.floor((e+7)/8)*16;case Zl:return Math.floor((s+9)/10)*Math.floor((e+4)/5)*16;case Jl:return Math.floor((s+9)/10)*Math.floor((e+5)/6)*16;case Ql:return Math.floor((s+9)/10)*Math.floor((e+7)/8)*16;case eh:return Math.floor((s+9)/10)*Math.floor((e+9)/10)*16;case th:return Math.floor((s+11)/12)*Math.floor((e+9)/10)*16;case nh:return Math.floor((s+11)/12)*Math.floor((e+11)/12)*16;case Aa:case ih:case sh:return Math.ceil(s/4)*Math.ceil(e/4)*16;case hp:case rh:return Math.ceil(s/4)*Math.ceil(e/4)*8;case oh:case ah:return Math.ceil(s/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}function K_(s){switch(s){case yi:case np:return{byteLength:1,components:1};case mo:case ip:case ws:return{byteLength:2,components:1};case jh:case Zh:return{byteLength:2,components:4};case xs:case Kh:case On:return{byteLength:4,components:1};case sp:return{byteLength:4,components:3}}throw new Error(`Unknown texture type ${s}.`)}function j_(s,e,t,n,i,r,o){let a=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,c=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),l=new ve,h=new WeakMap,u,d=new WeakMap,f=!1;try{f=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function g(I,S){return f?new OffscreenCanvas(I,S):go("canvas")}function _(I,S,G){let te=1,se=ze(I);if((se.width>G||se.height>G)&&(te=G/Math.max(se.width,se.height)),te<1)if(typeof HTMLImageElement<"u"&&I instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&I instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&I instanceof ImageBitmap||typeof VideoFrame<"u"&&I instanceof VideoFrame){let ee=Math.floor(te*se.width),Pe=Math.floor(te*se.height);u===void 0&&(u=g(ee,Pe));let me=S?g(ee,Pe):u;return me.width=ee,me.height=Pe,me.getContext("2d").drawImage(I,0,0,ee,Pe),console.warn("THREE.WebGLRenderer: Texture has been resized from ("+se.width+"x"+se.height+") to ("+ee+"x"+Pe+")."),me}else return"data"in I&&console.warn("THREE.WebGLRenderer: Image in DataTexture is too big ("+se.width+"x"+se.height+")."),I;return I}function y(I){return I.generateMipmaps}function m(I){s.generateMipmap(I)}function w(I){return I.isWebGLCubeRenderTarget?s.TEXTURE_CUBE_MAP:I.isWebGL3DRenderTarget?s.TEXTURE_3D:I.isWebGLArrayRenderTarget||I.isCompressedArrayTexture?s.TEXTURE_2D_ARRAY:s.TEXTURE_2D}function A(I,S,G,te,se=!1){if(I!==null){if(s[I]!==void 0)return s[I];console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '"+I+"'")}let ee=S;if(S===s.RED&&(G===s.FLOAT&&(ee=s.R32F),G===s.HALF_FLOAT&&(ee=s.R16F),G===s.UNSIGNED_BYTE&&(ee=s.R8)),S===s.RED_INTEGER&&(G===s.UNSIGNED_BYTE&&(ee=s.R8UI),G===s.UNSIGNED_SHORT&&(ee=s.R16UI),G===s.UNSIGNED_INT&&(ee=s.R32UI),G===s.BYTE&&(ee=s.R8I),G===s.SHORT&&(ee=s.R16I),G===s.INT&&(ee=s.R32I)),S===s.RG&&(G===s.FLOAT&&(ee=s.RG32F),G===s.HALF_FLOAT&&(ee=s.RG16F),G===s.UNSIGNED_BYTE&&(ee=s.RG8)),S===s.RG_INTEGER&&(G===s.UNSIGNED_BYTE&&(ee=s.RG8UI),G===s.UNSIGNED_SHORT&&(ee=s.RG16UI),G===s.UNSIGNED_INT&&(ee=s.RG32UI),G===s.BYTE&&(ee=s.RG8I),G===s.SHORT&&(ee=s.RG16I),G===s.INT&&(ee=s.RG32I)),S===s.RGB_INTEGER&&(G===s.UNSIGNED_BYTE&&(ee=s.RGB8UI),G===s.UNSIGNED_SHORT&&(ee=s.RGB16UI),G===s.UNSIGNED_INT&&(ee=s.RGB32UI),G===s.BYTE&&(ee=s.RGB8I),G===s.SHORT&&(ee=s.RGB16I),G===s.INT&&(ee=s.RGB32I)),S===s.RGBA_INTEGER&&(G===s.UNSIGNED_BYTE&&(ee=s.RGBA8UI),G===s.UNSIGNED_SHORT&&(ee=s.RGBA16UI),G===s.UNSIGNED_INT&&(ee=s.RGBA32UI),G===s.BYTE&&(ee=s.RGBA8I),G===s.SHORT&&(ee=s.RGBA16I),G===s.INT&&(ee=s.RGBA32I)),S===s.RGB&&G===s.UNSIGNED_INT_5_9_9_9_REV&&(ee=s.RGB9_E5),S===s.RGBA){let Pe=se?hc:ft.getTransfer(te);G===s.FLOAT&&(ee=s.RGBA32F),G===s.HALF_FLOAT&&(ee=s.RGBA16F),G===s.UNSIGNED_BYTE&&(ee=Pe===St?s.SRGB8_ALPHA8:s.RGBA8),G===s.UNSIGNED_SHORT_4_4_4_4&&(ee=s.RGBA4),G===s.UNSIGNED_SHORT_5_5_5_1&&(ee=s.RGB5_A1)}return(ee===s.R16F||ee===s.R32F||ee===s.RG16F||ee===s.RG32F||ee===s.RGBA16F||ee===s.RGBA32F)&&e.get("EXT_color_buffer_float"),ee}function M(I,S){let G;return I?S===null||S===xs||S===lr?G=s.DEPTH24_STENCIL8:S===On?G=s.DEPTH32F_STENCIL8:S===mo&&(G=s.DEPTH24_STENCIL8,console.warn("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):S===null||S===xs||S===lr?G=s.DEPTH_COMPONENT24:S===On?G=s.DEPTH_COMPONENT32F:S===mo&&(G=s.DEPTH_COMPONENT16),G}function L(I,S){return y(I)===!0||I.isFramebufferTexture&&I.minFilter!==tn&&I.minFilter!==hn?Math.log2(Math.max(S.width,S.height))+1:I.mipmaps!==void 0&&I.mipmaps.length>0?I.mipmaps.length:I.isCompressedTexture&&Array.isArray(I.image)?S.mipmaps.length:1}function P(I){let S=I.target;S.removeEventListener("dispose",P),B(S),S.isVideoTexture&&h.delete(S)}function D(I){let S=I.target;S.removeEventListener("dispose",D),T(S)}function B(I){let S=n.get(I);if(S.__webglInit===void 0)return;let G=I.source,te=d.get(G);if(te){let se=te[S.__cacheKey];se.usedTimes--,se.usedTimes===0&&R(I),Object.keys(te).length===0&&d.delete(G)}n.remove(I)}function R(I){let S=n.get(I);s.deleteTexture(S.__webglTexture);let G=I.source,te=d.get(G);delete te[S.__cacheKey],o.memory.textures--}function T(I){let S=n.get(I);if(I.depthTexture&&(I.depthTexture.dispose(),n.remove(I.depthTexture)),I.isWebGLCubeRenderTarget)for(let te=0;te<6;te++){if(Array.isArray(S.__webglFramebuffer[te]))for(let se=0;se<S.__webglFramebuffer[te].length;se++)s.deleteFramebuffer(S.__webglFramebuffer[te][se]);else s.deleteFramebuffer(S.__webglFramebuffer[te]);S.__webglDepthbuffer&&s.deleteRenderbuffer(S.__webglDepthbuffer[te])}else{if(Array.isArray(S.__webglFramebuffer))for(let te=0;te<S.__webglFramebuffer.length;te++)s.deleteFramebuffer(S.__webglFramebuffer[te]);else s.deleteFramebuffer(S.__webglFramebuffer);if(S.__webglDepthbuffer&&s.deleteRenderbuffer(S.__webglDepthbuffer),S.__webglMultisampledFramebuffer&&s.deleteFramebuffer(S.__webglMultisampledFramebuffer),S.__webglColorRenderbuffer)for(let te=0;te<S.__webglColorRenderbuffer.length;te++)S.__webglColorRenderbuffer[te]&&s.deleteRenderbuffer(S.__webglColorRenderbuffer[te]);S.__webglDepthRenderbuffer&&s.deleteRenderbuffer(S.__webglDepthRenderbuffer)}let G=I.textures;for(let te=0,se=G.length;te<se;te++){let ee=n.get(G[te]);ee.__webglTexture&&(s.deleteTexture(ee.__webglTexture),o.memory.textures--),n.remove(G[te])}n.remove(I)}let F=0;function $(){F=0}function W(){let I=F;return I>=i.maxTextures&&console.warn("THREE.WebGLTextures: Trying to use "+I+" texture units while this GPU supports only "+i.maxTextures),F+=1,I}function X(I){let S=[];return S.push(I.wrapS),S.push(I.wrapT),S.push(I.wrapR||0),S.push(I.magFilter),S.push(I.minFilter),S.push(I.anisotropy),S.push(I.internalFormat),S.push(I.format),S.push(I.type),S.push(I.generateMipmaps),S.push(I.premultiplyAlpha),S.push(I.flipY),S.push(I.unpackAlignment),S.push(I.colorSpace),S.join()}function J(I,S){let G=n.get(I);if(I.isVideoTexture&&De(I),I.isRenderTargetTexture===!1&&I.version>0&&G.__version!==I.version){let te=I.image;if(te===null)console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");else if(te.complete===!1)console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete");else{q(G,I,S);return}}t.bindTexture(s.TEXTURE_2D,G.__webglTexture,s.TEXTURE0+S)}function Z(I,S){let G=n.get(I);if(I.version>0&&G.__version!==I.version){q(G,I,S);return}t.bindTexture(s.TEXTURE_2D_ARRAY,G.__webglTexture,s.TEXTURE0+S)}function ue(I,S){let G=n.get(I);if(I.version>0&&G.__version!==I.version){q(G,I,S);return}t.bindTexture(s.TEXTURE_3D,G.__webglTexture,s.TEXTURE0+S)}function Y(I,S){let G=n.get(I);if(I.version>0&&G.__version!==I.version){ae(G,I,S);return}t.bindTexture(s.TEXTURE_CUBE_MAP,G.__webglTexture,s.TEXTURE0+S)}let K={[gi]:s.REPEAT,[fi]:s.CLAMP_TO_EDGE,[po]:s.MIRRORED_REPEAT},ne={[tn]:s.NEAREST,[Yh]:s.NEAREST_MIPMAP_NEAREST,[Qs]:s.NEAREST_MIPMAP_LINEAR,[hn]:s.LINEAR,[ao]:s.LINEAR_MIPMAP_NEAREST,[Xn]:s.LINEAR_MIPMAP_LINEAR},de={[k0]:s.NEVER,[$0]:s.ALWAYS,[z0]:s.LESS,[fp]:s.LEQUAL,[H0]:s.EQUAL,[W0]:s.GEQUAL,[V0]:s.GREATER,[G0]:s.NOTEQUAL};function we(I,S){if(S.type===On&&e.has("OES_texture_float_linear")===!1&&(S.magFilter===hn||S.magFilter===ao||S.magFilter===Qs||S.magFilter===Xn||S.minFilter===hn||S.minFilter===ao||S.minFilter===Qs||S.minFilter===Xn)&&console.warn("THREE.WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),s.texParameteri(I,s.TEXTURE_WRAP_S,K[S.wrapS]),s.texParameteri(I,s.TEXTURE_WRAP_T,K[S.wrapT]),(I===s.TEXTURE_3D||I===s.TEXTURE_2D_ARRAY)&&s.texParameteri(I,s.TEXTURE_WRAP_R,K[S.wrapR]),s.texParameteri(I,s.TEXTURE_MAG_FILTER,ne[S.magFilter]),s.texParameteri(I,s.TEXTURE_MIN_FILTER,ne[S.minFilter]),S.compareFunction&&(s.texParameteri(I,s.TEXTURE_COMPARE_MODE,s.COMPARE_REF_TO_TEXTURE),s.texParameteri(I,s.TEXTURE_COMPARE_FUNC,de[S.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(S.magFilter===tn||S.minFilter!==Qs&&S.minFilter!==Xn||S.type===On&&e.has("OES_texture_float_linear")===!1)return;if(S.anisotropy>1||n.get(S).__currentAnisotropy){let G=e.get("EXT_texture_filter_anisotropic");s.texParameterf(I,G.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(S.anisotropy,i.getMaxAnisotropy())),n.get(S).__currentAnisotropy=S.anisotropy}}}function He(I,S){let G=!1;I.__webglInit===void 0&&(I.__webglInit=!0,S.addEventListener("dispose",P));let te=S.source,se=d.get(te);se===void 0&&(se={},d.set(te,se));let ee=X(S);if(ee!==I.__cacheKey){se[ee]===void 0&&(se[ee]={texture:s.createTexture(),usedTimes:0},o.memory.textures++,G=!0),se[ee].usedTimes++;let Pe=se[I.__cacheKey];Pe!==void 0&&(se[I.__cacheKey].usedTimes--,Pe.usedTimes===0&&R(S)),I.__cacheKey=ee,I.__webglTexture=se[ee].texture}return G}function q(I,S,G){let te=s.TEXTURE_2D;(S.isDataArrayTexture||S.isCompressedArrayTexture)&&(te=s.TEXTURE_2D_ARRAY),S.isData3DTexture&&(te=s.TEXTURE_3D);let se=He(I,S),ee=S.source;t.bindTexture(te,I.__webglTexture,s.TEXTURE0+G);let Pe=n.get(ee);if(ee.version!==Pe.__version||se===!0){t.activeTexture(s.TEXTURE0+G);let me=ft.getPrimaries(ft.workingColorSpace),Te=S.colorSpace===ki?null:ft.getPrimaries(S.colorSpace),dt=S.colorSpace===ki||me===Te?s.NONE:s.BROWSER_DEFAULT_WEBGL;s.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,S.flipY),s.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,S.premultiplyAlpha),s.pixelStorei(s.UNPACK_ALIGNMENT,S.unpackAlignment),s.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,dt);let fe=_(S.image,!1,i.maxTextureSize);fe=gt(S,fe);let be=r.convert(S.format,S.colorSpace),Ve=r.convert(S.type),$e=A(S.internalFormat,be,Ve,S.colorSpace,S.isVideoTexture);we(te,S);let Ae,ct=S.mipmaps,je=S.isVideoTexture!==!0,xt=Pe.__version===void 0||se===!0,k=ee.dataReady,ye=L(S,fe);if(S.isDepthTexture)$e=M(S.format===hr,S.type),xt&&(je?t.texStorage2D(s.TEXTURE_2D,1,$e,fe.width,fe.height):t.texImage2D(s.TEXTURE_2D,0,$e,fe.width,fe.height,0,be,Ve,null));else if(S.isDataTexture)if(ct.length>0){je&&xt&&t.texStorage2D(s.TEXTURE_2D,ye,$e,ct[0].width,ct[0].height);for(let j=0,ie=ct.length;j<ie;j++)Ae=ct[j],je?k&&t.texSubImage2D(s.TEXTURE_2D,j,0,0,Ae.width,Ae.height,be,Ve,Ae.data):t.texImage2D(s.TEXTURE_2D,j,$e,Ae.width,Ae.height,0,be,Ve,Ae.data);S.generateMipmaps=!1}else je?(xt&&t.texStorage2D(s.TEXTURE_2D,ye,$e,fe.width,fe.height),k&&t.texSubImage2D(s.TEXTURE_2D,0,0,0,fe.width,fe.height,be,Ve,fe.data)):t.texImage2D(s.TEXTURE_2D,0,$e,fe.width,fe.height,0,be,Ve,fe.data);else if(S.isCompressedTexture)if(S.isCompressedArrayTexture){je&&xt&&t.texStorage3D(s.TEXTURE_2D_ARRAY,ye,$e,ct[0].width,ct[0].height,fe.depth);for(let j=0,ie=ct.length;j<ie;j++)if(Ae=ct[j],S.format!==Sn)if(be!==null)if(je){if(k)if(S.layerUpdates.size>0){let _e=Rf(Ae.width,Ae.height,S.format,S.type);for(let Me of S.layerUpdates){let Ze=Ae.data.subarray(Me*_e/Ae.data.BYTES_PER_ELEMENT,(Me+1)*_e/Ae.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(s.TEXTURE_2D_ARRAY,j,0,0,Me,Ae.width,Ae.height,1,be,Ze)}S.clearLayerUpdates()}else t.compressedTexSubImage3D(s.TEXTURE_2D_ARRAY,j,0,0,0,Ae.width,Ae.height,fe.depth,be,Ae.data)}else t.compressedTexImage3D(s.TEXTURE_2D_ARRAY,j,$e,Ae.width,Ae.height,fe.depth,0,Ae.data,0,0);else console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else je?k&&t.texSubImage3D(s.TEXTURE_2D_ARRAY,j,0,0,0,Ae.width,Ae.height,fe.depth,be,Ve,Ae.data):t.texImage3D(s.TEXTURE_2D_ARRAY,j,$e,Ae.width,Ae.height,fe.depth,0,be,Ve,Ae.data)}else{je&&xt&&t.texStorage2D(s.TEXTURE_2D,ye,$e,ct[0].width,ct[0].height);for(let j=0,ie=ct.length;j<ie;j++)Ae=ct[j],S.format!==Sn?be!==null?je?k&&t.compressedTexSubImage2D(s.TEXTURE_2D,j,0,0,Ae.width,Ae.height,be,Ae.data):t.compressedTexImage2D(s.TEXTURE_2D,j,$e,Ae.width,Ae.height,0,Ae.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):je?k&&t.texSubImage2D(s.TEXTURE_2D,j,0,0,Ae.width,Ae.height,be,Ve,Ae.data):t.texImage2D(s.TEXTURE_2D,j,$e,Ae.width,Ae.height,0,be,Ve,Ae.data)}else if(S.isDataArrayTexture)if(je){if(xt&&t.texStorage3D(s.TEXTURE_2D_ARRAY,ye,$e,fe.width,fe.height,fe.depth),k)if(S.layerUpdates.size>0){let j=Rf(fe.width,fe.height,S.format,S.type);for(let ie of S.layerUpdates){let _e=fe.data.subarray(ie*j/fe.data.BYTES_PER_ELEMENT,(ie+1)*j/fe.data.BYTES_PER_ELEMENT);t.texSubImage3D(s.TEXTURE_2D_ARRAY,0,0,0,ie,fe.width,fe.height,1,be,Ve,_e)}S.clearLayerUpdates()}else t.texSubImage3D(s.TEXTURE_2D_ARRAY,0,0,0,0,fe.width,fe.height,fe.depth,be,Ve,fe.data)}else t.texImage3D(s.TEXTURE_2D_ARRAY,0,$e,fe.width,fe.height,fe.depth,0,be,Ve,fe.data);else if(S.isData3DTexture)je?(xt&&t.texStorage3D(s.TEXTURE_3D,ye,$e,fe.width,fe.height,fe.depth),k&&t.texSubImage3D(s.TEXTURE_3D,0,0,0,0,fe.width,fe.height,fe.depth,be,Ve,fe.data)):t.texImage3D(s.TEXTURE_3D,0,$e,fe.width,fe.height,fe.depth,0,be,Ve,fe.data);else if(S.isFramebufferTexture){if(xt)if(je)t.texStorage2D(s.TEXTURE_2D,ye,$e,fe.width,fe.height);else{let j=fe.width,ie=fe.height;for(let _e=0;_e<ye;_e++)t.texImage2D(s.TEXTURE_2D,_e,$e,j,ie,0,be,Ve,null),j>>=1,ie>>=1}}else if(ct.length>0){if(je&&xt){let j=ze(ct[0]);t.texStorage2D(s.TEXTURE_2D,ye,$e,j.width,j.height)}for(let j=0,ie=ct.length;j<ie;j++)Ae=ct[j],je?k&&t.texSubImage2D(s.TEXTURE_2D,j,0,0,be,Ve,Ae):t.texImage2D(s.TEXTURE_2D,j,$e,be,Ve,Ae);S.generateMipmaps=!1}else if(je){if(xt){let j=ze(fe);t.texStorage2D(s.TEXTURE_2D,ye,$e,j.width,j.height)}k&&t.texSubImage2D(s.TEXTURE_2D,0,0,0,be,Ve,fe)}else t.texImage2D(s.TEXTURE_2D,0,$e,be,Ve,fe);y(S)&&m(te),Pe.__version=ee.version,S.onUpdate&&S.onUpdate(S)}I.__version=S.version}function ae(I,S,G){if(S.image.length!==6)return;let te=He(I,S),se=S.source;t.bindTexture(s.TEXTURE_CUBE_MAP,I.__webglTexture,s.TEXTURE0+G);let ee=n.get(se);if(se.version!==ee.__version||te===!0){t.activeTexture(s.TEXTURE0+G);let Pe=ft.getPrimaries(ft.workingColorSpace),me=S.colorSpace===ki?null:ft.getPrimaries(S.colorSpace),Te=S.colorSpace===ki||Pe===me?s.NONE:s.BROWSER_DEFAULT_WEBGL;s.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,S.flipY),s.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,S.premultiplyAlpha),s.pixelStorei(s.UNPACK_ALIGNMENT,S.unpackAlignment),s.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,Te);let dt=S.isCompressedTexture||S.image[0].isCompressedTexture,fe=S.image[0]&&S.image[0].isDataTexture,be=[];for(let ie=0;ie<6;ie++)!dt&&!fe?be[ie]=_(S.image[ie],!0,i.maxCubemapSize):be[ie]=fe?S.image[ie].image:S.image[ie],be[ie]=gt(S,be[ie]);let Ve=be[0],$e=r.convert(S.format,S.colorSpace),Ae=r.convert(S.type),ct=A(S.internalFormat,$e,Ae,S.colorSpace),je=S.isVideoTexture!==!0,xt=ee.__version===void 0||te===!0,k=se.dataReady,ye=L(S,Ve);we(s.TEXTURE_CUBE_MAP,S);let j;if(dt){je&&xt&&t.texStorage2D(s.TEXTURE_CUBE_MAP,ye,ct,Ve.width,Ve.height);for(let ie=0;ie<6;ie++){j=be[ie].mipmaps;for(let _e=0;_e<j.length;_e++){let Me=j[_e];S.format!==Sn?$e!==null?je?k&&t.compressedTexSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ie,_e,0,0,Me.width,Me.height,$e,Me.data):t.compressedTexImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ie,_e,ct,Me.width,Me.height,0,Me.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):je?k&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ie,_e,0,0,Me.width,Me.height,$e,Ae,Me.data):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ie,_e,ct,Me.width,Me.height,0,$e,Ae,Me.data)}}}else{if(j=S.mipmaps,je&&xt){j.length>0&&ye++;let ie=ze(be[0]);t.texStorage2D(s.TEXTURE_CUBE_MAP,ye,ct,ie.width,ie.height)}for(let ie=0;ie<6;ie++)if(fe){je?k&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ie,0,0,0,be[ie].width,be[ie].height,$e,Ae,be[ie].data):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ie,0,ct,be[ie].width,be[ie].height,0,$e,Ae,be[ie].data);for(let _e=0;_e<j.length;_e++){let Ze=j[_e].image[ie].image;je?k&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ie,_e+1,0,0,Ze.width,Ze.height,$e,Ae,Ze.data):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ie,_e+1,ct,Ze.width,Ze.height,0,$e,Ae,Ze.data)}}else{je?k&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ie,0,0,0,$e,Ae,be[ie]):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ie,0,ct,$e,Ae,be[ie]);for(let _e=0;_e<j.length;_e++){let Me=j[_e];je?k&&t.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ie,_e+1,0,0,$e,Ae,Me.image[ie]):t.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+ie,_e+1,ct,$e,Ae,Me.image[ie])}}}y(S)&&m(s.TEXTURE_CUBE_MAP),ee.__version=se.version,S.onUpdate&&S.onUpdate(S)}I.__version=S.version}function Ee(I,S,G,te,se,ee){let Pe=r.convert(G.format,G.colorSpace),me=r.convert(G.type),Te=A(G.internalFormat,Pe,me,G.colorSpace),dt=n.get(S),fe=n.get(G);if(fe.__renderTarget=S,!dt.__hasExternalTextures){let be=Math.max(1,S.width>>ee),Ve=Math.max(1,S.height>>ee);se===s.TEXTURE_3D||se===s.TEXTURE_2D_ARRAY?t.texImage3D(se,ee,Te,be,Ve,S.depth,0,Pe,me,null):t.texImage2D(se,ee,Te,be,Ve,0,Pe,me,null)}t.bindFramebuffer(s.FRAMEBUFFER,I),it(S)?a.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,te,se,fe.__webglTexture,0,at(S)):(se===s.TEXTURE_2D||se>=s.TEXTURE_CUBE_MAP_POSITIVE_X&&se<=s.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&s.framebufferTexture2D(s.FRAMEBUFFER,te,se,fe.__webglTexture,ee),t.bindFramebuffer(s.FRAMEBUFFER,null)}function pe(I,S,G){if(s.bindRenderbuffer(s.RENDERBUFFER,I),S.depthBuffer){let te=S.depthTexture,se=te&&te.isDepthTexture?te.type:null,ee=M(S.stencilBuffer,se),Pe=S.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,me=at(S);it(S)?a.renderbufferStorageMultisampleEXT(s.RENDERBUFFER,me,ee,S.width,S.height):G?s.renderbufferStorageMultisample(s.RENDERBUFFER,me,ee,S.width,S.height):s.renderbufferStorage(s.RENDERBUFFER,ee,S.width,S.height),s.framebufferRenderbuffer(s.FRAMEBUFFER,Pe,s.RENDERBUFFER,I)}else{let te=S.textures;for(let se=0;se<te.length;se++){let ee=te[se],Pe=r.convert(ee.format,ee.colorSpace),me=r.convert(ee.type),Te=A(ee.internalFormat,Pe,me,ee.colorSpace),dt=at(S);G&&it(S)===!1?s.renderbufferStorageMultisample(s.RENDERBUFFER,dt,Te,S.width,S.height):it(S)?a.renderbufferStorageMultisampleEXT(s.RENDERBUFFER,dt,Te,S.width,S.height):s.renderbufferStorage(s.RENDERBUFFER,Te,S.width,S.height)}}s.bindRenderbuffer(s.RENDERBUFFER,null)}function Ce(I,S){if(S&&S.isWebGLCubeRenderTarget)throw new Error("Depth Texture with cube render targets is not supported");if(t.bindFramebuffer(s.FRAMEBUFFER,I),!(S.depthTexture&&S.depthTexture.isDepthTexture))throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");let te=n.get(S.depthTexture);te.__renderTarget=S,(!te.__webglTexture||S.depthTexture.image.width!==S.width||S.depthTexture.image.height!==S.height)&&(S.depthTexture.image.width=S.width,S.depthTexture.image.height=S.height,S.depthTexture.needsUpdate=!0),J(S.depthTexture,0);let se=te.__webglTexture,ee=at(S);if(S.depthTexture.format===ir)it(S)?a.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,s.DEPTH_ATTACHMENT,s.TEXTURE_2D,se,0,ee):s.framebufferTexture2D(s.FRAMEBUFFER,s.DEPTH_ATTACHMENT,s.TEXTURE_2D,se,0);else if(S.depthTexture.format===hr)it(S)?a.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,s.DEPTH_STENCIL_ATTACHMENT,s.TEXTURE_2D,se,0,ee):s.framebufferTexture2D(s.FRAMEBUFFER,s.DEPTH_STENCIL_ATTACHMENT,s.TEXTURE_2D,se,0);else throw new Error("Unknown depthTexture format")}function Xe(I){let S=n.get(I),G=I.isWebGLCubeRenderTarget===!0;if(S.__boundDepthTexture!==I.depthTexture){let te=I.depthTexture;if(S.__depthDisposeCallback&&S.__depthDisposeCallback(),te){let se=()=>{delete S.__boundDepthTexture,delete S.__depthDisposeCallback,te.removeEventListener("dispose",se)};te.addEventListener("dispose",se),S.__depthDisposeCallback=se}S.__boundDepthTexture=te}if(I.depthTexture&&!S.__autoAllocateDepthBuffer){if(G)throw new Error("target.depthTexture not supported in Cube render targets");Ce(S.__webglFramebuffer,I)}else if(G){S.__webglDepthbuffer=[];for(let te=0;te<6;te++)if(t.bindFramebuffer(s.FRAMEBUFFER,S.__webglFramebuffer[te]),S.__webglDepthbuffer[te]===void 0)S.__webglDepthbuffer[te]=s.createRenderbuffer(),pe(S.__webglDepthbuffer[te],I,!1);else{let se=I.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,ee=S.__webglDepthbuffer[te];s.bindRenderbuffer(s.RENDERBUFFER,ee),s.framebufferRenderbuffer(s.FRAMEBUFFER,se,s.RENDERBUFFER,ee)}}else if(t.bindFramebuffer(s.FRAMEBUFFER,S.__webglFramebuffer),S.__webglDepthbuffer===void 0)S.__webglDepthbuffer=s.createRenderbuffer(),pe(S.__webglDepthbuffer,I,!1);else{let te=I.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,se=S.__webglDepthbuffer;s.bindRenderbuffer(s.RENDERBUFFER,se),s.framebufferRenderbuffer(s.FRAMEBUFFER,te,s.RENDERBUFFER,se)}t.bindFramebuffer(s.FRAMEBUFFER,null)}function Ke(I,S,G){let te=n.get(I);S!==void 0&&Ee(te.__webglFramebuffer,I,I.texture,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,0),G!==void 0&&Xe(I)}function et(I){let S=I.texture,G=n.get(I),te=n.get(S);I.addEventListener("dispose",D);let se=I.textures,ee=I.isWebGLCubeRenderTarget===!0,Pe=se.length>1;if(Pe||(te.__webglTexture===void 0&&(te.__webglTexture=s.createTexture()),te.__version=S.version,o.memory.textures++),ee){G.__webglFramebuffer=[];for(let me=0;me<6;me++)if(S.mipmaps&&S.mipmaps.length>0){G.__webglFramebuffer[me]=[];for(let Te=0;Te<S.mipmaps.length;Te++)G.__webglFramebuffer[me][Te]=s.createFramebuffer()}else G.__webglFramebuffer[me]=s.createFramebuffer()}else{if(S.mipmaps&&S.mipmaps.length>0){G.__webglFramebuffer=[];for(let me=0;me<S.mipmaps.length;me++)G.__webglFramebuffer[me]=s.createFramebuffer()}else G.__webglFramebuffer=s.createFramebuffer();if(Pe)for(let me=0,Te=se.length;me<Te;me++){let dt=n.get(se[me]);dt.__webglTexture===void 0&&(dt.__webglTexture=s.createTexture(),o.memory.textures++)}if(I.samples>0&&it(I)===!1){G.__webglMultisampledFramebuffer=s.createFramebuffer(),G.__webglColorRenderbuffer=[],t.bindFramebuffer(s.FRAMEBUFFER,G.__webglMultisampledFramebuffer);for(let me=0;me<se.length;me++){let Te=se[me];G.__webglColorRenderbuffer[me]=s.createRenderbuffer(),s.bindRenderbuffer(s.RENDERBUFFER,G.__webglColorRenderbuffer[me]);let dt=r.convert(Te.format,Te.colorSpace),fe=r.convert(Te.type),be=A(Te.internalFormat,dt,fe,Te.colorSpace,I.isXRRenderTarget===!0),Ve=at(I);s.renderbufferStorageMultisample(s.RENDERBUFFER,Ve,be,I.width,I.height),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+me,s.RENDERBUFFER,G.__webglColorRenderbuffer[me])}s.bindRenderbuffer(s.RENDERBUFFER,null),I.depthBuffer&&(G.__webglDepthRenderbuffer=s.createRenderbuffer(),pe(G.__webglDepthRenderbuffer,I,!0)),t.bindFramebuffer(s.FRAMEBUFFER,null)}}if(ee){t.bindTexture(s.TEXTURE_CUBE_MAP,te.__webglTexture),we(s.TEXTURE_CUBE_MAP,S);for(let me=0;me<6;me++)if(S.mipmaps&&S.mipmaps.length>0)for(let Te=0;Te<S.mipmaps.length;Te++)Ee(G.__webglFramebuffer[me][Te],I,S,s.COLOR_ATTACHMENT0,s.TEXTURE_CUBE_MAP_POSITIVE_X+me,Te);else Ee(G.__webglFramebuffer[me],I,S,s.COLOR_ATTACHMENT0,s.TEXTURE_CUBE_MAP_POSITIVE_X+me,0);y(S)&&m(s.TEXTURE_CUBE_MAP),t.unbindTexture()}else if(Pe){for(let me=0,Te=se.length;me<Te;me++){let dt=se[me],fe=n.get(dt);t.bindTexture(s.TEXTURE_2D,fe.__webglTexture),we(s.TEXTURE_2D,dt),Ee(G.__webglFramebuffer,I,dt,s.COLOR_ATTACHMENT0+me,s.TEXTURE_2D,0),y(dt)&&m(s.TEXTURE_2D)}t.unbindTexture()}else{let me=s.TEXTURE_2D;if((I.isWebGL3DRenderTarget||I.isWebGLArrayRenderTarget)&&(me=I.isWebGL3DRenderTarget?s.TEXTURE_3D:s.TEXTURE_2D_ARRAY),t.bindTexture(me,te.__webglTexture),we(me,S),S.mipmaps&&S.mipmaps.length>0)for(let Te=0;Te<S.mipmaps.length;Te++)Ee(G.__webglFramebuffer[Te],I,S,s.COLOR_ATTACHMENT0,me,Te);else Ee(G.__webglFramebuffer,I,S,s.COLOR_ATTACHMENT0,me,0);y(S)&&m(me),t.unbindTexture()}I.depthBuffer&&Xe(I)}function ot(I){let S=I.textures;for(let G=0,te=S.length;G<te;G++){let se=S[G];if(y(se)){let ee=w(I),Pe=n.get(se).__webglTexture;t.bindTexture(ee,Pe),m(ee),t.unbindTexture()}}}let Nt=[],V=[];function Wt(I){if(I.samples>0){if(it(I)===!1){let S=I.textures,G=I.width,te=I.height,se=s.COLOR_BUFFER_BIT,ee=I.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,Pe=n.get(I),me=S.length>1;if(me)for(let Te=0;Te<S.length;Te++)t.bindFramebuffer(s.FRAMEBUFFER,Pe.__webglMultisampledFramebuffer),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+Te,s.RENDERBUFFER,null),t.bindFramebuffer(s.FRAMEBUFFER,Pe.__webglFramebuffer),s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0+Te,s.TEXTURE_2D,null,0);t.bindFramebuffer(s.READ_FRAMEBUFFER,Pe.__webglMultisampledFramebuffer),t.bindFramebuffer(s.DRAW_FRAMEBUFFER,Pe.__webglFramebuffer);for(let Te=0;Te<S.length;Te++){if(I.resolveDepthBuffer&&(I.depthBuffer&&(se|=s.DEPTH_BUFFER_BIT),I.stencilBuffer&&I.resolveStencilBuffer&&(se|=s.STENCIL_BUFFER_BIT)),me){s.framebufferRenderbuffer(s.READ_FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.RENDERBUFFER,Pe.__webglColorRenderbuffer[Te]);let dt=n.get(S[Te]).__webglTexture;s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,dt,0)}s.blitFramebuffer(0,0,G,te,0,0,G,te,se,s.NEAREST),c===!0&&(Nt.length=0,V.length=0,Nt.push(s.COLOR_ATTACHMENT0+Te),I.depthBuffer&&I.resolveDepthBuffer===!1&&(Nt.push(ee),V.push(ee),s.invalidateFramebuffer(s.DRAW_FRAMEBUFFER,V)),s.invalidateFramebuffer(s.READ_FRAMEBUFFER,Nt))}if(t.bindFramebuffer(s.READ_FRAMEBUFFER,null),t.bindFramebuffer(s.DRAW_FRAMEBUFFER,null),me)for(let Te=0;Te<S.length;Te++){t.bindFramebuffer(s.FRAMEBUFFER,Pe.__webglMultisampledFramebuffer),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+Te,s.RENDERBUFFER,Pe.__webglColorRenderbuffer[Te]);let dt=n.get(S[Te]).__webglTexture;t.bindFramebuffer(s.FRAMEBUFFER,Pe.__webglFramebuffer),s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0+Te,s.TEXTURE_2D,dt,0)}t.bindFramebuffer(s.DRAW_FRAMEBUFFER,Pe.__webglMultisampledFramebuffer)}else if(I.depthBuffer&&I.resolveDepthBuffer===!1&&c){let S=I.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT;s.invalidateFramebuffer(s.DRAW_FRAMEBUFFER,[S])}}}function at(I){return Math.min(i.maxSamples,I.samples)}function it(I){let S=n.get(I);return I.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&S.__useRenderToTexture!==!1}function De(I){let S=o.render.frame;h.get(I)!==S&&(h.set(I,S),I.update())}function gt(I,S){let G=I.colorSpace,te=I.format,se=I.type;return I.isCompressedTexture===!0||I.isVideoTexture===!0||G!==nn&&G!==ki&&(ft.getTransfer(G)===St?(te!==Sn||se!==yi)&&console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):console.error("THREE.WebGLTextures: Unsupported texture color space:",G)),S}function ze(I){return typeof HTMLImageElement<"u"&&I instanceof HTMLImageElement?(l.width=I.naturalWidth||I.width,l.height=I.naturalHeight||I.height):typeof VideoFrame<"u"&&I instanceof VideoFrame?(l.width=I.displayWidth,l.height=I.displayHeight):(l.width=I.width,l.height=I.height),l}this.allocateTextureUnit=W,this.resetTextureUnits=$,this.setTexture2D=J,this.setTexture2DArray=Z,this.setTexture3D=ue,this.setTextureCube=Y,this.rebindTextures=Ke,this.setupRenderTarget=et,this.updateRenderTargetMipmap=ot,this.updateMultisampleRenderTarget=Wt,this.setupDepthRenderbuffer=Xe,this.setupFrameBufferTexture=Ee,this.useMultisampledRTT=it}function Z_(s,e){function t(n,i=ki){let r,o=ft.getTransfer(i);if(n===yi)return s.UNSIGNED_BYTE;if(n===jh)return s.UNSIGNED_SHORT_4_4_4_4;if(n===Zh)return s.UNSIGNED_SHORT_5_5_5_1;if(n===sp)return s.UNSIGNED_INT_5_9_9_9_REV;if(n===np)return s.BYTE;if(n===ip)return s.SHORT;if(n===mo)return s.UNSIGNED_SHORT;if(n===Kh)return s.INT;if(n===xs)return s.UNSIGNED_INT;if(n===On)return s.FLOAT;if(n===ws)return s.HALF_FLOAT;if(n===rp)return s.ALPHA;if(n===op)return s.RGB;if(n===Sn)return s.RGBA;if(n===ap)return s.LUMINANCE;if(n===cp)return s.LUMINANCE_ALPHA;if(n===ir)return s.DEPTH_COMPONENT;if(n===hr)return s.DEPTH_STENCIL;if(n===Jh)return s.RED;if(n===Qh)return s.RED_INTEGER;if(n===lp)return s.RG;if(n===eu)return s.RG_INTEGER;if(n===tu)return s.RGBA_INTEGER;if(n===Sa||n===Ea||n===wa||n===Ta)if(o===St)if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(n===Sa)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===Ea)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===wa)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===Ta)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=e.get("WEBGL_compressed_texture_s3tc"),r!==null){if(n===Sa)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===Ea)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===wa)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===Ta)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===Ol||n===Fl||n===Bl||n===kl)if(r=e.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(n===Ol)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===Fl)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===Bl)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===kl)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===zl||n===Hl||n===Vl)if(r=e.get("WEBGL_compressed_texture_etc"),r!==null){if(n===zl||n===Hl)return o===St?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(n===Vl)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC}else return null;if(n===Gl||n===Wl||n===$l||n===Xl||n===ql||n===Yl||n===Kl||n===jl||n===Zl||n===Jl||n===Ql||n===eh||n===th||n===nh)if(r=e.get("WEBGL_compressed_texture_astc"),r!==null){if(n===Gl)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===Wl)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===$l)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===Xl)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===ql)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===Yl)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===Kl)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===jl)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===Zl)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===Jl)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===Ql)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===eh)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===th)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===nh)return o===St?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===Aa||n===ih||n===sh)if(r=e.get("EXT_texture_compression_bptc"),r!==null){if(n===Aa)return o===St?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===ih)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===sh)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===hp||n===rh||n===oh||n===ah)if(r=e.get("EXT_texture_compression_rgtc"),r!==null){if(n===Aa)return r.COMPRESSED_RED_RGTC1_EXT;if(n===rh)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===oh)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===ah)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===lr?s.UNSIGNED_INT_24_8:s[n]!==void 0?s[n]:null}return{convert:t}}var _h=class extends zt{constructor(e=[]){super(),this.isArrayCamera=!0,this.cameras=e}},Qt=class extends Lt{constructor(){super(),this.isGroup=!0,this.type="Group"}},J_={type:"move"},ho=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new Qt,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new Qt,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new C,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new C),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new Qt,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new C,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new C),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,n){let i=null,r=null,o=null,a=this._targetRay,c=this._grip,l=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(l&&e.hand){o=!0;for(let _ of e.hand.values()){let y=t.getJointPose(_,n),m=this._getHandJoint(l,_);y!==null&&(m.matrix.fromArray(y.transform.matrix),m.matrix.decompose(m.position,m.rotation,m.scale),m.matrixWorldNeedsUpdate=!0,m.jointRadius=y.radius),m.visible=y!==null}let h=l.joints["index-finger-tip"],u=l.joints["thumb-tip"],d=h.position.distanceTo(u.position),f=.02,g=.005;l.inputState.pinching&&d>f+g?(l.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!l.inputState.pinching&&d<=f-g&&(l.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else c!==null&&e.gripSpace&&(r=t.getPose(e.gripSpace,n),r!==null&&(c.matrix.fromArray(r.transform.matrix),c.matrix.decompose(c.position,c.rotation,c.scale),c.matrixWorldNeedsUpdate=!0,r.linearVelocity?(c.hasLinearVelocity=!0,c.linearVelocity.copy(r.linearVelocity)):c.hasLinearVelocity=!1,r.angularVelocity?(c.hasAngularVelocity=!0,c.angularVelocity.copy(r.angularVelocity)):c.hasAngularVelocity=!1));a!==null&&(i=t.getPose(e.targetRaySpace,n),i===null&&r!==null&&(i=r),i!==null&&(a.matrix.fromArray(i.transform.matrix),a.matrix.decompose(a.position,a.rotation,a.scale),a.matrixWorldNeedsUpdate=!0,i.linearVelocity?(a.hasLinearVelocity=!0,a.linearVelocity.copy(i.linearVelocity)):a.hasLinearVelocity=!1,i.angularVelocity?(a.hasAngularVelocity=!0,a.angularVelocity.copy(i.angularVelocity)):a.hasAngularVelocity=!1,this.dispatchEvent(J_)))}return a!==null&&(a.visible=i!==null),c!==null&&(c.visible=r!==null),l!==null&&(l.visible=o!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let n=new Qt;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}},Q_=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,eM=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,Mh=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t,n){if(this.texture===null){let i=new qt,r=e.properties.get(i);r.__webglTexture=t.texture,(t.depthNear!=n.depthNear||t.depthFar!=n.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=i}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,n=new wn({vertexShader:Q_,fragmentShader:eM,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new ht(new _i(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},bh=class extends xi{constructor(e,t){super();let n=this,i=null,r=1,o=null,a="local-floor",c=1,l=null,h=null,u=null,d=null,f=null,g=null,_=new Mh,y=t.getContextAttributes(),m=null,w=null,A=[],M=[],L=new ve,P=null,D=new zt;D.viewport=new yt;let B=new zt;B.viewport=new yt;let R=[D,B],T=new _h,F=null,$=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(q){let ae=A[q];return ae===void 0&&(ae=new ho,A[q]=ae),ae.getTargetRaySpace()},this.getControllerGrip=function(q){let ae=A[q];return ae===void 0&&(ae=new ho,A[q]=ae),ae.getGripSpace()},this.getHand=function(q){let ae=A[q];return ae===void 0&&(ae=new ho,A[q]=ae),ae.getHandSpace()};function W(q){let ae=M.indexOf(q.inputSource);if(ae===-1)return;let Ee=A[ae];Ee!==void 0&&(Ee.update(q.inputSource,q.frame,l||o),Ee.dispatchEvent({type:q.type,data:q.inputSource}))}function X(){i.removeEventListener("select",W),i.removeEventListener("selectstart",W),i.removeEventListener("selectend",W),i.removeEventListener("squeeze",W),i.removeEventListener("squeezestart",W),i.removeEventListener("squeezeend",W),i.removeEventListener("end",X),i.removeEventListener("inputsourceschange",J);for(let q=0;q<A.length;q++){let ae=M[q];ae!==null&&(M[q]=null,A[q].disconnect(ae))}F=null,$=null,_.reset(),e.setRenderTarget(m),f=null,d=null,u=null,i=null,w=null,He.stop(),n.isPresenting=!1,e.setPixelRatio(P),e.setSize(L.width,L.height,!1),n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(q){r=q,n.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(q){a=q,n.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return l||o},this.setReferenceSpace=function(q){l=q},this.getBaseLayer=function(){return d!==null?d:f},this.getBinding=function(){return u},this.getFrame=function(){return g},this.getSession=function(){return i},this.setSession=async function(q){if(i=q,i!==null){if(m=e.getRenderTarget(),i.addEventListener("select",W),i.addEventListener("selectstart",W),i.addEventListener("selectend",W),i.addEventListener("squeeze",W),i.addEventListener("squeezestart",W),i.addEventListener("squeezeend",W),i.addEventListener("end",X),i.addEventListener("inputsourceschange",J),y.xrCompatible!==!0&&await t.makeXRCompatible(),P=e.getPixelRatio(),e.getSize(L),i.renderState.layers===void 0){let ae={antialias:y.antialias,alpha:!0,depth:y.depth,stencil:y.stencil,framebufferScaleFactor:r};f=new XRWebGLLayer(i,t,ae),i.updateRenderState({baseLayer:f}),e.setPixelRatio(1),e.setSize(f.framebufferWidth,f.framebufferHeight,!1),w=new vi(f.framebufferWidth,f.framebufferHeight,{format:Sn,type:yi,colorSpace:e.outputColorSpace,stencilBuffer:y.stencil})}else{let ae=null,Ee=null,pe=null;y.depth&&(pe=y.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,ae=y.stencil?hr:ir,Ee=y.stencil?lr:xs);let Ce={colorFormat:t.RGBA8,depthFormat:pe,scaleFactor:r};u=new XRWebGLBinding(i,t),d=u.createProjectionLayer(Ce),i.updateRenderState({layers:[d]}),e.setPixelRatio(1),e.setSize(d.textureWidth,d.textureHeight,!1),w=new vi(d.textureWidth,d.textureHeight,{format:Sn,type:yi,depthTexture:new Oa(d.textureWidth,d.textureHeight,Ee,void 0,void 0,void 0,void 0,void 0,void 0,ae),stencilBuffer:y.stencil,colorSpace:e.outputColorSpace,samples:y.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1})}w.isXRRenderTarget=!0,this.setFoveation(c),l=null,o=await i.requestReferenceSpace(a),He.setContext(i),He.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(i!==null)return i.environmentBlendMode},this.getDepthTexture=function(){return _.getDepthTexture()};function J(q){for(let ae=0;ae<q.removed.length;ae++){let Ee=q.removed[ae],pe=M.indexOf(Ee);pe>=0&&(M[pe]=null,A[pe].disconnect(Ee))}for(let ae=0;ae<q.added.length;ae++){let Ee=q.added[ae],pe=M.indexOf(Ee);if(pe===-1){for(let Xe=0;Xe<A.length;Xe++)if(Xe>=M.length){M.push(Ee),pe=Xe;break}else if(M[Xe]===null){M[Xe]=Ee,pe=Xe;break}if(pe===-1)break}let Ce=A[pe];Ce&&Ce.connect(Ee)}}let Z=new C,ue=new C;function Y(q,ae,Ee){Z.setFromMatrixPosition(ae.matrixWorld),ue.setFromMatrixPosition(Ee.matrixWorld);let pe=Z.distanceTo(ue),Ce=ae.projectionMatrix.elements,Xe=Ee.projectionMatrix.elements,Ke=Ce[14]/(Ce[10]-1),et=Ce[14]/(Ce[10]+1),ot=(Ce[9]+1)/Ce[5],Nt=(Ce[9]-1)/Ce[5],V=(Ce[8]-1)/Ce[0],Wt=(Xe[8]+1)/Xe[0],at=Ke*V,it=Ke*Wt,De=pe/(-V+Wt),gt=De*-V;if(ae.matrixWorld.decompose(q.position,q.quaternion,q.scale),q.translateX(gt),q.translateZ(De),q.matrixWorld.compose(q.position,q.quaternion,q.scale),q.matrixWorldInverse.copy(q.matrixWorld).invert(),Ce[10]===-1)q.projectionMatrix.copy(ae.projectionMatrix),q.projectionMatrixInverse.copy(ae.projectionMatrixInverse);else{let ze=Ke+De,I=et+De,S=at-gt,G=it+(pe-gt),te=ot*et/I*ze,se=Nt*et/I*ze;q.projectionMatrix.makePerspective(S,G,te,se,ze,I),q.projectionMatrixInverse.copy(q.projectionMatrix).invert()}}function K(q,ae){ae===null?q.matrixWorld.copy(q.matrix):q.matrixWorld.multiplyMatrices(ae.matrixWorld,q.matrix),q.matrixWorldInverse.copy(q.matrixWorld).invert()}this.updateCamera=function(q){if(i===null)return;let ae=q.near,Ee=q.far;_.texture!==null&&(_.depthNear>0&&(ae=_.depthNear),_.depthFar>0&&(Ee=_.depthFar)),T.near=B.near=D.near=ae,T.far=B.far=D.far=Ee,(F!==T.near||$!==T.far)&&(i.updateRenderState({depthNear:T.near,depthFar:T.far}),F=T.near,$=T.far),D.layers.mask=q.layers.mask|2,B.layers.mask=q.layers.mask|4,T.layers.mask=D.layers.mask|B.layers.mask;let pe=q.parent,Ce=T.cameras;K(T,pe);for(let Xe=0;Xe<Ce.length;Xe++)K(Ce[Xe],pe);Ce.length===2?Y(T,D,B):T.projectionMatrix.copy(D.projectionMatrix),ne(q,T,pe)};function ne(q,ae,Ee){Ee===null?q.matrix.copy(ae.matrixWorld):(q.matrix.copy(Ee.matrixWorld),q.matrix.invert(),q.matrix.multiply(ae.matrixWorld)),q.matrix.decompose(q.position,q.quaternion,q.scale),q.updateMatrixWorld(!0),q.projectionMatrix.copy(ae.projectionMatrix),q.projectionMatrixInverse.copy(ae.projectionMatrixInverse),q.isPerspectiveCamera&&(q.fov=fr*2*Math.atan(1/q.projectionMatrix.elements[5]),q.zoom=1)}this.getCamera=function(){return T},this.getFoveation=function(){if(!(d===null&&f===null))return c},this.setFoveation=function(q){c=q,d!==null&&(d.fixedFoveation=q),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=q)},this.hasDepthSensing=function(){return _.texture!==null},this.getDepthSensingMesh=function(){return _.getMesh(T)};let de=null;function we(q,ae){if(h=ae.getViewerPose(l||o),g=ae,h!==null){let Ee=h.views;f!==null&&(e.setRenderTargetFramebuffer(w,f.framebuffer),e.setRenderTarget(w));let pe=!1;Ee.length!==T.cameras.length&&(T.cameras.length=0,pe=!0);for(let Xe=0;Xe<Ee.length;Xe++){let Ke=Ee[Xe],et=null;if(f!==null)et=f.getViewport(Ke);else{let Nt=u.getViewSubImage(d,Ke);et=Nt.viewport,Xe===0&&(e.setRenderTargetTextures(w,Nt.colorTexture,d.ignoreDepthValues?void 0:Nt.depthStencilTexture),e.setRenderTarget(w))}let ot=R[Xe];ot===void 0&&(ot=new zt,ot.layers.enable(Xe),ot.viewport=new yt,R[Xe]=ot),ot.matrix.fromArray(Ke.transform.matrix),ot.matrix.decompose(ot.position,ot.quaternion,ot.scale),ot.projectionMatrix.fromArray(Ke.projectionMatrix),ot.projectionMatrixInverse.copy(ot.projectionMatrix).invert(),ot.viewport.set(et.x,et.y,et.width,et.height),Xe===0&&(T.matrix.copy(ot.matrix),T.matrix.decompose(T.position,T.quaternion,T.scale)),pe===!0&&T.cameras.push(ot)}let Ce=i.enabledFeatures;if(Ce&&Ce.includes("depth-sensing")){let Xe=u.getDepthInformation(Ee[0]);Xe&&Xe.isValid&&Xe.texture&&_.init(e,Xe,i.renderState)}}for(let Ee=0;Ee<A.length;Ee++){let pe=M[Ee],Ce=A[Ee];pe!==null&&Ce!==void 0&&Ce.update(pe,ae,l||o)}de&&de(q,ae),ae.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:ae}),g=null}let He=new yp;He.setAnimationLoop(we),this.setAnimationLoop=function(q){de=q},this.dispose=function(){}}},fs=new Kn,tM=new Ye;function nM(s,e){function t(y,m){y.matrixAutoUpdate===!0&&y.updateMatrix(),m.value.copy(y.matrix)}function n(y,m){m.color.getRGB(y.fogColor.value,gp(s)),m.isFog?(y.fogNear.value=m.near,y.fogFar.value=m.far):m.isFogExp2&&(y.fogDensity.value=m.density)}function i(y,m,w,A,M){m.isMeshBasicMaterial||m.isMeshLambertMaterial?r(y,m):m.isMeshToonMaterial?(r(y,m),u(y,m)):m.isMeshPhongMaterial?(r(y,m),h(y,m)):m.isMeshStandardMaterial?(r(y,m),d(y,m),m.isMeshPhysicalMaterial&&f(y,m,M)):m.isMeshMatcapMaterial?(r(y,m),g(y,m)):m.isMeshDepthMaterial?r(y,m):m.isMeshDistanceMaterial?(r(y,m),_(y,m)):m.isMeshNormalMaterial?r(y,m):m.isLineBasicMaterial?(o(y,m),m.isLineDashedMaterial&&a(y,m)):m.isPointsMaterial?c(y,m,w,A):m.isSpriteMaterial?l(y,m):m.isShadowMaterial?(y.color.value.copy(m.color),y.opacity.value=m.opacity):m.isShaderMaterial&&(m.uniformsNeedUpdate=!1)}function r(y,m){y.opacity.value=m.opacity,m.color&&y.diffuse.value.copy(m.color),m.emissive&&y.emissive.value.copy(m.emissive).multiplyScalar(m.emissiveIntensity),m.map&&(y.map.value=m.map,t(m.map,y.mapTransform)),m.alphaMap&&(y.alphaMap.value=m.alphaMap,t(m.alphaMap,y.alphaMapTransform)),m.bumpMap&&(y.bumpMap.value=m.bumpMap,t(m.bumpMap,y.bumpMapTransform),y.bumpScale.value=m.bumpScale,m.side===en&&(y.bumpScale.value*=-1)),m.normalMap&&(y.normalMap.value=m.normalMap,t(m.normalMap,y.normalMapTransform),y.normalScale.value.copy(m.normalScale),m.side===en&&y.normalScale.value.negate()),m.displacementMap&&(y.displacementMap.value=m.displacementMap,t(m.displacementMap,y.displacementMapTransform),y.displacementScale.value=m.displacementScale,y.displacementBias.value=m.displacementBias),m.emissiveMap&&(y.emissiveMap.value=m.emissiveMap,t(m.emissiveMap,y.emissiveMapTransform)),m.specularMap&&(y.specularMap.value=m.specularMap,t(m.specularMap,y.specularMapTransform)),m.alphaTest>0&&(y.alphaTest.value=m.alphaTest);let w=e.get(m),A=w.envMap,M=w.envMapRotation;A&&(y.envMap.value=A,fs.copy(M),fs.x*=-1,fs.y*=-1,fs.z*=-1,A.isCubeTexture&&A.isRenderTargetTexture===!1&&(fs.y*=-1,fs.z*=-1),y.envMapRotation.value.setFromMatrix4(tM.makeRotationFromEuler(fs)),y.flipEnvMap.value=A.isCubeTexture&&A.isRenderTargetTexture===!1?-1:1,y.reflectivity.value=m.reflectivity,y.ior.value=m.ior,y.refractionRatio.value=m.refractionRatio),m.lightMap&&(y.lightMap.value=m.lightMap,y.lightMapIntensity.value=m.lightMapIntensity,t(m.lightMap,y.lightMapTransform)),m.aoMap&&(y.aoMap.value=m.aoMap,y.aoMapIntensity.value=m.aoMapIntensity,t(m.aoMap,y.aoMapTransform))}function o(y,m){y.diffuse.value.copy(m.color),y.opacity.value=m.opacity,m.map&&(y.map.value=m.map,t(m.map,y.mapTransform))}function a(y,m){y.dashSize.value=m.dashSize,y.totalSize.value=m.dashSize+m.gapSize,y.scale.value=m.scale}function c(y,m,w,A){y.diffuse.value.copy(m.color),y.opacity.value=m.opacity,y.size.value=m.size*w,y.scale.value=A*.5,m.map&&(y.map.value=m.map,t(m.map,y.uvTransform)),m.alphaMap&&(y.alphaMap.value=m.alphaMap,t(m.alphaMap,y.alphaMapTransform)),m.alphaTest>0&&(y.alphaTest.value=m.alphaTest)}function l(y,m){y.diffuse.value.copy(m.color),y.opacity.value=m.opacity,y.rotation.value=m.rotation,m.map&&(y.map.value=m.map,t(m.map,y.mapTransform)),m.alphaMap&&(y.alphaMap.value=m.alphaMap,t(m.alphaMap,y.alphaMapTransform)),m.alphaTest>0&&(y.alphaTest.value=m.alphaTest)}function h(y,m){y.specular.value.copy(m.specular),y.shininess.value=Math.max(m.shininess,1e-4)}function u(y,m){m.gradientMap&&(y.gradientMap.value=m.gradientMap)}function d(y,m){y.metalness.value=m.metalness,m.metalnessMap&&(y.metalnessMap.value=m.metalnessMap,t(m.metalnessMap,y.metalnessMapTransform)),y.roughness.value=m.roughness,m.roughnessMap&&(y.roughnessMap.value=m.roughnessMap,t(m.roughnessMap,y.roughnessMapTransform)),m.envMap&&(y.envMapIntensity.value=m.envMapIntensity)}function f(y,m,w){y.ior.value=m.ior,m.sheen>0&&(y.sheenColor.value.copy(m.sheenColor).multiplyScalar(m.sheen),y.sheenRoughness.value=m.sheenRoughness,m.sheenColorMap&&(y.sheenColorMap.value=m.sheenColorMap,t(m.sheenColorMap,y.sheenColorMapTransform)),m.sheenRoughnessMap&&(y.sheenRoughnessMap.value=m.sheenRoughnessMap,t(m.sheenRoughnessMap,y.sheenRoughnessMapTransform))),m.clearcoat>0&&(y.clearcoat.value=m.clearcoat,y.clearcoatRoughness.value=m.clearcoatRoughness,m.clearcoatMap&&(y.clearcoatMap.value=m.clearcoatMap,t(m.clearcoatMap,y.clearcoatMapTransform)),m.clearcoatRoughnessMap&&(y.clearcoatRoughnessMap.value=m.clearcoatRoughnessMap,t(m.clearcoatRoughnessMap,y.clearcoatRoughnessMapTransform)),m.clearcoatNormalMap&&(y.clearcoatNormalMap.value=m.clearcoatNormalMap,t(m.clearcoatNormalMap,y.clearcoatNormalMapTransform),y.clearcoatNormalScale.value.copy(m.clearcoatNormalScale),m.side===en&&y.clearcoatNormalScale.value.negate())),m.dispersion>0&&(y.dispersion.value=m.dispersion),m.iridescence>0&&(y.iridescence.value=m.iridescence,y.iridescenceIOR.value=m.iridescenceIOR,y.iridescenceThicknessMinimum.value=m.iridescenceThicknessRange[0],y.iridescenceThicknessMaximum.value=m.iridescenceThicknessRange[1],m.iridescenceMap&&(y.iridescenceMap.value=m.iridescenceMap,t(m.iridescenceMap,y.iridescenceMapTransform)),m.iridescenceThicknessMap&&(y.iridescenceThicknessMap.value=m.iridescenceThicknessMap,t(m.iridescenceThicknessMap,y.iridescenceThicknessMapTransform))),m.transmission>0&&(y.transmission.value=m.transmission,y.transmissionSamplerMap.value=w.texture,y.transmissionSamplerSize.value.set(w.width,w.height),m.transmissionMap&&(y.transmissionMap.value=m.transmissionMap,t(m.transmissionMap,y.transmissionMapTransform)),y.thickness.value=m.thickness,m.thicknessMap&&(y.thicknessMap.value=m.thicknessMap,t(m.thicknessMap,y.thicknessMapTransform)),y.attenuationDistance.value=m.attenuationDistance,y.attenuationColor.value.copy(m.attenuationColor)),m.anisotropy>0&&(y.anisotropyVector.value.set(m.anisotropy*Math.cos(m.anisotropyRotation),m.anisotropy*Math.sin(m.anisotropyRotation)),m.anisotropyMap&&(y.anisotropyMap.value=m.anisotropyMap,t(m.anisotropyMap,y.anisotropyMapTransform))),y.specularIntensity.value=m.specularIntensity,y.specularColor.value.copy(m.specularColor),m.specularColorMap&&(y.specularColorMap.value=m.specularColorMap,t(m.specularColorMap,y.specularColorMapTransform)),m.specularIntensityMap&&(y.specularIntensityMap.value=m.specularIntensityMap,t(m.specularIntensityMap,y.specularIntensityMapTransform))}function g(y,m){m.matcap&&(y.matcap.value=m.matcap)}function _(y,m){let w=e.get(m).light;y.referencePosition.value.setFromMatrixPosition(w.matrixWorld),y.nearDistance.value=w.shadow.camera.near,y.farDistance.value=w.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:i}}function iM(s,e,t,n){let i={},r={},o=[],a=s.getParameter(s.MAX_UNIFORM_BUFFER_BINDINGS);function c(w,A){let M=A.program;n.uniformBlockBinding(w,M)}function l(w,A){let M=i[w.id];M===void 0&&(g(w),M=h(w),i[w.id]=M,w.addEventListener("dispose",y));let L=A.program;n.updateUBOMapping(w,L);let P=e.render.frame;r[w.id]!==P&&(d(w),r[w.id]=P)}function h(w){let A=u();w.__bindingPointIndex=A;let M=s.createBuffer(),L=w.__size,P=w.usage;return s.bindBuffer(s.UNIFORM_BUFFER,M),s.bufferData(s.UNIFORM_BUFFER,L,P),s.bindBuffer(s.UNIFORM_BUFFER,null),s.bindBufferBase(s.UNIFORM_BUFFER,A,M),M}function u(){for(let w=0;w<a;w++)if(o.indexOf(w)===-1)return o.push(w),w;return console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0}function d(w){let A=i[w.id],M=w.uniforms,L=w.__cache;s.bindBuffer(s.UNIFORM_BUFFER,A);for(let P=0,D=M.length;P<D;P++){let B=Array.isArray(M[P])?M[P]:[M[P]];for(let R=0,T=B.length;R<T;R++){let F=B[R];if(f(F,P,R,L)===!0){let $=F.__offset,W=Array.isArray(F.value)?F.value:[F.value],X=0;for(let J=0;J<W.length;J++){let Z=W[J],ue=_(Z);typeof Z=="number"||typeof Z=="boolean"?(F.__data[0]=Z,s.bufferSubData(s.UNIFORM_BUFFER,$+X,F.__data)):Z.isMatrix3?(F.__data[0]=Z.elements[0],F.__data[1]=Z.elements[1],F.__data[2]=Z.elements[2],F.__data[3]=0,F.__data[4]=Z.elements[3],F.__data[5]=Z.elements[4],F.__data[6]=Z.elements[5],F.__data[7]=0,F.__data[8]=Z.elements[6],F.__data[9]=Z.elements[7],F.__data[10]=Z.elements[8],F.__data[11]=0):(Z.toArray(F.__data,X),X+=ue.storage/Float32Array.BYTES_PER_ELEMENT)}s.bufferSubData(s.UNIFORM_BUFFER,$,F.__data)}}}s.bindBuffer(s.UNIFORM_BUFFER,null)}function f(w,A,M,L){let P=w.value,D=A+"_"+M;if(L[D]===void 0)return typeof P=="number"||typeof P=="boolean"?L[D]=P:L[D]=P.clone(),!0;{let B=L[D];if(typeof P=="number"||typeof P=="boolean"){if(B!==P)return L[D]=P,!0}else if(B.equals(P)===!1)return B.copy(P),!0}return!1}function g(w){let A=w.uniforms,M=0,L=16;for(let D=0,B=A.length;D<B;D++){let R=Array.isArray(A[D])?A[D]:[A[D]];for(let T=0,F=R.length;T<F;T++){let $=R[T],W=Array.isArray($.value)?$.value:[$.value];for(let X=0,J=W.length;X<J;X++){let Z=W[X],ue=_(Z),Y=M%L,K=Y%ue.boundary,ne=Y+K;M+=K,ne!==0&&L-ne<ue.storage&&(M+=L-ne),$.__data=new Float32Array(ue.storage/Float32Array.BYTES_PER_ELEMENT),$.__offset=M,M+=ue.storage}}}let P=M%L;return P>0&&(M+=L-P),w.__size=M,w.__cache={},this}function _(w){let A={boundary:0,storage:0};return typeof w=="number"||typeof w=="boolean"?(A.boundary=4,A.storage=4):w.isVector2?(A.boundary=8,A.storage=8):w.isVector3||w.isColor?(A.boundary=16,A.storage=12):w.isVector4?(A.boundary=16,A.storage=16):w.isMatrix3?(A.boundary=48,A.storage=48):w.isMatrix4?(A.boundary=64,A.storage=64):w.isTexture?console.warn("THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group."):console.warn("THREE.WebGLRenderer: Unsupported uniform value type.",w),A}function y(w){let A=w.target;A.removeEventListener("dispose",y);let M=o.indexOf(A.__bindingPointIndex);o.splice(M,1),s.deleteBuffer(i[A.id]),delete i[A.id],delete r[A.id]}function m(){for(let w in i)s.deleteBuffer(i[w]);o=[],i={},r={}}return{bind:c,update:l,dispose:m}}var Fa=class{constructor(e={}){let{canvas:t=cg(),context:n=null,depth:i=!0,stencil:r=!1,alpha:o=!1,antialias:a=!1,premultipliedAlpha:c=!0,preserveDrawingBuffer:l=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:u=!1,reverseDepthBuffer:d=!1}=e;this.isWebGLRenderer=!0;let f;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");f=n.getContextAttributes().alpha}else f=o;let g=new Uint32Array(4),_=new Int32Array(4),y=null,m=null,w=[],A=[];this.domElement=t,this.debug={checkShaderErrors:!0,onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this._outputColorSpace=At,this.toneMapping=Gi,this.toneMappingExposure=1;let M=this,L=!1,P=0,D=0,B=null,R=-1,T=null,F=new yt,$=new yt,W=null,X=new Fe(0),J=0,Z=t.width,ue=t.height,Y=1,K=null,ne=null,de=new yt(0,0,Z,ue),we=new yt(0,0,Z,ue),He=!1,q=new _o,ae=!1,Ee=!1,pe=new Ye,Ce=new Ye,Xe=new C,Ke=new yt,et={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},ot=!1;function Nt(){return B===null?Y:1}let V=n;function Wt(b,U){return t.getContext(b,U)}try{let b={alpha:!0,depth:i,stencil:r,antialias:a,premultipliedAlpha:c,preserveDrawingBuffer:l,powerPreference:h,failIfMajorPerformanceCaveat:u};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${$h}`),t.addEventListener("webglcontextlost",ie,!1),t.addEventListener("webglcontextrestored",_e,!1),t.addEventListener("webglcontextcreationerror",Me,!1),V===null){let U="webgl2";if(V=Wt(U,b),V===null)throw Wt(U)?new Error("Error creating WebGL context with your selected attributes."):new Error("Error creating WebGL context.")}}catch(b){throw console.error("THREE.WebGLRenderer: "+b.message),b}let at,it,De,gt,ze,I,S,G,te,se,ee,Pe,me,Te,dt,fe,be,Ve,$e,Ae,ct,je,xt,k;function ye(){at=new vv(V),at.init(),je=new Z_(V,at),it=new fv(V,at,e,je),De=new Y_(V,at),it.reverseDepthBuffer&&d&&De.buffers.depth.setReversed(!0),gt=new bv(V),ze=new U_,I=new j_(V,at,De,ze,it,je,gt),S=new mv(M),G=new xv(M),te=new Cg(V),xt=new uv(V,te),se=new _v(V,te,gt,xt),ee=new Ev(V,se,te,gt),$e=new Sv(V,it,I),fe=new pv(ze),Pe=new N_(M,S,G,at,it,xt,fe),me=new nM(M,ze),Te=new F_,dt=new G_(at),Ve=new hv(M,S,G,De,ee,f,c),be=new X_(M,ee,it),k=new iM(V,gt,it,De),Ae=new dv(V,at,gt),ct=new Mv(V,at,gt),gt.programs=Pe.programs,M.capabilities=it,M.extensions=at,M.properties=ze,M.renderLists=Te,M.shadowMap=be,M.state=De,M.info=gt}ye();let j=new bh(M,V);this.xr=j,this.getContext=function(){return V},this.getContextAttributes=function(){return V.getContextAttributes()},this.forceContextLoss=function(){let b=at.get("WEBGL_lose_context");b&&b.loseContext()},this.forceContextRestore=function(){let b=at.get("WEBGL_lose_context");b&&b.restoreContext()},this.getPixelRatio=function(){return Y},this.setPixelRatio=function(b){b!==void 0&&(Y=b,this.setSize(Z,ue,!1))},this.getSize=function(b){return b.set(Z,ue)},this.setSize=function(b,U,z=!0){if(j.isPresenting){console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting.");return}Z=b,ue=U,t.width=Math.floor(b*Y),t.height=Math.floor(U*Y),z===!0&&(t.style.width=b+"px",t.style.height=U+"px"),this.setViewport(0,0,b,U)},this.getDrawingBufferSize=function(b){return b.set(Z*Y,ue*Y).floor()},this.setDrawingBufferSize=function(b,U,z){Z=b,ue=U,Y=z,t.width=Math.floor(b*z),t.height=Math.floor(U*z),this.setViewport(0,0,b,U)},this.getCurrentViewport=function(b){return b.copy(F)},this.getViewport=function(b){return b.copy(de)},this.setViewport=function(b,U,z,N){b.isVector4?de.set(b.x,b.y,b.z,b.w):de.set(b,U,z,N),De.viewport(F.copy(de).multiplyScalar(Y).round())},this.getScissor=function(b){return b.copy(we)},this.setScissor=function(b,U,z,N){b.isVector4?we.set(b.x,b.y,b.z,b.w):we.set(b,U,z,N),De.scissor($.copy(we).multiplyScalar(Y).round())},this.getScissorTest=function(){return He},this.setScissorTest=function(b){De.setScissorTest(He=b)},this.setOpaqueSort=function(b){K=b},this.setTransparentSort=function(b){ne=b},this.getClearColor=function(b){return b.copy(Ve.getClearColor())},this.setClearColor=function(){Ve.setClearColor.apply(Ve,arguments)},this.getClearAlpha=function(){return Ve.getClearAlpha()},this.setClearAlpha=function(){Ve.setClearAlpha.apply(Ve,arguments)},this.clear=function(b=!0,U=!0,z=!0){let N=0;if(b){let O=!1;if(B!==null){let re=B.texture.format;O=re===tu||re===eu||re===Qh}if(O){let re=B.texture.type,he=re===yi||re===xs||re===mo||re===lr||re===jh||re===Zh,oe=Ve.getClearColor(),ce=Ve.getClearAlpha(),Be=oe.r,Ge=oe.g,Se=oe.b;he?(g[0]=Be,g[1]=Ge,g[2]=Se,g[3]=ce,V.clearBufferuiv(V.COLOR,0,g)):(_[0]=Be,_[1]=Ge,_[2]=Se,_[3]=ce,V.clearBufferiv(V.COLOR,0,_))}else N|=V.COLOR_BUFFER_BIT}U&&(N|=V.DEPTH_BUFFER_BIT),z&&(N|=V.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),V.clear(N)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.dispose=function(){t.removeEventListener("webglcontextlost",ie,!1),t.removeEventListener("webglcontextrestored",_e,!1),t.removeEventListener("webglcontextcreationerror",Me,!1),Te.dispose(),dt.dispose(),ze.dispose(),S.dispose(),G.dispose(),ee.dispose(),xt.dispose(),k.dispose(),Pe.dispose(),j.dispose(),j.removeEventListener("sessionstart",$o),j.removeEventListener("sessionend",x),p.stop()};function ie(b){b.preventDefault(),console.log("THREE.WebGLRenderer: Context Lost."),L=!0}function _e(){console.log("THREE.WebGLRenderer: Context Restored."),L=!1;let b=gt.autoReset,U=be.enabled,z=be.autoUpdate,N=be.needsUpdate,O=be.type;ye(),gt.autoReset=b,be.enabled=U,be.autoUpdate=z,be.needsUpdate=N,be.type=O}function Me(b){console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ",b.statusMessage)}function Ze(b){let U=b.target;U.removeEventListener("dispose",Ze),pt(U)}function pt(b){$t(b),ze.remove(b)}function $t(b){let U=ze.get(b).programs;U!==void 0&&(U.forEach(function(z){Pe.releaseProgram(z)}),b.isShaderMaterial&&Pe.releaseShaderCache(b))}this.renderBufferDirect=function(b,U,z,N,O,re){U===null&&(U=et);let he=O.isMesh&&O.matrixWorld.determinant()<0,oe=Ne(b,U,z,N,O);De.setMaterial(N,he);let ce=z.index,Be=1;if(N.wireframe===!0){if(ce=se.getWireframeAttribute(z),ce===void 0)return;Be=2}let Ge=z.drawRange,Se=z.attributes.position,We=Ge.start*Be,qe=(Ge.start+Ge.count)*Be;re!==null&&(We=Math.max(We,re.start*Be),qe=Math.min(qe,(re.start+re.count)*Be)),ce!==null?(We=Math.max(We,0),qe=Math.min(qe,ce.count)):Se!=null&&(We=Math.max(We,0),qe=Math.min(qe,Se.count));let vt=qe-We;if(vt<0||vt===1/0)return;xt.setup(O,N,oe,z,ce);let It,mt=Ae;if(ce!==null&&(It=te.get(ce),mt=ct,mt.setIndex(It)),O.isMesh)N.wireframe===!0?(De.setLineWidth(N.wireframeLinewidth*Nt()),mt.setMode(V.LINES)):mt.setMode(V.TRIANGLES);else if(O.isLine){let Ie=N.linewidth;Ie===void 0&&(Ie=1),De.setLineWidth(Ie*Nt()),O.isLineSegments?mt.setMode(V.LINES):O.isLineLoop?mt.setMode(V.LINE_LOOP):mt.setMode(V.LINE_STRIP)}else O.isPoints?mt.setMode(V.POINTS):O.isSprite&&mt.setMode(V.TRIANGLES);if(O.isBatchedMesh)if(O._multiDrawInstances!==null)mt.renderMultiDrawInstances(O._multiDrawStarts,O._multiDrawCounts,O._multiDrawCount,O._multiDrawInstances);else if(at.get("WEBGL_multi_draw"))mt.renderMultiDraw(O._multiDrawStarts,O._multiDrawCounts,O._multiDrawCount);else{let Ie=O._multiDrawStarts,ln=O._multiDrawCounts,_t=O._multiDrawCount,Pn=ce?te.get(ce).bytesPerElement:1,Ds=ze.get(N).currentProgram.getUniforms();for(let pn=0;pn<_t;pn++)Ds.setValue(V,"_gl_DrawID",pn),mt.render(Ie[pn]/Pn,ln[pn])}else if(O.isInstancedMesh)mt.renderInstances(We,vt,O.count);else if(z.isInstancedBufferGeometry){let Ie=z._maxInstanceCount!==void 0?z._maxInstanceCount:1/0,ln=Math.min(z.instanceCount,Ie);mt.renderInstances(We,vt,ln)}else mt.render(We,vt)};function lt(b,U,z){b.transparent===!0&&b.side===cn&&b.forceSinglePass===!1?(b.side=en,b.needsUpdate=!0,Re(b,U,z),b.side=Yn,b.needsUpdate=!0,Re(b,U,z),b.side=cn):Re(b,U,z)}this.compile=function(b,U,z=null){z===null&&(z=b),m=dt.get(z),m.init(U),A.push(m),z.traverseVisible(function(O){O.isLight&&O.layers.test(U.layers)&&(m.pushLight(O),O.castShadow&&m.pushShadow(O))}),b!==z&&b.traverseVisible(function(O){O.isLight&&O.layers.test(U.layers)&&(m.pushLight(O),O.castShadow&&m.pushShadow(O))}),m.setupLights();let N=new Set;return b.traverse(function(O){if(!(O.isMesh||O.isPoints||O.isLine||O.isSprite))return;let re=O.material;if(re)if(Array.isArray(re))for(let he=0;he<re.length;he++){let oe=re[he];lt(oe,z,O),N.add(oe)}else lt(re,z,O),N.add(re)}),A.pop(),m=null,N},this.compileAsync=function(b,U,z=null){let N=this.compile(b,U,z);return new Promise(O=>{function re(){if(N.forEach(function(he){ze.get(he).currentProgram.isReady()&&N.delete(he)}),N.size===0){O(b);return}setTimeout(re,10)}at.get("KHR_parallel_shader_compile")!==null?re():setTimeout(re,10)})};let rn=null;function fn(b){rn&&rn(b)}function $o(){p.stop()}function x(){p.start()}let p=new yp;p.setAnimationLoop(fn),typeof self<"u"&&p.setContext(self),this.setAnimationLoop=function(b){rn=b,j.setAnimationLoop(b),b===null?p.stop():p.start()},j.addEventListener("sessionstart",$o),j.addEventListener("sessionend",x),this.render=function(b,U){if(U!==void 0&&U.isCamera!==!0){console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(L===!0)return;if(b.matrixWorldAutoUpdate===!0&&b.updateMatrixWorld(),U.parent===null&&U.matrixWorldAutoUpdate===!0&&U.updateMatrixWorld(),j.enabled===!0&&j.isPresenting===!0&&(j.cameraAutoUpdate===!0&&j.updateCamera(U),U=j.getCamera()),b.isScene===!0&&b.onBeforeRender(M,b,U,B),m=dt.get(b,A.length),m.init(U),A.push(m),Ce.multiplyMatrices(U.projectionMatrix,U.matrixWorldInverse),q.setFromProjectionMatrix(Ce),Ee=this.localClippingEnabled,ae=fe.init(this.clippingPlanes,Ee),y=Te.get(b,w.length),y.init(),w.push(y),j.enabled===!0&&j.isPresenting===!0){let re=M.xr.getDepthSensingMesh();re!==null&&v(re,U,-1/0,M.sortObjects)}v(b,U,0,M.sortObjects),y.finish(),M.sortObjects===!0&&y.sort(K,ne),ot=j.enabled===!1||j.isPresenting===!1||j.hasDepthSensing()===!1,ot&&Ve.addToRenderList(y,b),this.info.render.frame++,ae===!0&&fe.beginShadows();let z=m.state.shadowsArray;be.render(z,b,U),ae===!0&&fe.endShadows(),this.info.autoReset===!0&&this.info.reset();let N=y.opaque,O=y.transmissive;if(m.setupLights(),U.isArrayCamera){let re=U.cameras;if(O.length>0)for(let he=0,oe=re.length;he<oe;he++){let ce=re[he];H(N,O,b,ce)}ot&&Ve.render(b);for(let he=0,oe=re.length;he<oe;he++){let ce=re[he];E(y,b,ce,ce.viewport)}}else O.length>0&&H(N,O,b,U),ot&&Ve.render(b),E(y,b,U);B!==null&&(I.updateMultisampleRenderTarget(B),I.updateRenderTargetMipmap(B)),b.isScene===!0&&b.onAfterRender(M,b,U),xt.resetDefaultState(),R=-1,T=null,A.pop(),A.length>0?(m=A[A.length-1],ae===!0&&fe.setGlobalState(M.clippingPlanes,m.state.camera)):m=null,w.pop(),w.length>0?y=w[w.length-1]:y=null};function v(b,U,z,N){if(b.visible===!1)return;if(b.layers.test(U.layers)){if(b.isGroup)z=b.renderOrder;else if(b.isLOD)b.autoUpdate===!0&&b.update(U);else if(b.isLight)m.pushLight(b),b.castShadow&&m.pushShadow(b);else if(b.isSprite){if(!b.frustumCulled||q.intersectsSprite(b)){N&&Ke.setFromMatrixPosition(b.matrixWorld).applyMatrix4(Ce);let he=ee.update(b),oe=b.material;oe.visible&&y.push(b,he,oe,z,Ke.z,null)}}else if((b.isMesh||b.isLine||b.isPoints)&&(!b.frustumCulled||q.intersectsObject(b))){let he=ee.update(b),oe=b.material;if(N&&(b.boundingSphere!==void 0?(b.boundingSphere===null&&b.computeBoundingSphere(),Ke.copy(b.boundingSphere.center)):(he.boundingSphere===null&&he.computeBoundingSphere(),Ke.copy(he.boundingSphere.center)),Ke.applyMatrix4(b.matrixWorld).applyMatrix4(Ce)),Array.isArray(oe)){let ce=he.groups;for(let Be=0,Ge=ce.length;Be<Ge;Be++){let Se=ce[Be],We=oe[Se.materialIndex];We&&We.visible&&y.push(b,he,We,z,Ke.z,Se)}}else oe.visible&&y.push(b,he,oe,z,Ke.z,null)}}let re=b.children;for(let he=0,oe=re.length;he<oe;he++)v(re[he],U,z,N)}function E(b,U,z,N){let O=b.opaque,re=b.transmissive,he=b.transparent;m.setupLightsView(z),ae===!0&&fe.setGlobalState(M.clippingPlanes,z),N&&De.viewport(F.copy(N)),O.length>0&&Q(O,U,z),re.length>0&&Q(re,U,z),he.length>0&&Q(he,U,z),De.buffers.depth.setTest(!0),De.buffers.depth.setMask(!0),De.buffers.color.setMask(!0),De.setPolygonOffset(!1)}function H(b,U,z,N){if((z.isScene===!0?z.overrideMaterial:null)!==null)return;m.state.transmissionRenderTarget[N.id]===void 0&&(m.state.transmissionRenderTarget[N.id]=new vi(1,1,{generateMipmaps:!0,type:at.has("EXT_color_buffer_half_float")||at.has("EXT_color_buffer_float")?ws:yi,minFilter:Xn,samples:4,stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,colorSpace:ft.workingColorSpace}));let re=m.state.transmissionRenderTarget[N.id],he=N.viewport||F;re.setSize(he.z,he.w);let oe=M.getRenderTarget();M.setRenderTarget(re),M.getClearColor(X),J=M.getClearAlpha(),J<1&&M.setClearColor(16777215,.5),M.clear(),ot&&Ve.render(z);let ce=M.toneMapping;M.toneMapping=Gi;let Be=N.viewport;if(N.viewport!==void 0&&(N.viewport=void 0),m.setupLightsView(N),ae===!0&&fe.setGlobalState(M.clippingPlanes,N),Q(b,z,N),I.updateMultisampleRenderTarget(re),I.updateRenderTargetMipmap(re),at.has("WEBGL_multisampled_render_to_texture")===!1){let Ge=!1;for(let Se=0,We=U.length;Se<We;Se++){let qe=U[Se],vt=qe.object,It=qe.geometry,mt=qe.material,Ie=qe.group;if(mt.side===cn&&vt.layers.test(N.layers)){let ln=mt.side;mt.side=en,mt.needsUpdate=!0,Le(vt,z,N,It,mt,Ie),mt.side=ln,mt.needsUpdate=!0,Ge=!0}}Ge===!0&&(I.updateMultisampleRenderTarget(re),I.updateRenderTargetMipmap(re))}M.setRenderTarget(oe),M.setClearColor(X,J),Be!==void 0&&(N.viewport=Be),M.toneMapping=ce}function Q(b,U,z){let N=U.isScene===!0?U.overrideMaterial:null;for(let O=0,re=b.length;O<re;O++){let he=b[O],oe=he.object,ce=he.geometry,Be=N===null?he.material:N,Ge=he.group;oe.layers.test(z.layers)&&Le(oe,U,z,ce,Be,Ge)}}function Le(b,U,z,N,O,re){b.onBeforeRender(M,U,z,N,O,re),b.modelViewMatrix.multiplyMatrices(z.matrixWorldInverse,b.matrixWorld),b.normalMatrix.getNormalMatrix(b.modelViewMatrix),O.onBeforeRender(M,U,z,N,b,re),O.transparent===!0&&O.side===cn&&O.forceSinglePass===!1?(O.side=en,O.needsUpdate=!0,M.renderBufferDirect(z,U,N,O,b,re),O.side=Yn,O.needsUpdate=!0,M.renderBufferDirect(z,U,N,O,b,re),O.side=cn):M.renderBufferDirect(z,U,N,O,b,re),b.onAfterRender(M,U,z,N,O,re)}function Re(b,U,z){U.isScene!==!0&&(U=et);let N=ze.get(b),O=m.state.lights,re=m.state.shadowsArray,he=O.state.version,oe=Pe.getParameters(b,O.state,re,U,z),ce=Pe.getProgramCacheKey(oe),Be=N.programs;N.environment=b.isMeshStandardMaterial?U.environment:null,N.fog=U.fog,N.envMap=(b.isMeshStandardMaterial?G:S).get(b.envMap||N.environment),N.envMapRotation=N.environment!==null&&b.envMap===null?U.environmentRotation:b.envMapRotation,Be===void 0&&(b.addEventListener("dispose",Ze),Be=new Map,N.programs=Be);let Ge=Be.get(ce);if(Ge!==void 0){if(N.currentProgram===Ge&&N.lightsStateVersion===he)return tt(b,oe),Ge}else oe.uniforms=Pe.getUniforms(b),b.onBeforeCompile(oe,M),Ge=Pe.acquireProgram(oe,ce),Be.set(ce,Ge),N.uniforms=oe.uniforms;let Se=N.uniforms;return(!b.isShaderMaterial&&!b.isRawShaderMaterial||b.clipping===!0)&&(Se.clippingPlanes=fe.uniform),tt(b,oe),N.needsLights=Ue(b),N.lightsStateVersion=he,N.needsLights&&(Se.ambientLightColor.value=O.state.ambient,Se.lightProbe.value=O.state.probe,Se.directionalLights.value=O.state.directional,Se.directionalLightShadows.value=O.state.directionalShadow,Se.spotLights.value=O.state.spot,Se.spotLightShadows.value=O.state.spotShadow,Se.rectAreaLights.value=O.state.rectArea,Se.ltc_1.value=O.state.rectAreaLTC1,Se.ltc_2.value=O.state.rectAreaLTC2,Se.pointLights.value=O.state.point,Se.pointLightShadows.value=O.state.pointShadow,Se.hemisphereLights.value=O.state.hemi,Se.directionalShadowMap.value=O.state.directionalShadowMap,Se.directionalShadowMatrix.value=O.state.directionalShadowMatrix,Se.spotShadowMap.value=O.state.spotShadowMap,Se.spotLightMatrix.value=O.state.spotLightMatrix,Se.spotLightMap.value=O.state.spotLightMap,Se.pointShadowMap.value=O.state.pointShadowMap,Se.pointShadowMatrix.value=O.state.pointShadowMatrix),N.currentProgram=Ge,N.uniformsList=null,Ge}function rt(b){if(b.uniformsList===null){let U=b.currentProgram.getUniforms();b.uniformsList=rr.seqWithValue(U.seq,b.uniforms)}return b.uniformsList}function tt(b,U){let z=ze.get(b);z.outputColorSpace=U.outputColorSpace,z.batching=U.batching,z.batchingColor=U.batchingColor,z.instancing=U.instancing,z.instancingColor=U.instancingColor,z.instancingMorph=U.instancingMorph,z.skinning=U.skinning,z.morphTargets=U.morphTargets,z.morphNormals=U.morphNormals,z.morphColors=U.morphColors,z.morphTargetsCount=U.morphTargetsCount,z.numClippingPlanes=U.numClippingPlanes,z.numIntersection=U.numClipIntersection,z.vertexAlphas=U.vertexAlphas,z.vertexTangents=U.vertexTangents,z.toneMapping=U.toneMapping}function Ne(b,U,z,N,O){U.isScene!==!0&&(U=et),I.resetTextureUnits();let re=U.fog,he=N.isMeshStandardMaterial?U.environment:null,oe=B===null?M.outputColorSpace:B.isXRRenderTarget===!0?B.texture.colorSpace:nn,ce=(N.isMeshStandardMaterial?G:S).get(N.envMap||he),Be=N.vertexColors===!0&&!!z.attributes.color&&z.attributes.color.itemSize===4,Ge=!!z.attributes.tangent&&(!!N.normalMap||N.anisotropy>0),Se=!!z.morphAttributes.position,We=!!z.morphAttributes.normal,qe=!!z.morphAttributes.color,vt=Gi;N.toneMapped&&(B===null||B.isXRRenderTarget===!0)&&(vt=M.toneMapping);let It=z.morphAttributes.position||z.morphAttributes.normal||z.morphAttributes.color,mt=It!==void 0?It.length:0,Ie=ze.get(N),ln=m.state.lights;if(ae===!0&&(Ee===!0||b!==T)){let Mn=b===T&&N.id===R;fe.setState(N,b,Mn)}let _t=!1;N.version===Ie.__version?(Ie.needsLights&&Ie.lightsStateVersion!==ln.state.version||Ie.outputColorSpace!==oe||O.isBatchedMesh&&Ie.batching===!1||!O.isBatchedMesh&&Ie.batching===!0||O.isBatchedMesh&&Ie.batchingColor===!0&&O.colorTexture===null||O.isBatchedMesh&&Ie.batchingColor===!1&&O.colorTexture!==null||O.isInstancedMesh&&Ie.instancing===!1||!O.isInstancedMesh&&Ie.instancing===!0||O.isSkinnedMesh&&Ie.skinning===!1||!O.isSkinnedMesh&&Ie.skinning===!0||O.isInstancedMesh&&Ie.instancingColor===!0&&O.instanceColor===null||O.isInstancedMesh&&Ie.instancingColor===!1&&O.instanceColor!==null||O.isInstancedMesh&&Ie.instancingMorph===!0&&O.morphTexture===null||O.isInstancedMesh&&Ie.instancingMorph===!1&&O.morphTexture!==null||Ie.envMap!==ce||N.fog===!0&&Ie.fog!==re||Ie.numClippingPlanes!==void 0&&(Ie.numClippingPlanes!==fe.numPlanes||Ie.numIntersection!==fe.numIntersection)||Ie.vertexAlphas!==Be||Ie.vertexTangents!==Ge||Ie.morphTargets!==Se||Ie.morphNormals!==We||Ie.morphColors!==qe||Ie.toneMapping!==vt||Ie.morphTargetsCount!==mt)&&(_t=!0):(_t=!0,Ie.__version=N.version);let Pn=Ie.currentProgram;_t===!0&&(Pn=Re(N,U,O));let Ds=!1,pn=!1,$r=!1,Tt=Pn.getUniforms(),Wn=Ie.uniforms;if(De.useProgram(Pn.program)&&(Ds=!0,pn=!0,$r=!0),N.id!==R&&(R=N.id,pn=!0),Ds||T!==b){De.buffers.depth.getReversed()?(pe.copy(b.projectionMatrix),hg(pe),ug(pe),Tt.setValue(V,"projectionMatrix",pe)):Tt.setValue(V,"projectionMatrix",b.projectionMatrix),Tt.setValue(V,"viewMatrix",b.matrixWorldInverse);let Pi=Tt.map.cameraPosition;Pi!==void 0&&Pi.setValue(V,Xe.setFromMatrixPosition(b.matrixWorld)),it.logarithmicDepthBuffer&&Tt.setValue(V,"logDepthBufFC",2/(Math.log(b.far+1)/Math.LN2)),(N.isMeshPhongMaterial||N.isMeshToonMaterial||N.isMeshLambertMaterial||N.isMeshBasicMaterial||N.isMeshStandardMaterial||N.isShaderMaterial)&&Tt.setValue(V,"isOrthographic",b.isOrthographicCamera===!0),T!==b&&(T=b,pn=!0,$r=!0)}if(O.isSkinnedMesh){Tt.setOptional(V,O,"bindMatrix"),Tt.setOptional(V,O,"bindMatrixInverse");let Mn=O.skeleton;Mn&&(Mn.boneTexture===null&&Mn.computeBoneTexture(),Tt.setValue(V,"boneTexture",Mn.boneTexture,I))}O.isBatchedMesh&&(Tt.setOptional(V,O,"batchingTexture"),Tt.setValue(V,"batchingTexture",O._matricesTexture,I),Tt.setOptional(V,O,"batchingIdTexture"),Tt.setValue(V,"batchingIdTexture",O._indirectTexture,I),Tt.setOptional(V,O,"batchingColorTexture"),O._colorsTexture!==null&&Tt.setValue(V,"batchingColorTexture",O._colorsTexture,I));let Xr=z.morphAttributes;if((Xr.position!==void 0||Xr.normal!==void 0||Xr.color!==void 0)&&$e.update(O,z,Pn),(pn||Ie.receiveShadow!==O.receiveShadow)&&(Ie.receiveShadow=O.receiveShadow,Tt.setValue(V,"receiveShadow",O.receiveShadow)),N.isMeshGouraudMaterial&&N.envMap!==null&&(Wn.envMap.value=ce,Wn.flipEnvMap.value=ce.isCubeTexture&&ce.isRenderTargetTexture===!1?-1:1),N.isMeshStandardMaterial&&N.envMap===null&&U.environment!==null&&(Wn.envMapIntensity.value=U.environmentIntensity),pn&&(Tt.setValue(V,"toneMappingExposure",M.toneMappingExposure),Ie.needsLights&&st(Wn,$r),re&&N.fog===!0&&me.refreshFogUniforms(Wn,re),me.refreshMaterialUniforms(Wn,N,Y,ue,m.state.transmissionRenderTarget[b.id]),rr.upload(V,rt(Ie),Wn,I)),N.isShaderMaterial&&N.uniformsNeedUpdate===!0&&(rr.upload(V,rt(Ie),Wn,I),N.uniformsNeedUpdate=!1),N.isSpriteMaterial&&Tt.setValue(V,"center",O.center),Tt.setValue(V,"modelViewMatrix",O.modelViewMatrix),Tt.setValue(V,"normalMatrix",O.normalMatrix),Tt.setValue(V,"modelMatrix",O.matrixWorld),N.isShaderMaterial||N.isRawShaderMaterial){let Mn=N.uniformsGroups;for(let Pi=0,Li=Mn.length;Pi<Li;Pi++){let Rd=Mn[Pi];k.update(Rd,Pn),k.bind(Rd,Pn)}}return Pn}function st(b,U){b.ambientLightColor.needsUpdate=U,b.lightProbe.needsUpdate=U,b.directionalLights.needsUpdate=U,b.directionalLightShadows.needsUpdate=U,b.pointLights.needsUpdate=U,b.pointLightShadows.needsUpdate=U,b.spotLights.needsUpdate=U,b.spotLightShadows.needsUpdate=U,b.rectAreaLights.needsUpdate=U,b.hemisphereLights.needsUpdate=U}function Ue(b){return b.isMeshLambertMaterial||b.isMeshToonMaterial||b.isMeshPhongMaterial||b.isMeshStandardMaterial||b.isShadowMaterial||b.isShaderMaterial&&b.lights===!0}this.getActiveCubeFace=function(){return P},this.getActiveMipmapLevel=function(){return D},this.getRenderTarget=function(){return B},this.setRenderTargetTextures=function(b,U,z){ze.get(b.texture).__webglTexture=U,ze.get(b.depthTexture).__webglTexture=z;let N=ze.get(b);N.__hasExternalTextures=!0,N.__autoAllocateDepthBuffer=z===void 0,N.__autoAllocateDepthBuffer||at.has("WEBGL_multisampled_render_to_texture")===!0&&(console.warn("THREE.WebGLRenderer: Render-to-texture extension was disabled because an external texture was provided"),N.__useRenderToTexture=!1)},this.setRenderTargetFramebuffer=function(b,U){let z=ze.get(b);z.__webglFramebuffer=U,z.__useDefaultFramebuffer=U===void 0},this.setRenderTarget=function(b,U=0,z=0){B=b,P=U,D=z;let N=!0,O=null,re=!1,he=!1;if(b){let ce=ze.get(b);if(ce.__useDefaultFramebuffer!==void 0)De.bindFramebuffer(V.FRAMEBUFFER,null),N=!1;else if(ce.__webglFramebuffer===void 0)I.setupRenderTarget(b);else if(ce.__hasExternalTextures)I.rebindTextures(b,ze.get(b.texture).__webglTexture,ze.get(b.depthTexture).__webglTexture);else if(b.depthBuffer){let Se=b.depthTexture;if(ce.__boundDepthTexture!==Se){if(Se!==null&&ze.has(Se)&&(b.width!==Se.image.width||b.height!==Se.image.height))throw new Error("WebGLRenderTarget: Attached DepthTexture is initialized to the incorrect size.");I.setupDepthRenderbuffer(b)}}let Be=b.texture;(Be.isData3DTexture||Be.isDataArrayTexture||Be.isCompressedArrayTexture)&&(he=!0);let Ge=ze.get(b).__webglFramebuffer;b.isWebGLCubeRenderTarget?(Array.isArray(Ge[U])?O=Ge[U][z]:O=Ge[U],re=!0):b.samples>0&&I.useMultisampledRTT(b)===!1?O=ze.get(b).__webglMultisampledFramebuffer:Array.isArray(Ge)?O=Ge[z]:O=Ge,F.copy(b.viewport),$.copy(b.scissor),W=b.scissorTest}else F.copy(de).multiplyScalar(Y).floor(),$.copy(we).multiplyScalar(Y).floor(),W=He;if(De.bindFramebuffer(V.FRAMEBUFFER,O)&&N&&De.drawBuffers(b,O),De.viewport(F),De.scissor($),De.setScissorTest(W),re){let ce=ze.get(b.texture);V.framebufferTexture2D(V.FRAMEBUFFER,V.COLOR_ATTACHMENT0,V.TEXTURE_CUBE_MAP_POSITIVE_X+U,ce.__webglTexture,z)}else if(he){let ce=ze.get(b.texture),Be=U||0;V.framebufferTextureLayer(V.FRAMEBUFFER,V.COLOR_ATTACHMENT0,ce.__webglTexture,z||0,Be)}R=-1},this.readRenderTargetPixels=function(b,U,z,N,O,re,he){if(!(b&&b.isWebGLRenderTarget)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let oe=ze.get(b).__webglFramebuffer;if(b.isWebGLCubeRenderTarget&&he!==void 0&&(oe=oe[he]),oe){De.bindFramebuffer(V.FRAMEBUFFER,oe);try{let ce=b.texture,Be=ce.format,Ge=ce.type;if(!it.textureFormatReadable(Be)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(!it.textureTypeReadable(Ge)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}U>=0&&U<=b.width-N&&z>=0&&z<=b.height-O&&V.readPixels(U,z,N,O,je.convert(Be),je.convert(Ge),re)}finally{let ce=B!==null?ze.get(B).__webglFramebuffer:null;De.bindFramebuffer(V.FRAMEBUFFER,ce)}}},this.readRenderTargetPixelsAsync=async function(b,U,z,N,O,re,he){if(!(b&&b.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let oe=ze.get(b).__webglFramebuffer;if(b.isWebGLCubeRenderTarget&&he!==void 0&&(oe=oe[he]),oe){let ce=b.texture,Be=ce.format,Ge=ce.type;if(!it.textureFormatReadable(Be))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(!it.textureTypeReadable(Ge))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");if(U>=0&&U<=b.width-N&&z>=0&&z<=b.height-O){De.bindFramebuffer(V.FRAMEBUFFER,oe);let Se=V.createBuffer();V.bindBuffer(V.PIXEL_PACK_BUFFER,Se),V.bufferData(V.PIXEL_PACK_BUFFER,re.byteLength,V.STREAM_READ),V.readPixels(U,z,N,O,je.convert(Be),je.convert(Ge),0);let We=B!==null?ze.get(B).__webglFramebuffer:null;De.bindFramebuffer(V.FRAMEBUFFER,We);let qe=V.fenceSync(V.SYNC_GPU_COMMANDS_COMPLETE,0);return V.flush(),await lg(V,qe,4),V.bindBuffer(V.PIXEL_PACK_BUFFER,Se),V.getBufferSubData(V.PIXEL_PACK_BUFFER,0,re),V.deleteBuffer(Se),V.deleteSync(qe),re}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")}},this.copyFramebufferToTexture=function(b,U=null,z=0){b.isTexture!==!0&&(ro("WebGLRenderer: copyFramebufferToTexture function signature has changed."),U=arguments[0]||null,b=arguments[1]);let N=Math.pow(2,-z),O=Math.floor(b.image.width*N),re=Math.floor(b.image.height*N),he=U!==null?U.x:0,oe=U!==null?U.y:0;I.setTexture2D(b,0),V.copyTexSubImage2D(V.TEXTURE_2D,z,0,0,he,oe,O,re),De.unbindTexture()},this.copyTextureToTexture=function(b,U,z=null,N=null,O=0){b.isTexture!==!0&&(ro("WebGLRenderer: copyTextureToTexture function signature has changed."),N=arguments[0]||null,b=arguments[1],U=arguments[2],O=arguments[3]||0,z=null);let re,he,oe,ce,Be,Ge,Se,We,qe,vt=b.isCompressedTexture?b.mipmaps[O]:b.image;z!==null?(re=z.max.x-z.min.x,he=z.max.y-z.min.y,oe=z.isBox3?z.max.z-z.min.z:1,ce=z.min.x,Be=z.min.y,Ge=z.isBox3?z.min.z:0):(re=vt.width,he=vt.height,oe=vt.depth||1,ce=0,Be=0,Ge=0),N!==null?(Se=N.x,We=N.y,qe=N.z):(Se=0,We=0,qe=0);let It=je.convert(U.format),mt=je.convert(U.type),Ie;U.isData3DTexture?(I.setTexture3D(U,0),Ie=V.TEXTURE_3D):U.isDataArrayTexture||U.isCompressedArrayTexture?(I.setTexture2DArray(U,0),Ie=V.TEXTURE_2D_ARRAY):(I.setTexture2D(U,0),Ie=V.TEXTURE_2D),V.pixelStorei(V.UNPACK_FLIP_Y_WEBGL,U.flipY),V.pixelStorei(V.UNPACK_PREMULTIPLY_ALPHA_WEBGL,U.premultiplyAlpha),V.pixelStorei(V.UNPACK_ALIGNMENT,U.unpackAlignment);let ln=V.getParameter(V.UNPACK_ROW_LENGTH),_t=V.getParameter(V.UNPACK_IMAGE_HEIGHT),Pn=V.getParameter(V.UNPACK_SKIP_PIXELS),Ds=V.getParameter(V.UNPACK_SKIP_ROWS),pn=V.getParameter(V.UNPACK_SKIP_IMAGES);V.pixelStorei(V.UNPACK_ROW_LENGTH,vt.width),V.pixelStorei(V.UNPACK_IMAGE_HEIGHT,vt.height),V.pixelStorei(V.UNPACK_SKIP_PIXELS,ce),V.pixelStorei(V.UNPACK_SKIP_ROWS,Be),V.pixelStorei(V.UNPACK_SKIP_IMAGES,Ge);let $r=b.isDataArrayTexture||b.isData3DTexture,Tt=U.isDataArrayTexture||U.isData3DTexture;if(b.isRenderTargetTexture||b.isDepthTexture){let Wn=ze.get(b),Xr=ze.get(U),Mn=ze.get(Wn.__renderTarget),Pi=ze.get(Xr.__renderTarget);De.bindFramebuffer(V.READ_FRAMEBUFFER,Mn.__webglFramebuffer),De.bindFramebuffer(V.DRAW_FRAMEBUFFER,Pi.__webglFramebuffer);for(let Li=0;Li<oe;Li++)$r&&V.framebufferTextureLayer(V.READ_FRAMEBUFFER,V.COLOR_ATTACHMENT0,ze.get(b).__webglTexture,O,Ge+Li),b.isDepthTexture?(Tt&&V.framebufferTextureLayer(V.DRAW_FRAMEBUFFER,V.COLOR_ATTACHMENT0,ze.get(U).__webglTexture,O,qe+Li),V.blitFramebuffer(ce,Be,re,he,Se,We,re,he,V.DEPTH_BUFFER_BIT,V.NEAREST)):Tt?V.copyTexSubImage3D(Ie,O,Se,We,qe+Li,ce,Be,re,he):V.copyTexSubImage2D(Ie,O,Se,We,qe+Li,ce,Be,re,he);De.bindFramebuffer(V.READ_FRAMEBUFFER,null),De.bindFramebuffer(V.DRAW_FRAMEBUFFER,null)}else Tt?b.isDataTexture||b.isData3DTexture?V.texSubImage3D(Ie,O,Se,We,qe,re,he,oe,It,mt,vt.data):U.isCompressedArrayTexture?V.compressedTexSubImage3D(Ie,O,Se,We,qe,re,he,oe,It,vt.data):V.texSubImage3D(Ie,O,Se,We,qe,re,he,oe,It,mt,vt):b.isDataTexture?V.texSubImage2D(V.TEXTURE_2D,O,Se,We,re,he,It,mt,vt.data):b.isCompressedTexture?V.compressedTexSubImage2D(V.TEXTURE_2D,O,Se,We,vt.width,vt.height,It,vt.data):V.texSubImage2D(V.TEXTURE_2D,O,Se,We,re,he,It,mt,vt);V.pixelStorei(V.UNPACK_ROW_LENGTH,ln),V.pixelStorei(V.UNPACK_IMAGE_HEIGHT,_t),V.pixelStorei(V.UNPACK_SKIP_PIXELS,Pn),V.pixelStorei(V.UNPACK_SKIP_ROWS,Ds),V.pixelStorei(V.UNPACK_SKIP_IMAGES,pn),O===0&&U.generateMipmaps&&V.generateMipmap(Ie),De.unbindTexture()},this.copyTextureToTexture3D=function(b,U,z=null,N=null,O=0){return b.isTexture!==!0&&(ro("WebGLRenderer: copyTextureToTexture3D function signature has changed."),z=arguments[0]||null,N=arguments[1]||null,b=arguments[2],U=arguments[3],O=arguments[4]||0),ro('WebGLRenderer: copyTextureToTexture3D function has been deprecated. Use "copyTextureToTexture" instead.'),this.copyTextureToTexture(b,U,z,N,O)},this.initRenderTarget=function(b){ze.get(b).__webglFramebuffer===void 0&&I.setupRenderTarget(b)},this.initTexture=function(b){b.isCubeTexture?I.setTextureCube(b,0):b.isData3DTexture?I.setTexture3D(b,0):b.isDataArrayTexture||b.isCompressedArrayTexture?I.setTexture2DArray(b,0):I.setTexture2D(b,0),De.unbindTexture()},this.resetState=function(){P=0,D=0,B=null,De.reset(),xt.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return pi}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorspace=ft._getDrawingBufferColorSpace(e),t.unpackColorSpace=ft._getUnpackColorSpace()}};var Mo=class s{constructor(e,t=1,n=1e3){this.isFog=!0,this.name="",this.color=new Fe(e),this.near=t,this.far=n}clone(){return new s(this.color,this.near,this.far)}toJSON(){return{type:"Fog",name:this.name,color:this.color.getHex(),near:this.near,far:this.far}}},yr=class extends Lt{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Kn,this.environmentIntensity=1,this.environmentRotation=new Kn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),e.background!==null&&(this.background=e.background.clone()),e.environment!==null&&(this.environment=e.environment.clone()),e.fog!==null&&(this.fog=e.fog.clone()),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),e.overrideMaterial!==null&&(this.overrideMaterial=e.overrideMaterial.clone()),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),this.backgroundBlurriness>0&&(t.object.backgroundBlurriness=this.backgroundBlurriness),this.backgroundIntensity!==1&&(t.object.backgroundIntensity=this.backgroundIntensity),t.object.backgroundRotation=this.backgroundRotation.toArray(),this.environmentIntensity!==1&&(t.object.environmentIntensity=this.environmentIntensity),t.object.environmentRotation=this.environmentRotation.toArray(),t}},xr=class{constructor(e,t){this.isInterleavedBuffer=!0,this.array=e,this.stride=t,this.count=e!==void 0?e.length/t:0,this.usage=ch,this.updateRanges=[],this.version=0,this.uuid=Fn()}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.array=new e.array.constructor(e.array),this.count=e.count,this.stride=e.stride,this.usage=e.usage,this}copyAt(e,t,n){e*=this.stride,n*=t.stride;for(let i=0,r=this.stride;i<r;i++)this.array[e+i]=t.array[n+i];return this}set(e,t=0){return this.array.set(e,t),this}clone(e){e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=Fn()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=this.array.slice(0).buffer);let t=new this.array.constructor(e.arrayBuffers[this.array.buffer._uuid]),n=new this.constructor(t,this.stride);return n.setUsage(this.usage),n}onUpload(e){return this.onUploadCallback=e,this}toJSON(e){return e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=Fn()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=Array.from(new Uint32Array(this.array.buffer))),{uuid:this.uuid,buffer:this.array.buffer._uuid,type:this.array.constructor.name,stride:this.stride}}},on=new C,_s=class s{constructor(e,t,n,i=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=e,this.itemSize=t,this.offset=n,this.normalized=i}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(e){this.data.needsUpdate=e}applyMatrix4(e){for(let t=0,n=this.data.count;t<n;t++)on.fromBufferAttribute(this,t),on.applyMatrix4(e),this.setXYZ(t,on.x,on.y,on.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)on.fromBufferAttribute(this,t),on.applyNormalMatrix(e),this.setXYZ(t,on.x,on.y,on.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)on.fromBufferAttribute(this,t),on.transformDirection(e),this.setXYZ(t,on.x,on.y,on.z);return this}getComponent(e,t){let n=this.array[e*this.data.stride+this.offset+t];return this.normalized&&(n=Un(n,this.array)),n}setComponent(e,t,n){return this.normalized&&(n=bt(n,this.array)),this.data.array[e*this.data.stride+this.offset+t]=n,this}setX(e,t){return this.normalized&&(t=bt(t,this.array)),this.data.array[e*this.data.stride+this.offset]=t,this}setY(e,t){return this.normalized&&(t=bt(t,this.array)),this.data.array[e*this.data.stride+this.offset+1]=t,this}setZ(e,t){return this.normalized&&(t=bt(t,this.array)),this.data.array[e*this.data.stride+this.offset+2]=t,this}setW(e,t){return this.normalized&&(t=bt(t,this.array)),this.data.array[e*this.data.stride+this.offset+3]=t,this}getX(e){let t=this.data.array[e*this.data.stride+this.offset];return this.normalized&&(t=Un(t,this.array)),t}getY(e){let t=this.data.array[e*this.data.stride+this.offset+1];return this.normalized&&(t=Un(t,this.array)),t}getZ(e){let t=this.data.array[e*this.data.stride+this.offset+2];return this.normalized&&(t=Un(t,this.array)),t}getW(e){let t=this.data.array[e*this.data.stride+this.offset+3];return this.normalized&&(t=Un(t,this.array)),t}setXY(e,t,n){return e=e*this.data.stride+this.offset,this.normalized&&(t=bt(t,this.array),n=bt(n,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this}setXYZ(e,t,n,i){return e=e*this.data.stride+this.offset,this.normalized&&(t=bt(t,this.array),n=bt(n,this.array),i=bt(i,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=i,this}setXYZW(e,t,n,i,r){return e=e*this.data.stride+this.offset,this.normalized&&(t=bt(t,this.array),n=bt(n,this.array),i=bt(i,this.array),r=bt(r,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=i,this.data.array[e+3]=r,this}clone(e){if(e===void 0){console.log("THREE.InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let t=[];for(let n=0;n<this.count;n++){let i=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)t.push(this.data.array[i+r])}return new Rt(new this.array.constructor(t),this.itemSize,this.normalized)}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.clone(e)),new s(e.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(e){if(e===void 0){console.log("THREE.InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let t=[];for(let n=0;n<this.count;n++){let i=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)t.push(this.data.array[i+r])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:t,normalized:this.normalized}}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.toJSON(e)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}},bo=class extends un{static get type(){return"SpriteMaterial"}constructor(e){super(),this.isSpriteMaterial=!0,this.color=new Fe(16777215),this.map=null,this.alphaMap=null,this.rotation=0,this.sizeAttenuation=!0,this.transparent=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.rotation=e.rotation,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},Ys,Jr=new C,Ks=new C,js=new C,Zs=new ve,Qr=new ve,bp=new Ye,da=new C,eo=new C,fa=new C,Cf=new ve,gl=new ve,If=new ve,Ba=class extends Lt{constructor(e=new bo){if(super(),this.isSprite=!0,this.type="Sprite",Ys===void 0){Ys=new wt;let t=new Float32Array([-.5,-.5,0,0,0,.5,-.5,0,1,0,.5,.5,0,1,1,-.5,.5,0,0,1]),n=new xr(t,5);Ys.setIndex([0,1,2,0,2,3]),Ys.setAttribute("position",new _s(n,3,0,!1)),Ys.setAttribute("uv",new _s(n,2,3,!1))}this.geometry=Ys,this.material=e,this.center=new ve(.5,.5)}raycast(e,t){e.camera===null&&console.error('THREE.Sprite: "Raycaster.camera" needs to be set in order to raycast against sprites.'),Ks.setFromMatrixScale(this.matrixWorld),bp.copy(e.camera.matrixWorld),this.modelViewMatrix.multiplyMatrices(e.camera.matrixWorldInverse,this.matrixWorld),js.setFromMatrixPosition(this.modelViewMatrix),e.camera.isPerspectiveCamera&&this.material.sizeAttenuation===!1&&Ks.multiplyScalar(-js.z);let n=this.material.rotation,i,r;n!==0&&(r=Math.cos(n),i=Math.sin(n));let o=this.center;pa(da.set(-.5,-.5,0),js,o,Ks,i,r),pa(eo.set(.5,-.5,0),js,o,Ks,i,r),pa(fa.set(.5,.5,0),js,o,Ks,i,r),Cf.set(0,0),gl.set(1,0),If.set(1,1);let a=e.ray.intersectTriangle(da,eo,fa,!1,Jr);if(a===null&&(pa(eo.set(-.5,.5,0),js,o,Ks,i,r),gl.set(0,1),a=e.ray.intersectTriangle(da,fa,eo,!1,Jr),a===null))return;let c=e.ray.origin.distanceTo(Jr);c<e.near||c>e.far||t.push({distance:c,point:Jr.clone(),uv:zi.getInterpolation(Jr,da,eo,fa,Cf,gl,If,new ve),face:null,object:this})}copy(e,t){return super.copy(e,t),e.center!==void 0&&this.center.copy(e.center),this.material=e.material,this}};function pa(s,e,t,n,i,r){Zs.subVectors(s,t).addScalar(.5).multiply(n),i!==void 0?(Qr.x=r*Zs.x-i*Zs.y,Qr.y=i*Zs.x+r*Zs.y):Qr.copy(Zs),s.copy(e),s.x+=Qr.x,s.y+=Qr.y,s.applyMatrix4(bp)}var Pf=new C,Lf=new yt,Df=new yt,sM=new C,Nf=new Ye,ma=new C,yl=new yn,Uf=new Ye,xl=new vs,ka=class extends ht{constructor(e,t){super(e,t),this.isSkinnedMesh=!0,this.type="SkinnedMesh",this.bindMode=Nd,this.bindMatrix=new Ye,this.bindMatrixInverse=new Ye,this.boundingBox=null,this.boundingSphere=null}computeBoundingBox(){let e=this.geometry;this.boundingBox===null&&(this.boundingBox=new En),this.boundingBox.makeEmpty();let t=e.getAttribute("position");for(let n=0;n<t.count;n++)this.getVertexPosition(n,ma),this.boundingBox.expandByPoint(ma)}computeBoundingSphere(){let e=this.geometry;this.boundingSphere===null&&(this.boundingSphere=new yn),this.boundingSphere.makeEmpty();let t=e.getAttribute("position");for(let n=0;n<t.count;n++)this.getVertexPosition(n,ma),this.boundingSphere.expandByPoint(ma)}copy(e,t){return super.copy(e,t),this.bindMode=e.bindMode,this.bindMatrix.copy(e.bindMatrix),this.bindMatrixInverse.copy(e.bindMatrixInverse),this.skeleton=e.skeleton,e.boundingBox!==null&&(this.boundingBox=e.boundingBox.clone()),e.boundingSphere!==null&&(this.boundingSphere=e.boundingSphere.clone()),this}raycast(e,t){let n=this.material,i=this.matrixWorld;n!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),yl.copy(this.boundingSphere),yl.applyMatrix4(i),e.ray.intersectsSphere(yl)!==!1&&(Uf.copy(i).invert(),xl.copy(e.ray).applyMatrix4(Uf),!(this.boundingBox!==null&&xl.intersectsBox(this.boundingBox)===!1)&&this._computeIntersections(e,t,xl)))}getVertexPosition(e,t){return super.getVertexPosition(e,t),this.applyBoneTransform(e,t),t}bind(e,t){this.skeleton=e,t===void 0&&(this.updateMatrixWorld(!0),this.skeleton.calculateInverses(),t=this.matrixWorld),this.bindMatrix.copy(t),this.bindMatrixInverse.copy(t).invert()}pose(){this.skeleton.pose()}normalizeSkinWeights(){let e=new yt,t=this.geometry.attributes.skinWeight;for(let n=0,i=t.count;n<i;n++){e.fromBufferAttribute(t,n);let r=1/e.manhattanLength();r!==1/0?e.multiplyScalar(r):e.set(1,0,0,0),t.setXYZW(n,e.x,e.y,e.z,e.w)}}updateMatrixWorld(e){super.updateMatrixWorld(e),this.bindMode===Nd?this.bindMatrixInverse.copy(this.matrixWorld).invert():this.bindMode===P0?this.bindMatrixInverse.copy(this.bindMatrix).invert():console.warn("THREE.SkinnedMesh: Unrecognized bindMode: "+this.bindMode)}applyBoneTransform(e,t){let n=this.skeleton,i=this.geometry;Lf.fromBufferAttribute(i.attributes.skinIndex,e),Df.fromBufferAttribute(i.attributes.skinWeight,e),Pf.copy(t).applyMatrix4(this.bindMatrix),t.set(0,0,0);for(let r=0;r<4;r++){let o=Df.getComponent(r);if(o!==0){let a=Lf.getComponent(r);Nf.multiplyMatrices(n.bones[a].matrixWorld,n.boneInverses[a]),t.addScaledVector(sM.copy(Pf).applyMatrix4(Nf),o)}}return t.applyMatrix4(this.bindMatrixInverse)}},So=class extends Lt{constructor(){super(),this.isBone=!0,this.type="Bone"}},za=class extends qt{constructor(e=null,t=1,n=1,i,r,o,a,c,l=tn,h=tn,u,d){super(null,o,a,c,l,h,i,r,u,d),this.isDataTexture=!0,this.image={data:e,width:t,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}},Of=new Ye,rM=new Ye,Ha=class s{constructor(e=[],t=[]){this.uuid=Fn(),this.bones=e.slice(0),this.boneInverses=t,this.boneMatrices=null,this.boneTexture=null,this.init()}init(){let e=this.bones,t=this.boneInverses;if(this.boneMatrices=new Float32Array(e.length*16),t.length===0)this.calculateInverses();else if(e.length!==t.length){console.warn("THREE.Skeleton: Number of inverse bone matrices does not match amount of bones."),this.boneInverses=[];for(let n=0,i=this.bones.length;n<i;n++)this.boneInverses.push(new Ye)}}calculateInverses(){this.boneInverses.length=0;for(let e=0,t=this.bones.length;e<t;e++){let n=new Ye;this.bones[e]&&n.copy(this.bones[e].matrixWorld).invert(),this.boneInverses.push(n)}}pose(){for(let e=0,t=this.bones.length;e<t;e++){let n=this.bones[e];n&&n.matrixWorld.copy(this.boneInverses[e]).invert()}for(let e=0,t=this.bones.length;e<t;e++){let n=this.bones[e];n&&(n.parent&&n.parent.isBone?(n.matrix.copy(n.parent.matrixWorld).invert(),n.matrix.multiply(n.matrixWorld)):n.matrix.copy(n.matrixWorld),n.matrix.decompose(n.position,n.quaternion,n.scale))}}update(){let e=this.bones,t=this.boneInverses,n=this.boneMatrices,i=this.boneTexture;for(let r=0,o=e.length;r<o;r++){let a=e[r]?e[r].matrixWorld:rM;Of.multiplyMatrices(a,t[r]),Of.toArray(n,r*16)}i!==null&&(i.needsUpdate=!0)}clone(){return new s(this.bones,this.boneInverses)}computeBoneTexture(){let e=Math.sqrt(this.bones.length*4);e=Math.ceil(e/4)*4,e=Math.max(e,4);let t=new Float32Array(e*e*4);t.set(this.boneMatrices);let n=new za(t,e,e,Sn,On);return n.needsUpdate=!0,this.boneMatrices=t,this.boneTexture=n,this}getBoneByName(e){for(let t=0,n=this.bones.length;t<n;t++){let i=this.bones[t];if(i.name===e)return i}}dispose(){this.boneTexture!==null&&(this.boneTexture.dispose(),this.boneTexture=null)}fromJSON(e,t){this.uuid=e.uuid;for(let n=0,i=e.bones.length;n<i;n++){let r=e.bones[n],o=t[r];o===void 0&&(console.warn("THREE.Skeleton: No bone found with UUID:",r),o=new So),this.bones.push(o),this.boneInverses.push(new Ye().fromArray(e.boneInverses[n]))}return this.init(),this}toJSON(){let e={metadata:{version:4.6,type:"Skeleton",generator:"Skeleton.toJSON"},bones:[],boneInverses:[]};e.uuid=this.uuid;let t=this.bones,n=this.boneInverses;for(let i=0,r=t.length;i<r;i++){let o=t[i];e.bones.push(o.uuid);let a=n[i];e.boneInverses.push(a.toArray())}return e}},Ms=class extends Rt{constructor(e,t,n,i=1){super(e,t,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=i}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}},Js=new Ye,Ff=new Ye,ga=[],Bf=new En,oM=new Ye,to=new ht,no=new yn,Va=class extends ht{constructor(e,t,n){super(e,t),this.isInstancedMesh=!0,this.instanceMatrix=new Ms(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let i=0;i<n;i++)this.setMatrixAt(i,oM)}computeBoundingBox(){let e=this.geometry,t=this.count;this.boundingBox===null&&(this.boundingBox=new En),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,Js),Bf.copy(e.boundingBox).applyMatrix4(Js),this.boundingBox.union(Bf)}computeBoundingSphere(){let e=this.geometry,t=this.count;this.boundingSphere===null&&(this.boundingSphere=new yn),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,Js),no.copy(e.boundingSphere).applyMatrix4(Js),this.boundingSphere.union(no)}copy(e,t){return super.copy(e,t),this.instanceMatrix.copy(e.instanceMatrix),e.morphTexture!==null&&(this.morphTexture=e.morphTexture.clone()),e.instanceColor!==null&&(this.instanceColor=e.instanceColor.clone()),this.count=e.count,e.boundingBox!==null&&(this.boundingBox=e.boundingBox.clone()),e.boundingSphere!==null&&(this.boundingSphere=e.boundingSphere.clone()),this}getColorAt(e,t){t.fromArray(this.instanceColor.array,e*3)}getMatrixAt(e,t){t.fromArray(this.instanceMatrix.array,e*16)}getMorphAt(e,t){let n=t.morphTargetInfluences,i=this.morphTexture.source.data.data,r=n.length+1,o=e*r+1;for(let a=0;a<n.length;a++)n[a]=i[o+a]}raycast(e,t){let n=this.matrixWorld,i=this.count;if(to.geometry=this.geometry,to.material=this.material,to.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),no.copy(this.boundingSphere),no.applyMatrix4(n),e.ray.intersectsSphere(no)!==!1))for(let r=0;r<i;r++){this.getMatrixAt(r,Js),Ff.multiplyMatrices(n,Js),to.matrixWorld=Ff,to.raycast(e,ga);for(let o=0,a=ga.length;o<a;o++){let c=ga[o];c.instanceId=r,c.object=this,t.push(c)}ga.length=0}}setColorAt(e,t){this.instanceColor===null&&(this.instanceColor=new Ms(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),t.toArray(this.instanceColor.array,e*3)}setMatrixAt(e,t){t.toArray(this.instanceMatrix.array,e*16)}setMorphAt(e,t){let n=t.morphTargetInfluences,i=n.length+1;this.morphTexture===null&&(this.morphTexture=new za(new Float32Array(i*this.count),i,this.count,Jh,On));let r=this.morphTexture.source.data.data,o=0;for(let l=0;l<n.length;l++)o+=n[l];let a=this.geometry.morphTargetsRelative?1:1-o,c=i*e;r[c]=a,r.set(n,c+1)}updateMorphTargets(){}dispose(){return this.dispatchEvent({type:"dispose"}),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null),this}};var bs=class extends un{static get type(){return"LineBasicMaterial"}constructor(e){super(),this.isLineBasicMaterial=!0,this.color=new Fe(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.linewidth=e.linewidth,this.linecap=e.linecap,this.linejoin=e.linejoin,this.fog=e.fog,this}},Ga=new C,Wa=new C,kf=new Ye,io=new vs,ya=new yn,vl=new C,zf=new C,Wi=class extends Lt{constructor(e=new wt,t=new bs){super(),this.isLine=!0,this.type="Line",this.geometry=e,this.material=t,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,n=[0];for(let i=1,r=t.count;i<r;i++)Ga.fromBufferAttribute(t,i-1),Wa.fromBufferAttribute(t,i),n[i]=n[i-1],n[i]+=Ga.distanceTo(Wa);e.setAttribute("lineDistance",new Mt(n,1))}else console.warn("THREE.Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}raycast(e,t){let n=this.geometry,i=this.matrixWorld,r=e.params.Line.threshold,o=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),ya.copy(n.boundingSphere),ya.applyMatrix4(i),ya.radius+=r,e.ray.intersectsSphere(ya)===!1)return;kf.copy(i).invert(),io.copy(e.ray).applyMatrix4(kf);let a=r/((this.scale.x+this.scale.y+this.scale.z)/3),c=a*a,l=this.isLineSegments?2:1,h=n.index,d=n.attributes.position;if(h!==null){let f=Math.max(0,o.start),g=Math.min(h.count,o.start+o.count);for(let _=f,y=g-1;_<y;_+=l){let m=h.getX(_),w=h.getX(_+1),A=xa(this,e,io,c,m,w);A&&t.push(A)}if(this.isLineLoop){let _=h.getX(g-1),y=h.getX(f),m=xa(this,e,io,c,_,y);m&&t.push(m)}}else{let f=Math.max(0,o.start),g=Math.min(d.count,o.start+o.count);for(let _=f,y=g-1;_<y;_+=l){let m=xa(this,e,io,c,_,_+1);m&&t.push(m)}if(this.isLineLoop){let _=xa(this,e,io,c,g-1,f);_&&t.push(_)}}}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let i=t[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=i.length;r<o;r++){let a=i[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}};function xa(s,e,t,n,i,r){let o=s.geometry.attributes.position;if(Ga.fromBufferAttribute(o,i),Wa.fromBufferAttribute(o,r),t.distanceSqToSegment(Ga,Wa,vl,zf)>n)return;vl.applyMatrix4(s.matrixWorld);let c=e.ray.origin.distanceTo(vl);if(!(c<e.near||c>e.far))return{distance:c,point:zf.clone().applyMatrix4(s.matrixWorld),index:i,face:null,faceIndex:null,barycoord:null,object:s}}var Hf=new C,Vf=new C,$a=class extends Wi{constructor(e,t){super(e,t),this.isLineSegments=!0,this.type="LineSegments"}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,n=[];for(let i=0,r=t.count;i<r;i+=2)Hf.fromBufferAttribute(t,i),Vf.fromBufferAttribute(t,i+1),n[i]=i===0?0:n[i-1],n[i+1]=n[i]+Hf.distanceTo(Vf);e.setAttribute("lineDistance",new Mt(n,1))}else console.warn("THREE.LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}},Xa=class extends Wi{constructor(e,t){super(e,t),this.isLineLoop=!0,this.type="LineLoop"}},$i=class extends un{static get type(){return"PointsMaterial"}constructor(e){super(),this.isPointsMaterial=!0,this.color=new Fe(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},Gf=new Ye,Sh=new vs,va=new yn,_a=new C,Ss=class extends Lt{constructor(e=new wt,t=new $i){super(),this.isPoints=!0,this.type="Points",this.geometry=e,this.material=t,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}raycast(e,t){let n=this.geometry,i=this.matrixWorld,r=e.params.Points.threshold,o=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),va.copy(n.boundingSphere),va.applyMatrix4(i),va.radius+=r,e.ray.intersectsSphere(va)===!1)return;Gf.copy(i).invert(),Sh.copy(e.ray).applyMatrix4(Gf);let a=r/((this.scale.x+this.scale.y+this.scale.z)/3),c=a*a,l=n.index,u=n.attributes.position;if(l!==null){let d=Math.max(0,o.start),f=Math.min(l.count,o.start+o.count);for(let g=d,_=f;g<_;g++){let y=l.getX(g);_a.fromBufferAttribute(u,y),Wf(_a,y,c,i,e,t,this)}}else{let d=Math.max(0,o.start),f=Math.min(u.count,o.start+o.count);for(let g=d,_=f;g<_;g++)_a.fromBufferAttribute(u,g),Wf(_a,g,c,i,e,t,this)}}updateMorphTargets(){let t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){let i=t[n[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=i.length;r<o;r++){let a=i[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}};function Wf(s,e,t,n,i,r,o){let a=Sh.distanceSqToPoint(s);if(a<t){let c=new C;Sh.closestPointToPoint(s,c),c.applyMatrix4(n);let l=i.ray.origin.distanceTo(c);if(l<i.near||l>i.far)return;r.push({distance:l,distanceToRay:Math.sqrt(a),point:c,index:e,face:null,faceIndex:null,barycoord:null,object:o})}}var Es=class extends qt{constructor(e,t,n,i,r,o,a,c,l){super(e,t,n,i,r,o,a,c,l),this.isCanvasTexture=!0,this.needsUpdate=!0}},Tn=class{constructor(){this.type="Curve",this.arcLengthDivisions=200}getPoint(){return console.warn("THREE.Curve: .getPoint() not implemented."),null}getPointAt(e,t){let n=this.getUtoTmapping(e);return this.getPoint(n,t)}getPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPoint(n/e));return t}getSpacedPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPointAt(n/e));return t}getLength(){let e=this.getLengths();return e[e.length-1]}getLengths(e=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===e+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let t=[],n,i=this.getPoint(0),r=0;t.push(0);for(let o=1;o<=e;o++)n=this.getPoint(o/e),r+=n.distanceTo(i),t.push(r),i=n;return this.cacheArcLengths=t,t}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(e,t){let n=this.getLengths(),i=0,r=n.length,o;t?o=t:o=e*n[r-1];let a=0,c=r-1,l;for(;a<=c;)if(i=Math.floor(a+(c-a)/2),l=n[i]-o,l<0)a=i+1;else if(l>0)c=i-1;else{c=i;break}if(i=c,n[i]===o)return i/(r-1);let h=n[i],d=n[i+1]-h,f=(o-h)/d;return(i+f)/(r-1)}getTangent(e,t){let i=e-1e-4,r=e+1e-4;i<0&&(i=0),r>1&&(r=1);let o=this.getPoint(i),a=this.getPoint(r),c=t||(o.isVector2?new ve:new C);return c.copy(a).sub(o).normalize(),c}getTangentAt(e,t){let n=this.getUtoTmapping(e);return this.getTangent(n,t)}computeFrenetFrames(e,t){let n=new C,i=[],r=[],o=[],a=new C,c=new Ye;for(let f=0;f<=e;f++){let g=f/e;i[f]=this.getTangentAt(g,new C)}r[0]=new C,o[0]=new C;let l=Number.MAX_VALUE,h=Math.abs(i[0].x),u=Math.abs(i[0].y),d=Math.abs(i[0].z);h<=l&&(l=h,n.set(1,0,0)),u<=l&&(l=u,n.set(0,1,0)),d<=l&&n.set(0,0,1),a.crossVectors(i[0],n).normalize(),r[0].crossVectors(i[0],a),o[0].crossVectors(i[0],r[0]);for(let f=1;f<=e;f++){if(r[f]=r[f-1].clone(),o[f]=o[f-1].clone(),a.crossVectors(i[f-1],i[f]),a.length()>Number.EPSILON){a.normalize();let g=Math.acos(kt(i[f-1].dot(i[f]),-1,1));r[f].applyMatrix4(c.makeRotationAxis(a,g))}o[f].crossVectors(i[f],r[f])}if(t===!0){let f=Math.acos(kt(r[0].dot(r[e]),-1,1));f/=e,i[0].dot(a.crossVectors(r[0],r[e]))>0&&(f=-f);for(let g=1;g<=e;g++)r[g].applyMatrix4(c.makeRotationAxis(i[g],f*g)),o[g].crossVectors(i[g],r[g])}return{tangents:i,normals:r,binormals:o}}clone(){return new this.constructor().copy(this)}copy(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}toJSON(){let e={metadata:{version:4.6,type:"Curve",generator:"Curve.toJSON"}};return e.arcLengthDivisions=this.arcLengthDivisions,e.type=this.type,e}fromJSON(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}},Eo=class extends Tn{constructor(e=0,t=0,n=1,i=1,r=0,o=Math.PI*2,a=!1,c=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=e,this.aY=t,this.xRadius=n,this.yRadius=i,this.aStartAngle=r,this.aEndAngle=o,this.aClockwise=a,this.aRotation=c}getPoint(e,t=new ve){let n=t,i=Math.PI*2,r=this.aEndAngle-this.aStartAngle,o=Math.abs(r)<Number.EPSILON;for(;r<0;)r+=i;for(;r>i;)r-=i;r<Number.EPSILON&&(o?r=0:r=i),this.aClockwise===!0&&!o&&(r===i?r=-i:r=r-i);let a=this.aStartAngle+e*r,c=this.aX+this.xRadius*Math.cos(a),l=this.aY+this.yRadius*Math.sin(a);if(this.aRotation!==0){let h=Math.cos(this.aRotation),u=Math.sin(this.aRotation),d=c-this.aX,f=l-this.aY;c=d*h-f*u+this.aX,l=d*u+f*h+this.aY}return n.set(c,l)}copy(e){return super.copy(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}toJSON(){let e=super.toJSON();return e.aX=this.aX,e.aY=this.aY,e.xRadius=this.xRadius,e.yRadius=this.yRadius,e.aStartAngle=this.aStartAngle,e.aEndAngle=this.aEndAngle,e.aClockwise=this.aClockwise,e.aRotation=this.aRotation,e}fromJSON(e){return super.fromJSON(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}},Eh=class extends Eo{constructor(e,t,n,i,r,o){super(e,t,n,n,i,r,o),this.isArcCurve=!0,this.type="ArcCurve"}};function ou(){let s=0,e=0,t=0,n=0;function i(r,o,a,c){s=r,e=a,t=-3*r+3*o-2*a-c,n=2*r-2*o+a+c}return{initCatmullRom:function(r,o,a,c,l){i(o,a,l*(a-r),l*(c-o))},initNonuniformCatmullRom:function(r,o,a,c,l,h,u){let d=(o-r)/l-(a-r)/(l+h)+(a-o)/h,f=(a-o)/h-(c-o)/(h+u)+(c-a)/u;d*=h,f*=h,i(o,a,d,f)},calc:function(r){let o=r*r,a=o*r;return s+e*r+t*o+n*a}}}var Ma=new C,_l=new ou,Ml=new ou,bl=new ou,wh=class extends Tn{constructor(e=[],t=!1,n="centripetal",i=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=e,this.closed=t,this.curveType=n,this.tension=i}getPoint(e,t=new C){let n=t,i=this.points,r=i.length,o=(r-(this.closed?0:1))*e,a=Math.floor(o),c=o-a;this.closed?a+=a>0?0:(Math.floor(Math.abs(a)/r)+1)*r:c===0&&a===r-1&&(a=r-2,c=1);let l,h;this.closed||a>0?l=i[(a-1)%r]:(Ma.subVectors(i[0],i[1]).add(i[0]),l=Ma);let u=i[a%r],d=i[(a+1)%r];if(this.closed||a+2<r?h=i[(a+2)%r]:(Ma.subVectors(i[r-1],i[r-2]).add(i[r-1]),h=Ma),this.curveType==="centripetal"||this.curveType==="chordal"){let f=this.curveType==="chordal"?.5:.25,g=Math.pow(l.distanceToSquared(u),f),_=Math.pow(u.distanceToSquared(d),f),y=Math.pow(d.distanceToSquared(h),f);_<1e-4&&(_=1),g<1e-4&&(g=_),y<1e-4&&(y=_),_l.initNonuniformCatmullRom(l.x,u.x,d.x,h.x,g,_,y),Ml.initNonuniformCatmullRom(l.y,u.y,d.y,h.y,g,_,y),bl.initNonuniformCatmullRom(l.z,u.z,d.z,h.z,g,_,y)}else this.curveType==="catmullrom"&&(_l.initCatmullRom(l.x,u.x,d.x,h.x,this.tension),Ml.initCatmullRom(l.y,u.y,d.y,h.y,this.tension),bl.initCatmullRom(l.z,u.z,d.z,h.z,this.tension));return n.set(_l.calc(c),Ml.calc(c),bl.calc(c)),n}copy(e){super.copy(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let i=e.points[t];this.points.push(i.clone())}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,n=this.points.length;t<n;t++){let i=this.points[t];e.points.push(i.toArray())}return e.closed=this.closed,e.curveType=this.curveType,e.tension=this.tension,e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let i=e.points[t];this.points.push(new C().fromArray(i))}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}};function $f(s,e,t,n,i){let r=(n-e)*.5,o=(i-t)*.5,a=s*s,c=s*a;return(2*t-2*n+r+o)*c+(-3*t+3*n-2*r-o)*a+r*s+t}function aM(s,e){let t=1-s;return t*t*e}function cM(s,e){return 2*(1-s)*s*e}function lM(s,e){return s*s*e}function uo(s,e,t,n){return aM(s,e)+cM(s,t)+lM(s,n)}function hM(s,e){let t=1-s;return t*t*t*e}function uM(s,e){let t=1-s;return 3*t*t*s*e}function dM(s,e){return 3*(1-s)*s*s*e}function fM(s,e){return s*s*s*e}function fo(s,e,t,n,i){return hM(s,e)+uM(s,t)+dM(s,n)+fM(s,i)}var qa=class extends Tn{constructor(e=new ve,t=new ve,n=new ve,i=new ve){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=e,this.v1=t,this.v2=n,this.v3=i}getPoint(e,t=new ve){let n=t,i=this.v0,r=this.v1,o=this.v2,a=this.v3;return n.set(fo(e,i.x,r.x,o.x,a.x),fo(e,i.y,r.y,o.y,a.y)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},Th=class extends Tn{constructor(e=new C,t=new C,n=new C,i=new C){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=e,this.v1=t,this.v2=n,this.v3=i}getPoint(e,t=new C){let n=t,i=this.v0,r=this.v1,o=this.v2,a=this.v3;return n.set(fo(e,i.x,r.x,o.x,a.x),fo(e,i.y,r.y,o.y,a.y),fo(e,i.z,r.z,o.z,a.z)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},Ya=class extends Tn{constructor(e=new ve,t=new ve){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=e,this.v2=t}getPoint(e,t=new ve){let n=t;return e===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(e).add(this.v1)),n}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new ve){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Ah=class extends Tn{constructor(e=new C,t=new C){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=e,this.v2=t}getPoint(e,t=new C){let n=t;return e===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(e).add(this.v1)),n}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new C){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Ka=class extends Tn{constructor(e=new ve,t=new ve,n=new ve){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=e,this.v1=t,this.v2=n}getPoint(e,t=new ve){let n=t,i=this.v0,r=this.v1,o=this.v2;return n.set(uo(e,i.x,r.x,o.x),uo(e,i.y,r.y,o.y)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Rh=class extends Tn{constructor(e=new C,t=new C,n=new C){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=e,this.v1=t,this.v2=n}getPoint(e,t=new C){let n=t,i=this.v0,r=this.v1,o=this.v2;return n.set(uo(e,i.x,r.x,o.x),uo(e,i.y,r.y,o.y),uo(e,i.z,r.z,o.z)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},ja=class extends Tn{constructor(e=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=e}getPoint(e,t=new ve){let n=t,i=this.points,r=(i.length-1)*e,o=Math.floor(r),a=r-o,c=i[o===0?o:o-1],l=i[o],h=i[o>i.length-2?i.length-1:o+1],u=i[o>i.length-3?i.length-1:o+2];return n.set($f(a,c.x,l.x,h.x,u.x),$f(a,c.y,l.y,h.y,u.y)),n}copy(e){super.copy(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let i=e.points[t];this.points.push(i.clone())}return this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,n=this.points.length;t<n;t++){let i=this.points[t];e.points.push(i.toArray())}return e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let i=e.points[t];this.points.push(new ve().fromArray(i))}return this}},Xf=Object.freeze({__proto__:null,ArcCurve:Eh,CatmullRomCurve3:wh,CubicBezierCurve:qa,CubicBezierCurve3:Th,EllipseCurve:Eo,LineCurve:Ya,LineCurve3:Ah,QuadraticBezierCurve:Ka,QuadraticBezierCurve3:Rh,SplineCurve:ja}),Ch=class extends Tn{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1}add(e){this.curves.push(e)}closePath(){let e=this.curves[0].getPoint(0),t=this.curves[this.curves.length-1].getPoint(1);if(!e.equals(t)){let n=e.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new Xf[n](t,e))}return this}getPoint(e,t){let n=e*this.getLength(),i=this.getCurveLengths(),r=0;for(;r<i.length;){if(i[r]>=n){let o=i[r]-n,a=this.curves[r],c=a.getLength(),l=c===0?0:1-o/c;return a.getPointAt(l,t)}r++}return null}getLength(){let e=this.getCurveLengths();return e[e.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let e=[],t=0;for(let n=0,i=this.curves.length;n<i;n++)t+=this.curves[n].getLength(),e.push(t);return this.cacheLengths=e,e}getSpacedPoints(e=40){let t=[];for(let n=0;n<=e;n++)t.push(this.getPoint(n/e));return this.autoClose&&t.push(t[0]),t}getPoints(e=12){let t=[],n;for(let i=0,r=this.curves;i<r.length;i++){let o=r[i],a=o.isEllipseCurve?e*2:o.isLineCurve||o.isLineCurve3?1:o.isSplineCurve?e*o.points.length:e,c=o.getPoints(a);for(let l=0;l<c.length;l++){let h=c[l];n&&n.equals(h)||(t.push(h),n=h)}}return this.autoClose&&t.length>1&&!t[t.length-1].equals(t[0])&&t.push(t[0]),t}copy(e){super.copy(e),this.curves=[];for(let t=0,n=e.curves.length;t<n;t++){let i=e.curves[t];this.curves.push(i.clone())}return this.autoClose=e.autoClose,this}toJSON(){let e=super.toJSON();e.autoClose=this.autoClose,e.curves=[];for(let t=0,n=this.curves.length;t<n;t++){let i=this.curves[t];e.curves.push(i.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.autoClose=e.autoClose,this.curves=[];for(let t=0,n=e.curves.length;t<n;t++){let i=e.curves[t];this.curves.push(new Xf[i.type]().fromJSON(i))}return this}},Ih=class extends Ch{constructor(e){super(),this.type="Path",this.currentPoint=new ve,e&&this.setFromPoints(e)}setFromPoints(e){this.moveTo(e[0].x,e[0].y);for(let t=1,n=e.length;t<n;t++)this.lineTo(e[t].x,e[t].y);return this}moveTo(e,t){return this.currentPoint.set(e,t),this}lineTo(e,t){let n=new Ya(this.currentPoint.clone(),new ve(e,t));return this.curves.push(n),this.currentPoint.set(e,t),this}quadraticCurveTo(e,t,n,i){let r=new Ka(this.currentPoint.clone(),new ve(e,t),new ve(n,i));return this.curves.push(r),this.currentPoint.set(n,i),this}bezierCurveTo(e,t,n,i,r,o){let a=new qa(this.currentPoint.clone(),new ve(e,t),new ve(n,i),new ve(r,o));return this.curves.push(a),this.currentPoint.set(r,o),this}splineThru(e){let t=[this.currentPoint.clone()].concat(e),n=new ja(t);return this.curves.push(n),this.currentPoint.copy(e[e.length-1]),this}arc(e,t,n,i,r,o){let a=this.currentPoint.x,c=this.currentPoint.y;return this.absarc(e+a,t+c,n,i,r,o),this}absarc(e,t,n,i,r,o){return this.absellipse(e,t,n,n,i,r,o),this}ellipse(e,t,n,i,r,o,a,c){let l=this.currentPoint.x,h=this.currentPoint.y;return this.absellipse(e+l,t+h,n,i,r,o,a,c),this}absellipse(e,t,n,i,r,o,a,c){let l=new Eo(e,t,n,i,r,o,a,c);if(this.curves.length>0){let u=l.getPoint(0);u.equals(this.currentPoint)||this.lineTo(u.x,u.y)}this.curves.push(l);let h=l.getPoint(1);return this.currentPoint.copy(h),this}copy(e){return super.copy(e),this.currentPoint.copy(e.currentPoint),this}toJSON(){let e=super.toJSON();return e.currentPoint=this.currentPoint.toArray(),e}fromJSON(e){return super.fromJSON(e),this.currentPoint.fromArray(e.currentPoint),this}},Ph=class s extends wt{constructor(e=[new ve(0,-.5),new ve(.5,0),new ve(0,.5)],t=12,n=0,i=Math.PI*2){super(),this.type="LatheGeometry",this.parameters={points:e,segments:t,phiStart:n,phiLength:i},t=Math.floor(t),i=kt(i,0,Math.PI*2);let r=[],o=[],a=[],c=[],l=[],h=1/t,u=new C,d=new ve,f=new C,g=new C,_=new C,y=0,m=0;for(let w=0;w<=e.length-1;w++)switch(w){case 0:y=e[w+1].x-e[w].x,m=e[w+1].y-e[w].y,f.x=m*1,f.y=-y,f.z=m*0,_.copy(f),f.normalize(),c.push(f.x,f.y,f.z);break;case e.length-1:c.push(_.x,_.y,_.z);break;default:y=e[w+1].x-e[w].x,m=e[w+1].y-e[w].y,f.x=m*1,f.y=-y,f.z=m*0,g.copy(f),f.x+=_.x,f.y+=_.y,f.z+=_.z,f.normalize(),c.push(f.x,f.y,f.z),_.copy(g)}for(let w=0;w<=t;w++){let A=n+w*h*i,M=Math.sin(A),L=Math.cos(A);for(let P=0;P<=e.length-1;P++){u.x=e[P].x*M,u.y=e[P].y,u.z=e[P].x*L,o.push(u.x,u.y,u.z),d.x=w/t,d.y=P/(e.length-1),a.push(d.x,d.y);let D=c[3*P+0]*M,B=c[3*P+1],R=c[3*P+0]*L;l.push(D,B,R)}}for(let w=0;w<t;w++)for(let A=0;A<e.length-1;A++){let M=A+w*e.length,L=M,P=M+e.length,D=M+e.length+1,B=M+1;r.push(L,P,B),r.push(D,B,P)}this.setIndex(r),this.setAttribute("position",new Mt(o,3)),this.setAttribute("uv",new Mt(a,2)),this.setAttribute("normal",new Mt(l,3))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.points,e.segments,e.phiStart,e.phiLength)}},Za=class s extends Ph{constructor(e=1,t=1,n=4,i=8){let r=new Ih;r.absarc(0,-t/2,e,Math.PI*1.5,0),r.absarc(0,t/2,e,0,Math.PI*.5),super(r.getPoints(n),i),this.type="CapsuleGeometry",this.parameters={radius:e,length:t,capSegments:n,radialSegments:i}}static fromJSON(e){return new s(e.radius,e.length,e.capSegments,e.radialSegments)}},Ja=class s extends wt{constructor(e=1,t=32,n=0,i=Math.PI*2){super(),this.type="CircleGeometry",this.parameters={radius:e,segments:t,thetaStart:n,thetaLength:i},t=Math.max(3,t);let r=[],o=[],a=[],c=[],l=new C,h=new ve;o.push(0,0,0),a.push(0,0,1),c.push(.5,.5);for(let u=0,d=3;u<=t;u++,d+=3){let f=n+u/t*i;l.x=e*Math.cos(f),l.y=e*Math.sin(f),o.push(l.x,l.y,l.z),a.push(0,0,1),h.x=(o[d]/e+1)/2,h.y=(o[d+1]/e+1)/2,c.push(h.x,h.y)}for(let u=1;u<=t;u++)r.push(u,u+1,0);this.setIndex(r),this.setAttribute("position",new Mt(o,3)),this.setAttribute("normal",new Mt(a,3)),this.setAttribute("uv",new Mt(c,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.radius,e.segments,e.thetaStart,e.thetaLength)}},Mi=class s extends wt{constructor(e=1,t=1,n=1,i=32,r=1,o=!1,a=0,c=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:n,radialSegments:i,heightSegments:r,openEnded:o,thetaStart:a,thetaLength:c};let l=this;i=Math.floor(i),r=Math.floor(r);let h=[],u=[],d=[],f=[],g=0,_=[],y=n/2,m=0;w(),o===!1&&(e>0&&A(!0),t>0&&A(!1)),this.setIndex(h),this.setAttribute("position",new Mt(u,3)),this.setAttribute("normal",new Mt(d,3)),this.setAttribute("uv",new Mt(f,2));function w(){let M=new C,L=new C,P=0,D=(t-e)/n;for(let B=0;B<=r;B++){let R=[],T=B/r,F=T*(t-e)+e;for(let $=0;$<=i;$++){let W=$/i,X=W*c+a,J=Math.sin(X),Z=Math.cos(X);L.x=F*J,L.y=-T*n+y,L.z=F*Z,u.push(L.x,L.y,L.z),M.set(J,D,Z).normalize(),d.push(M.x,M.y,M.z),f.push(W,1-T),R.push(g++)}_.push(R)}for(let B=0;B<i;B++)for(let R=0;R<r;R++){let T=_[R][B],F=_[R+1][B],$=_[R+1][B+1],W=_[R][B+1];(e>0||R!==0)&&(h.push(T,F,W),P+=3),(t>0||R!==r-1)&&(h.push(F,$,W),P+=3)}l.addGroup(m,P,0),m+=P}function A(M){let L=g,P=new ve,D=new C,B=0,R=M===!0?e:t,T=M===!0?1:-1;for(let $=1;$<=i;$++)u.push(0,y*T,0),d.push(0,T,0),f.push(.5,.5),g++;let F=g;for(let $=0;$<=i;$++){let X=$/i*c+a,J=Math.cos(X),Z=Math.sin(X);D.x=R*Z,D.y=y*T,D.z=R*J,u.push(D.x,D.y,D.z),d.push(0,T,0),P.x=J*.5+.5,P.y=Z*.5*T+.5,f.push(P.x,P.y),g++}for(let $=0;$<i;$++){let W=L+$,X=F+$;M===!0?h.push(X,X+1,W):h.push(X+1,X,W),B+=3}l.addGroup(m,B,M===!0?1:2),m+=B}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}};var vr=class s extends wt{constructor(e=.5,t=1,n=32,i=1,r=0,o=Math.PI*2){super(),this.type="RingGeometry",this.parameters={innerRadius:e,outerRadius:t,thetaSegments:n,phiSegments:i,thetaStart:r,thetaLength:o},n=Math.max(3,n),i=Math.max(1,i);let a=[],c=[],l=[],h=[],u=e,d=(t-e)/i,f=new C,g=new ve;for(let _=0;_<=i;_++){for(let y=0;y<=n;y++){let m=r+y/n*o;f.x=u*Math.cos(m),f.y=u*Math.sin(m),c.push(f.x,f.y,f.z),l.push(0,0,1),g.x=(f.x/t+1)/2,g.y=(f.y/t+1)/2,h.push(g.x,g.y)}u+=d}for(let _=0;_<i;_++){let y=_*(n+1);for(let m=0;m<n;m++){let w=m+y,A=w,M=w+n+1,L=w+n+2,P=w+1;a.push(A,M,P),a.push(M,L,P)}}this.setIndex(a),this.setAttribute("position",new Mt(c,3)),this.setAttribute("normal",new Mt(l,3)),this.setAttribute("uv",new Mt(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.innerRadius,e.outerRadius,e.thetaSegments,e.phiSegments,e.thetaStart,e.thetaLength)}};var Qa=class s extends wt{constructor(e=1,t=32,n=16,i=0,r=Math.PI*2,o=0,a=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:n,phiStart:i,phiLength:r,thetaStart:o,thetaLength:a},t=Math.max(3,Math.floor(t)),n=Math.max(2,Math.floor(n));let c=Math.min(o+a,Math.PI),l=0,h=[],u=new C,d=new C,f=[],g=[],_=[],y=[];for(let m=0;m<=n;m++){let w=[],A=m/n,M=0;m===0&&o===0?M=.5/t:m===n&&c===Math.PI&&(M=-.5/t);for(let L=0;L<=t;L++){let P=L/t;u.x=-e*Math.cos(i+P*r)*Math.sin(o+A*a),u.y=e*Math.cos(o+A*a),u.z=e*Math.sin(i+P*r)*Math.sin(o+A*a),g.push(u.x,u.y,u.z),d.copy(u).normalize(),_.push(d.x,d.y,d.z),y.push(P+M,1-A),w.push(l++)}h.push(w)}for(let m=0;m<n;m++)for(let w=0;w<t;w++){let A=h[m][w+1],M=h[m][w],L=h[m+1][w],P=h[m+1][w+1];(m!==0||o>0)&&f.push(A,M,P),(m!==n-1||c<Math.PI)&&f.push(M,L,P)}this.setIndex(f),this.setAttribute("position",new Mt(g,3)),this.setAttribute("normal",new Mt(_,3)),this.setAttribute("uv",new Mt(y,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}};var ec=class s extends wt{constructor(e=1,t=.4,n=12,i=48,r=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:e,tube:t,radialSegments:n,tubularSegments:i,arc:r},n=Math.floor(n),i=Math.floor(i);let o=[],a=[],c=[],l=[],h=new C,u=new C,d=new C;for(let f=0;f<=n;f++)for(let g=0;g<=i;g++){let _=g/i*r,y=f/n*Math.PI*2;u.x=(e+t*Math.cos(y))*Math.cos(_),u.y=(e+t*Math.cos(y))*Math.sin(_),u.z=t*Math.sin(y),a.push(u.x,u.y,u.z),h.x=e*Math.cos(_),h.y=e*Math.sin(_),d.subVectors(u,h).normalize(),c.push(d.x,d.y,d.z),l.push(g/i),l.push(f/n)}for(let f=1;f<=n;f++)for(let g=1;g<=i;g++){let _=(i+1)*f+g-1,y=(i+1)*(f-1)+g-1,m=(i+1)*(f-1)+g,w=(i+1)*f+g;o.push(_,y,w),o.push(y,m,w)}this.setIndex(o),this.setAttribute("position",new Mt(a,3)),this.setAttribute("normal",new Mt(c,3)),this.setAttribute("uv",new Mt(l,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new s(e.radius,e.tube,e.radialSegments,e.tubularSegments,e.arc)}};var Ct=class extends un{static get type(){return"MeshStandardMaterial"}constructor(e){super(),this.isMeshStandardMaterial=!0,this.defines={STANDARD:""},this.color=new Fe(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Fe(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=dp,this.normalScale=new ve(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Kn,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:""},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},xn=class extends Ct{static get type(){return"MeshPhysicalMaterial"}constructor(e){super(),this.isMeshPhysicalMaterial=!0,this.defines={STANDARD:"",PHYSICAL:""},this.anisotropyRotation=0,this.anisotropyMap=null,this.clearcoatMap=null,this.clearcoatRoughness=0,this.clearcoatRoughnessMap=null,this.clearcoatNormalScale=new ve(1,1),this.clearcoatNormalMap=null,this.ior=1.5,Object.defineProperty(this,"reflectivity",{get:function(){return kt(2.5*(this.ior-1)/(this.ior+1),0,1)},set:function(t){this.ior=(1+.4*t)/(1-.4*t)}}),this.iridescenceMap=null,this.iridescenceIOR=1.3,this.iridescenceThicknessRange=[100,400],this.iridescenceThicknessMap=null,this.sheenColor=new Fe(0),this.sheenColorMap=null,this.sheenRoughness=1,this.sheenRoughnessMap=null,this.transmissionMap=null,this.thickness=0,this.thicknessMap=null,this.attenuationDistance=1/0,this.attenuationColor=new Fe(1,1,1),this.specularIntensity=1,this.specularIntensityMap=null,this.specularColor=new Fe(1,1,1),this.specularColorMap=null,this._anisotropy=0,this._clearcoat=0,this._dispersion=0,this._iridescence=0,this._sheen=0,this._transmission=0,this.setValues(e)}get anisotropy(){return this._anisotropy}set anisotropy(e){this._anisotropy>0!=e>0&&this.version++,this._anisotropy=e}get clearcoat(){return this._clearcoat}set clearcoat(e){this._clearcoat>0!=e>0&&this.version++,this._clearcoat=e}get iridescence(){return this._iridescence}set iridescence(e){this._iridescence>0!=e>0&&this.version++,this._iridescence=e}get dispersion(){return this._dispersion}set dispersion(e){this._dispersion>0!=e>0&&this.version++,this._dispersion=e}get sheen(){return this._sheen}set sheen(e){this._sheen>0!=e>0&&this.version++,this._sheen=e}get transmission(){return this._transmission}set transmission(e){this._transmission>0!=e>0&&this.version++,this._transmission=e}copy(e){return super.copy(e),this.defines={STANDARD:"",PHYSICAL:""},this.anisotropy=e.anisotropy,this.anisotropyRotation=e.anisotropyRotation,this.anisotropyMap=e.anisotropyMap,this.clearcoat=e.clearcoat,this.clearcoatMap=e.clearcoatMap,this.clearcoatRoughness=e.clearcoatRoughness,this.clearcoatRoughnessMap=e.clearcoatRoughnessMap,this.clearcoatNormalMap=e.clearcoatNormalMap,this.clearcoatNormalScale.copy(e.clearcoatNormalScale),this.dispersion=e.dispersion,this.ior=e.ior,this.iridescence=e.iridescence,this.iridescenceMap=e.iridescenceMap,this.iridescenceIOR=e.iridescenceIOR,this.iridescenceThicknessRange=[...e.iridescenceThicknessRange],this.iridescenceThicknessMap=e.iridescenceThicknessMap,this.sheen=e.sheen,this.sheenColor.copy(e.sheenColor),this.sheenColorMap=e.sheenColorMap,this.sheenRoughness=e.sheenRoughness,this.sheenRoughnessMap=e.sheenRoughnessMap,this.transmission=e.transmission,this.transmissionMap=e.transmissionMap,this.thickness=e.thickness,this.thicknessMap=e.thicknessMap,this.attenuationDistance=e.attenuationDistance,this.attenuationColor.copy(e.attenuationColor),this.specularIntensity=e.specularIntensity,this.specularIntensityMap=e.specularIntensityMap,this.specularColor.copy(e.specularColor),this.specularColorMap=e.specularColorMap,this}};function ba(s,e,t){return!s||!t&&s.constructor===e?s:typeof e.BYTES_PER_ELEMENT=="number"?new e(s):Array.prototype.slice.call(s)}function pM(s){return ArrayBuffer.isView(s)&&!(s instanceof DataView)}function mM(s){function e(i,r){return s[i]-s[r]}let t=s.length,n=new Array(t);for(let i=0;i!==t;++i)n[i]=i;return n.sort(e),n}function qf(s,e,t){let n=s.length,i=new s.constructor(n);for(let r=0,o=0;o!==n;++r){let a=t[r]*e;for(let c=0;c!==e;++c)i[o++]=s[a+c]}return i}function Sp(s,e,t,n){let i=1,r=s[0];for(;r!==void 0&&r[n]===void 0;)r=s[i++];if(r===void 0)return;let o=r[n];if(o!==void 0)if(Array.isArray(o))do o=r[n],o!==void 0&&(e.push(r.time),t.push.apply(t,o)),r=s[i++];while(r!==void 0);else if(o.toArray!==void 0)do o=r[n],o!==void 0&&(e.push(r.time),o.toArray(t,t.length)),r=s[i++];while(r!==void 0);else do o=r[n],o!==void 0&&(e.push(r.time),t.push(o)),r=s[i++];while(r!==void 0)}var Xi=class{constructor(e,t,n,i){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=i!==void 0?i:new t.constructor(n),this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,i=t[n],r=t[n-1];e:{t:{let o;n:{i:if(!(e<i)){for(let a=n+2;;){if(i===void 0){if(e<r)break i;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===a)break;if(r=i,i=t[++n],e<i)break t}o=t.length;break n}if(!(e>=r)){let a=t[1];e<a&&(n=2,r=a);for(let c=n-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===c)break;if(i=r,r=t[--n-1],e>=r)break t}o=n,n=0;break n}break e}for(;n<o;){let a=n+o>>>1;e<t[a]?o=a:n=a+1}if(i=t[n],r=t[n-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,r,i)}return this.interpolate_(n,r,e,i)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,i=this.valueSize,r=e*i;for(let o=0;o!==i;++o)t[o]=n[r+o];return t}interpolate_(){throw new Error("call to abstract method")}intervalChanged_(){}},Lh=class extends Xi{constructor(e,t,n,i){super(e,t,n,i),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:er,endingEnd:er}}intervalChanged_(e,t,n){let i=this.parameterPositions,r=e-2,o=e+1,a=i[r],c=i[o];if(a===void 0)switch(this.getSettings_().endingStart){case tr:r=e,a=2*t-n;break;case Ra:r=i.length-2,a=t+i[r]-i[r+1];break;default:r=e,a=n}if(c===void 0)switch(this.getSettings_().endingEnd){case tr:o=e,c=2*n-t;break;case Ra:o=1,c=n+i[1]-i[0];break;default:o=e-1,c=t}let l=(n-t)*.5,h=this.valueSize;this._weightPrev=l/(t-a),this._weightNext=l/(c-n),this._offsetPrev=r*h,this._offsetNext=o*h}interpolate_(e,t,n,i){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,c=e*a,l=c-a,h=this._offsetPrev,u=this._offsetNext,d=this._weightPrev,f=this._weightNext,g=(n-t)/(i-t),_=g*g,y=_*g,m=-d*y+2*d*_-d*g,w=(1+d)*y+(-1.5-2*d)*_+(-.5+d)*g+1,A=(-1-f)*y+(1.5+f)*_+.5*g,M=f*y-f*_;for(let L=0;L!==a;++L)r[L]=m*o[h+L]+w*o[l+L]+A*o[c+L]+M*o[u+L];return r}},tc=class extends Xi{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e,t,n,i){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,c=e*a,l=c-a,h=(n-t)/(i-t),u=1-h;for(let d=0;d!==a;++d)r[d]=o[l+d]*u+o[c+d]*h;return r}},Dh=class extends Xi{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e){return this.copySampleValue_(e-1)}},An=class{constructor(e,t,n,i){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=ba(t,this.TimeBufferType),this.values=ba(n,this.ValueBufferType),this.setInterpolation(i||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:ba(e.times,Array),values:ba(e.values,Array)};let i=e.getInterpolation();i!==e.DefaultInterpolation&&(n.interpolation=i)}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new Dh(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new tc(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new Lh(this.times,this.values,this.getValueSize(),e)}setInterpolation(e){let t;switch(e){case ur:t=this.InterpolantFactoryMethodDiscrete;break;case dr:t=this.InterpolantFactoryMethodLinear;break;case Gc:t=this.InterpolantFactoryMethodSmooth;break}if(t===void 0){let n="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(n);return console.warn("THREE.KeyframeTrack:",n),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return ur;case this.InterpolantFactoryMethodLinear:return dr;case this.InterpolantFactoryMethodSmooth:return Gc}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,i=t.length;n!==i;++n)t[n]+=e}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,i=t.length;n!==i;++n)t[n]*=e}return this}trim(e,t){let n=this.times,i=n.length,r=0,o=i-1;for(;r!==i&&n[r]<e;)++r;for(;o!==-1&&n[o]>t;)--o;if(++o,r!==0||o!==i){r>=o&&(o=Math.max(o,1),r=o-1);let a=this.getValueSize();this.times=n.slice(r,o),this.values=this.values.slice(r*a,o*a)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(console.error("THREE.KeyframeTrack: Invalid value size in track.",this),e=!1);let n=this.times,i=this.values,r=n.length;r===0&&(console.error("THREE.KeyframeTrack: Track is empty.",this),e=!1);let o=null;for(let a=0;a!==r;a++){let c=n[a];if(typeof c=="number"&&isNaN(c)){console.error("THREE.KeyframeTrack: Time is not a valid number.",this,a,c),e=!1;break}if(o!==null&&o>c){console.error("THREE.KeyframeTrack: Out of order keys.",this,a,c,o),e=!1;break}o=c}if(i!==void 0&&pM(i))for(let a=0,c=i.length;a!==c;++a){let l=i[a];if(isNaN(l)){console.error("THREE.KeyframeTrack: Value is not a valid number.",this,a,l),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),i=this.getInterpolation()===Gc,r=e.length-1,o=1;for(let a=1;a<r;++a){let c=!1,l=e[a],h=e[a+1];if(l!==h&&(a!==1||l!==e[0]))if(i)c=!0;else{let u=a*n,d=u-n,f=u+n;for(let g=0;g!==n;++g){let _=t[u+g];if(_!==t[d+g]||_!==t[f+g]){c=!0;break}}}if(c){if(a!==o){e[o]=e[a];let u=a*n,d=o*n;for(let f=0;f!==n;++f)t[d+f]=t[u+f]}++o}}if(r>0){e[o]=e[r];for(let a=r*n,c=o*n,l=0;l!==n;++l)t[c+l]=t[a+l];++o}return o!==e.length?(this.times=e.slice(0,o),this.values=t.slice(0,o*n)):(this.times=e,this.values=t),this}clone(){let e=this.times.slice(),t=this.values.slice(),n=this.constructor,i=new n(this.name,e,t);return i.createInterpolant=this.createInterpolant,i}};An.prototype.TimeBufferType=Float32Array;An.prototype.ValueBufferType=Float32Array;An.prototype.DefaultInterpolation=dr;var qi=class extends An{constructor(e,t,n){super(e,t,n)}};qi.prototype.ValueTypeName="bool";qi.prototype.ValueBufferType=Array;qi.prototype.DefaultInterpolation=ur;qi.prototype.InterpolantFactoryMethodLinear=void 0;qi.prototype.InterpolantFactoryMethodSmooth=void 0;var nc=class extends An{};nc.prototype.ValueTypeName="color";var bi=class extends An{};bi.prototype.ValueTypeName="number";var Nh=class extends Xi{constructor(e,t,n,i){super(e,t,n,i)}interpolate_(e,t,n,i){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,c=(n-t)/(i-t),l=e*a;for(let h=l+a;l!==h;l+=4)Pt.slerpFlat(r,0,o,l-a,o,l,c);return r}},Si=class extends An{InterpolantFactoryMethodLinear(e){return new Nh(this.times,this.values,this.getValueSize(),e)}};Si.prototype.ValueTypeName="quaternion";Si.prototype.InterpolantFactoryMethodSmooth=void 0;var Yi=class extends An{constructor(e,t,n){super(e,t,n)}};Yi.prototype.ValueTypeName="string";Yi.prototype.ValueBufferType=Array;Yi.prototype.DefaultInterpolation=ur;Yi.prototype.InterpolantFactoryMethodLinear=void 0;Yi.prototype.InterpolantFactoryMethodSmooth=void 0;var Ei=class extends An{};Ei.prototype.ValueTypeName="vector";var _r=class{constructor(e="",t=-1,n=[],i=nu){this.name=e,this.tracks=n,this.duration=t,this.blendMode=i,this.uuid=Fn(),this.duration<0&&this.resetDuration()}static parse(e){let t=[],n=e.tracks,i=1/(e.fps||1);for(let o=0,a=n.length;o!==a;++o)t.push(yM(n[o]).scale(i));let r=new this(e.name,e.duration,t,e.blendMode);return r.uuid=e.uuid,r}static toJSON(e){let t=[],n=e.tracks,i={name:e.name,duration:e.duration,tracks:t,uuid:e.uuid,blendMode:e.blendMode};for(let r=0,o=n.length;r!==o;++r)t.push(An.toJSON(n[r]));return i}static CreateFromMorphTargetSequence(e,t,n,i){let r=t.length,o=[];for(let a=0;a<r;a++){let c=[],l=[];c.push((a+r-1)%r,a,(a+1)%r),l.push(0,1,0);let h=mM(c);c=qf(c,1,h),l=qf(l,1,h),!i&&c[0]===0&&(c.push(r),l.push(l[0])),o.push(new bi(".morphTargetInfluences["+t[a].name+"]",c,l).scale(1/n))}return new this(e,-1,o)}static findByName(e,t){let n=e;if(!Array.isArray(e)){let i=e;n=i.geometry&&i.geometry.animations||i.animations}for(let i=0;i<n.length;i++)if(n[i].name===t)return n[i];return null}static CreateClipsFromMorphTargetSequences(e,t,n){let i={},r=/^([\w-]*?)([\d]+)$/;for(let a=0,c=e.length;a<c;a++){let l=e[a],h=l.name.match(r);if(h&&h.length>1){let u=h[1],d=i[u];d||(i[u]=d=[]),d.push(l)}}let o=[];for(let a in i)o.push(this.CreateFromMorphTargetSequence(a,i[a],t,n));return o}static parseAnimation(e,t){if(!e)return console.error("THREE.AnimationClip: No animation in JSONLoader data."),null;let n=function(u,d,f,g,_){if(f.length!==0){let y=[],m=[];Sp(f,y,m,g),y.length!==0&&_.push(new u(d,y,m))}},i=[],r=e.name||"default",o=e.fps||30,a=e.blendMode,c=e.length||-1,l=e.hierarchy||[];for(let u=0;u<l.length;u++){let d=l[u].keys;if(!(!d||d.length===0))if(d[0].morphTargets){let f={},g;for(g=0;g<d.length;g++)if(d[g].morphTargets)for(let _=0;_<d[g].morphTargets.length;_++)f[d[g].morphTargets[_]]=-1;for(let _ in f){let y=[],m=[];for(let w=0;w!==d[g].morphTargets.length;++w){let A=d[g];y.push(A.time),m.push(A.morphTarget===_?1:0)}i.push(new bi(".morphTargetInfluence["+_+"]",y,m))}c=f.length*o}else{let f=".bones["+t[u].name+"]";n(Ei,f+".position",d,"pos",i),n(Si,f+".quaternion",d,"rot",i),n(Ei,f+".scale",d,"scl",i)}}return i.length===0?null:new this(r,c,i,a)}resetDuration(){let e=this.tracks,t=0;for(let n=0,i=e.length;n!==i;++n){let r=this.tracks[n];t=Math.max(t,r.times[r.times.length-1])}return this.duration=t,this}trim(){for(let e=0;e<this.tracks.length;e++)this.tracks[e].trim(0,this.duration);return this}validate(){let e=!0;for(let t=0;t<this.tracks.length;t++)e=e&&this.tracks[t].validate();return e}optimize(){for(let e=0;e<this.tracks.length;e++)this.tracks[e].optimize();return this}clone(){let e=[];for(let t=0;t<this.tracks.length;t++)e.push(this.tracks[t].clone());return new this.constructor(this.name,this.duration,e,this.blendMode)}toJSON(){return this.constructor.toJSON(this)}};function gM(s){switch(s.toLowerCase()){case"scalar":case"double":case"float":case"number":case"integer":return bi;case"vector":case"vector2":case"vector3":case"vector4":return Ei;case"color":return nc;case"quaternion":return Si;case"bool":case"boolean":return qi;case"string":return Yi}throw new Error("THREE.KeyframeTrack: Unsupported typeName: "+s)}function yM(s){if(s.type===void 0)throw new Error("THREE.KeyframeTrack: track type undefined, can not parse");let e=gM(s.type);if(s.times===void 0){let t=[],n=[];Sp(s.keys,t,n,"value"),s.times=t,s.values=n}return e.parse!==void 0?e.parse(s):new e(s.name,s.times,s.values,s.interpolation)}var Hi={enabled:!1,files:{},add:function(s,e){this.enabled!==!1&&(this.files[s]=e)},get:function(s){if(this.enabled!==!1)return this.files[s]},remove:function(s){delete this.files[s]},clear:function(){this.files={}}},Uh=class{constructor(e,t,n){let i=this,r=!1,o=0,a=0,c,l=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=n,this.itemStart=function(h){a++,r===!1&&i.onStart!==void 0&&i.onStart(h,o,a),r=!0},this.itemEnd=function(h){o++,i.onProgress!==void 0&&i.onProgress(h,o,a),o===a&&(r=!1,i.onLoad!==void 0&&i.onLoad())},this.itemError=function(h){i.onError!==void 0&&i.onError(h)},this.resolveURL=function(h){return c?c(h):h},this.setURLModifier=function(h){return c=h,this},this.addHandler=function(h,u){return l.push(h,u),this},this.removeHandler=function(h){let u=l.indexOf(h);return u!==-1&&l.splice(u,2),this},this.getHandler=function(h){for(let u=0,d=l.length;u<d;u+=2){let f=l[u],g=l[u+1];if(f.global&&(f.lastIndex=0),f.test(h))return g}return null}}},xM=new Uh,wi=class{constructor(e){this.manager=e!==void 0?e:xM,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={}}load(){}loadAsync(e,t){let n=this;return new Promise(function(i,r){n.load(e,i,t,r)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}};wi.DEFAULT_MATERIAL_NAME="__DEFAULT";var hi={},Oh=class extends Error{constructor(e,t){super(e),this.response=t}},wo=class extends wi{constructor(e){super(e)}load(e,t,n,i){e===void 0&&(e=""),this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let r=Hi.get(e);if(r!==void 0)return this.manager.itemStart(e),setTimeout(()=>{t&&t(r),this.manager.itemEnd(e)},0),r;if(hi[e]!==void 0){hi[e].push({onLoad:t,onProgress:n,onError:i});return}hi[e]=[],hi[e].push({onLoad:t,onProgress:n,onError:i});let o=new Request(e,{headers:new Headers(this.requestHeader),credentials:this.withCredentials?"include":"same-origin"}),a=this.mimeType,c=this.responseType;fetch(o).then(l=>{if(l.status===200||l.status===0){if(l.status===0&&console.warn("THREE.FileLoader: HTTP Status 0 received."),typeof ReadableStream>"u"||l.body===void 0||l.body.getReader===void 0)return l;let h=hi[e],u=l.body.getReader(),d=l.headers.get("X-File-Size")||l.headers.get("Content-Length"),f=d?parseInt(d):0,g=f!==0,_=0,y=new ReadableStream({start(m){w();function w(){u.read().then(({done:A,value:M})=>{if(A)m.close();else{_+=M.byteLength;let L=new ProgressEvent("progress",{lengthComputable:g,loaded:_,total:f});for(let P=0,D=h.length;P<D;P++){let B=h[P];B.onProgress&&B.onProgress(L)}m.enqueue(M),w()}},A=>{m.error(A)})}}});return new Response(y)}else throw new Oh(`fetch for "${l.url}" responded with ${l.status}: ${l.statusText}`,l)}).then(l=>{switch(c){case"arraybuffer":return l.arrayBuffer();case"blob":return l.blob();case"document":return l.text().then(h=>new DOMParser().parseFromString(h,a));case"json":return l.json();default:if(a===void 0)return l.text();{let u=/charset="?([^;"\s]*)"?/i.exec(a),d=u&&u[1]?u[1].toLowerCase():void 0,f=new TextDecoder(d);return l.arrayBuffer().then(g=>f.decode(g))}}}).then(l=>{Hi.add(e,l);let h=hi[e];delete hi[e];for(let u=0,d=h.length;u<d;u++){let f=h[u];f.onLoad&&f.onLoad(l)}}).catch(l=>{let h=hi[e];if(h===void 0)throw this.manager.itemError(e),l;delete hi[e];for(let u=0,d=h.length;u<d;u++){let f=h[u];f.onError&&f.onError(l)}this.manager.itemError(e)}).finally(()=>{this.manager.itemEnd(e)}),this.manager.itemStart(e)}setResponseType(e){return this.responseType=e,this}setMimeType(e){return this.mimeType=e,this}};var Fh=class extends wi{constructor(e){super(e)}load(e,t,n,i){this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let r=this,o=Hi.get(e);if(o!==void 0)return r.manager.itemStart(e),setTimeout(function(){t&&t(o),r.manager.itemEnd(e)},0),o;let a=go("img");function c(){h(),Hi.add(e,this),t&&t(this),r.manager.itemEnd(e)}function l(u){h(),i&&i(u),r.manager.itemError(e),r.manager.itemEnd(e)}function h(){a.removeEventListener("load",c,!1),a.removeEventListener("error",l,!1)}return a.addEventListener("load",c,!1),a.addEventListener("error",l,!1),e.slice(0,5)!=="data:"&&this.crossOrigin!==void 0&&(a.crossOrigin=this.crossOrigin),r.manager.itemStart(e),a.src=e,a}};var ic=class extends wi{constructor(e){super(e)}load(e,t,n,i){let r=new qt,o=new Fh(this.manager);return o.setCrossOrigin(this.crossOrigin),o.setPath(this.path),o.load(e,function(a){r.image=a,r.needsUpdate=!0,t!==void 0&&t(r)},n,i),r}},Mr=class extends Lt{constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new Fe(e),this.intensity=t}dispose(){}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,this.groundColor!==void 0&&(t.object.groundColor=this.groundColor.getHex()),this.distance!==void 0&&(t.object.distance=this.distance),this.angle!==void 0&&(t.object.angle=this.angle),this.decay!==void 0&&(t.object.decay=this.decay),this.penumbra!==void 0&&(t.object.penumbra=this.penumbra),this.shadow!==void 0&&(t.object.shadow=this.shadow.toJSON()),this.target!==void 0&&(t.object.target=this.target.uuid),t}},To=class extends Mr{constructor(e,t,n){super(e,n),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(Lt.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Fe(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}},Sl=new Ye,Yf=new C,Kf=new C,Ao=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new ve(512,512),this.map=null,this.mapPass=null,this.matrix=new Ye,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new _o,this._frameExtents=new ve(1,1),this._viewportCount=1,this._viewports=[new yt(0,0,1,1)]}getViewportCount(){return this._viewportCount}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera,n=this.matrix;Yf.setFromMatrixPosition(e.matrixWorld),t.position.copy(Yf),Kf.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(Kf),t.updateMatrixWorld(),Sl.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),this._frustum.setFromProjectionMatrix(Sl),n.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),n.multiply(Sl)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.mapSize.copy(e.mapSize),this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return this.intensity!==1&&(e.intensity=this.intensity),this.bias!==0&&(e.bias=this.bias),this.normalBias!==0&&(e.normalBias=this.normalBias),this.radius!==1&&(e.radius=this.radius),(this.mapSize.x!==512||this.mapSize.y!==512)&&(e.mapSize=this.mapSize.toArray()),e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}},Bh=class extends Ao{constructor(){super(new zt(50,1,.5,500)),this.isSpotLightShadow=!0,this.focus=1}updateMatrices(e){let t=this.camera,n=fr*2*e.angle*this.focus,i=this.mapSize.width/this.mapSize.height,r=e.distance||t.far;(n!==t.fov||i!==t.aspect||r!==t.far)&&(t.fov=n,t.aspect=i,t.far=r,t.updateProjectionMatrix()),super.updateMatrices(e)}copy(e){return super.copy(e),this.focus=e.focus,this}},Ki=class extends Mr{constructor(e,t,n=0,i=Math.PI/3,r=0,o=2){super(e,t),this.isSpotLight=!0,this.type="SpotLight",this.position.copy(Lt.DEFAULT_UP),this.updateMatrix(),this.target=new Lt,this.distance=n,this.angle=i,this.penumbra=r,this.decay=o,this.map=null,this.shadow=new Bh}get power(){return this.intensity*Math.PI}set power(e){this.intensity=e/Math.PI}dispose(){this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.angle=e.angle,this.penumbra=e.penumbra,this.decay=e.decay,this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}},jf=new Ye,so=new C,El=new C,kh=class extends Ao{constructor(){super(new zt(90,1,.5,500)),this.isPointLightShadow=!0,this._frameExtents=new ve(4,2),this._viewportCount=6,this._viewports=[new yt(2,1,1,1),new yt(0,1,1,1),new yt(3,1,1,1),new yt(1,1,1,1),new yt(3,0,1,1),new yt(1,0,1,1)],this._cubeDirections=[new C(1,0,0),new C(-1,0,0),new C(0,0,1),new C(0,0,-1),new C(0,1,0),new C(0,-1,0)],this._cubeUps=[new C(0,1,0),new C(0,1,0),new C(0,1,0),new C(0,1,0),new C(0,0,1),new C(0,0,-1)]}updateMatrices(e,t=0){let n=this.camera,i=this.matrix,r=e.distance||n.far;r!==n.far&&(n.far=r,n.updateProjectionMatrix()),so.setFromMatrixPosition(e.matrixWorld),n.position.copy(so),El.copy(n.position),El.add(this._cubeDirections[t]),n.up.copy(this._cubeUps[t]),n.lookAt(El),n.updateMatrixWorld(),i.makeTranslation(-so.x,-so.y,-so.z),jf.multiplyMatrices(n.projectionMatrix,n.matrixWorldInverse),this._frustum.setFromProjectionMatrix(jf)}},br=class extends Mr{constructor(e,t,n=0,i=2){super(e,t),this.isPointLight=!0,this.type="PointLight",this.distance=n,this.decay=i,this.shadow=new kh}get power(){return this.intensity*4*Math.PI}set power(e){this.intensity=e/(4*Math.PI)}dispose(){this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.decay=e.decay,this.shadow=e.shadow.clone(),this}},zh=class extends Ao{constructor(){super(new mr(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},Sr=class extends Mr{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(Lt.DEFAULT_UP),this.updateMatrix(),this.target=new Lt,this.shadow=new zh}dispose(){this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}};var ji=class{static decodeText(e){if(console.warn("THREE.LoaderUtils: decodeText() has been deprecated with r165 and will be removed with r175. Use TextDecoder instead."),typeof TextDecoder<"u")return new TextDecoder().decode(e);let t="";for(let n=0,i=e.length;n<i;n++)t+=String.fromCharCode(e[n]);try{return decodeURIComponent(escape(t))}catch{return t}}static extractUrlBase(e){let t=e.lastIndexOf("/");return t===-1?"./":e.slice(0,t+1)}static resolveURL(e,t){return typeof e!="string"||e===""?"":(/^https?:\/\//i.test(t)&&/^\//.test(e)&&(t=t.replace(/(^https?:\/\/[^\/]+).*/i,"$1")),/^(https?:)?\/\//i.test(e)||/^data:.*,.*$/i.test(e)||/^blob:.*$/i.test(e)?e:t+e)}};var sc=class extends wi{constructor(e){super(e),this.isImageBitmapLoader=!0,typeof createImageBitmap>"u"&&console.warn("THREE.ImageBitmapLoader: createImageBitmap() not supported."),typeof fetch>"u"&&console.warn("THREE.ImageBitmapLoader: fetch() not supported."),this.options={premultiplyAlpha:"none"}}setOptions(e){return this.options=e,this}load(e,t,n,i){e===void 0&&(e=""),this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let r=this,o=Hi.get(e);if(o!==void 0){if(r.manager.itemStart(e),o.then){o.then(l=>{t&&t(l),r.manager.itemEnd(e)}).catch(l=>{i&&i(l)});return}return setTimeout(function(){t&&t(o),r.manager.itemEnd(e)},0),o}let a={};a.credentials=this.crossOrigin==="anonymous"?"same-origin":"include",a.headers=this.requestHeader;let c=fetch(e,a).then(function(l){return l.blob()}).then(function(l){return createImageBitmap(l,Object.assign(r.options,{colorSpaceConversion:"none"}))}).then(function(l){return Hi.add(e,l),t&&t(l),r.manager.itemEnd(e),l}).catch(function(l){i&&i(l),Hi.remove(e),r.manager.itemError(e),r.manager.itemEnd(e)});Hi.add(e,c),r.manager.itemStart(e)}};var Hh=class{constructor(e,t,n){this.binding=e,this.valueSize=n;let i,r,o;switch(t){case"quaternion":i=this._slerp,r=this._slerpAdditive,o=this._setAdditiveIdentityQuaternion,this.buffer=new Float64Array(n*6),this._workIndex=5;break;case"string":case"bool":i=this._select,r=this._select,o=this._setAdditiveIdentityOther,this.buffer=new Array(n*5);break;default:i=this._lerp,r=this._lerpAdditive,o=this._setAdditiveIdentityNumeric,this.buffer=new Float64Array(n*5)}this._mixBufferRegion=i,this._mixBufferRegionAdditive=r,this._setIdentity=o,this._origIndex=3,this._addIndex=4,this.cumulativeWeight=0,this.cumulativeWeightAdditive=0,this.useCount=0,this.referenceCount=0}accumulate(e,t){let n=this.buffer,i=this.valueSize,r=e*i+i,o=this.cumulativeWeight;if(o===0){for(let a=0;a!==i;++a)n[r+a]=n[a];o=t}else{o+=t;let a=t/o;this._mixBufferRegion(n,r,0,a,i)}this.cumulativeWeight=o}accumulateAdditive(e){let t=this.buffer,n=this.valueSize,i=n*this._addIndex;this.cumulativeWeightAdditive===0&&this._setIdentity(),this._mixBufferRegionAdditive(t,i,0,e,n),this.cumulativeWeightAdditive+=e}apply(e){let t=this.valueSize,n=this.buffer,i=e*t+t,r=this.cumulativeWeight,o=this.cumulativeWeightAdditive,a=this.binding;if(this.cumulativeWeight=0,this.cumulativeWeightAdditive=0,r<1){let c=t*this._origIndex;this._mixBufferRegion(n,i,c,1-r,t)}o>0&&this._mixBufferRegionAdditive(n,i,this._addIndex*t,1,t);for(let c=t,l=t+t;c!==l;++c)if(n[c]!==n[c+t]){a.setValue(n,i);break}}saveOriginalState(){let e=this.binding,t=this.buffer,n=this.valueSize,i=n*this._origIndex;e.getValue(t,i);for(let r=n,o=i;r!==o;++r)t[r]=t[i+r%n];this._setIdentity(),this.cumulativeWeight=0,this.cumulativeWeightAdditive=0}restoreOriginalState(){let e=this.valueSize*3;this.binding.setValue(this.buffer,e)}_setAdditiveIdentityNumeric(){let e=this._addIndex*this.valueSize,t=e+this.valueSize;for(let n=e;n<t;n++)this.buffer[n]=0}_setAdditiveIdentityQuaternion(){this._setAdditiveIdentityNumeric(),this.buffer[this._addIndex*this.valueSize+3]=1}_setAdditiveIdentityOther(){let e=this._origIndex*this.valueSize,t=this._addIndex*this.valueSize;for(let n=0;n<this.valueSize;n++)this.buffer[t+n]=this.buffer[e+n]}_select(e,t,n,i,r){if(i>=.5)for(let o=0;o!==r;++o)e[t+o]=e[n+o]}_slerp(e,t,n,i){Pt.slerpFlat(e,t,e,t,e,n,i)}_slerpAdditive(e,t,n,i,r){let o=this._workIndex*r;Pt.multiplyQuaternionsFlat(e,o,e,t,e,n),Pt.slerpFlat(e,t,e,t,e,o,i)}_lerp(e,t,n,i,r){let o=1-i;for(let a=0;a!==r;++a){let c=t+a;e[c]=e[c]*o+e[n+a]*i}}_lerpAdditive(e,t,n,i,r){for(let o=0;o!==r;++o){let a=t+o;e[a]=e[a]+e[n+o]*i}}},au="\\[\\]\\.:\\/",vM=new RegExp("["+au+"]","g"),cu="[^"+au+"]",_M="[^"+au.replace("\\.","")+"]",MM=/((?:WC+[\/:])*)/.source.replace("WC",cu),bM=/(WCOD+)?/.source.replace("WCOD",_M),SM=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",cu),EM=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",cu),wM=new RegExp("^"+MM+bM+SM+EM+"$"),TM=["material","materials","bones","map"],Vh=class{constructor(e,t,n){let i=n||Et.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,i)}getValue(e,t){this.bind();let n=this._targetGroup.nCachedObjects_,i=this._bindings[n];i!==void 0&&i.getValue(e,t)}setValue(e,t){let n=this._bindings;for(let i=this._targetGroup.nCachedObjects_,r=n.length;i!==r;++i)n[i].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].unbind()}},Et=class s{constructor(e,t,n){this.path=t,this.parsedPath=n||s.parseTrackName(t),this.node=s.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,n){return e&&e.isAnimationObjectGroup?new s.Composite(e,t,n):new s(e,t,n)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(vM,"")}static parseTrackName(e){let t=wM.exec(e);if(t===null)throw new Error("PropertyBinding: Cannot parse trackName: "+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},i=n.nodeName&&n.nodeName.lastIndexOf(".");if(i!==void 0&&i!==-1){let r=n.nodeName.substring(i+1);TM.indexOf(r)!==-1&&(n.nodeName=n.nodeName.substring(0,i),n.objectName=r)}if(n.propertyName===null||n.propertyName.length===0)throw new Error("PropertyBinding: can not parse propertyName from trackName: "+e);return n}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(r){for(let o=0;o<r.length;o++){let a=r[o];if(a.name===t||a.uuid===t)return a;let c=n(a.children);if(c)return c}return null},i=n(e.children);if(i)return i}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let i=0,r=n.length;i!==r;++i)e[t++]=n[i]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let i=0,r=n.length;i!==r;++i)n[i]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let i=0,r=n.length;i!==r;++i)n[i]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let i=0,r=n.length;i!==r;++i)n[i]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,n=t.objectName,i=t.propertyName,r=t.propertyIndex;if(e||(e=s.findNode(this.rootNode,t.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e){console.warn("THREE.PropertyBinding: No target node found for track: "+this.path+".");return}if(n){let l=t.objectIndex;switch(n){case"materials":if(!e.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.materials){console.error("THREE.PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}e=e.material.materials;break;case"bones":if(!e.skeleton){console.error("THREE.PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}e=e.skeleton.bones;for(let h=0;h<e.length;h++)if(e[h].name===l){l=h;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.map){console.error("THREE.PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}e=e.material.map;break;default:if(e[n]===void 0){console.error("THREE.PropertyBinding: Can not bind to objectName of node undefined.",this);return}e=e[n]}if(l!==void 0){if(e[l]===void 0){console.error("THREE.PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);return}e=e[l]}}let o=e[i];if(o===void 0){let l=t.nodeName;console.error("THREE.PropertyBinding: Trying to update property for track: "+l+"."+i+" but it wasn't found.",e);return}let a=this.Versioning.None;this.targetObject=e,e.needsUpdate!==void 0?a=this.Versioning.NeedsUpdate:e.matrixWorldNeedsUpdate!==void 0&&(a=this.Versioning.MatrixWorldNeedsUpdate);let c=this.BindingType.Direct;if(r!==void 0){if(i==="morphTargetInfluences"){if(!e.geometry){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!e.geometry.morphAttributes){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}e.morphTargetDictionary[r]!==void 0&&(r=e.morphTargetDictionary[r])}c=this.BindingType.ArrayElement,this.resolvedProperty=o,this.propertyIndex=r}else o.fromArray!==void 0&&o.toArray!==void 0?(c=this.BindingType.HasFromToArray,this.resolvedProperty=o):Array.isArray(o)?(c=this.BindingType.EntireArray,this.resolvedProperty=o):this.propertyName=i;this.getValue=this.GetterByBindingType[c],this.setValue=this.SetterByBindingTypeAndVersioning[c][a]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};Et.Composite=Vh;Et.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};Et.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};Et.prototype.GetterByBindingType=[Et.prototype._getValue_direct,Et.prototype._getValue_array,Et.prototype._getValue_arrayElement,Et.prototype._getValue_toArray];Et.prototype.SetterByBindingTypeAndVersioning=[[Et.prototype._setValue_direct,Et.prototype._setValue_direct_setNeedsUpdate,Et.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[Et.prototype._setValue_array,Et.prototype._setValue_array_setNeedsUpdate,Et.prototype._setValue_array_setMatrixWorldNeedsUpdate],[Et.prototype._setValue_arrayElement,Et.prototype._setValue_arrayElement_setNeedsUpdate,Et.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[Et.prototype._setValue_fromArray,Et.prototype._setValue_fromArray_setNeedsUpdate,Et.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var Gh=class{constructor(e,t,n=null,i=t.blendMode){this._mixer=e,this._clip=t,this._localRoot=n,this.blendMode=i;let r=t.tracks,o=r.length,a=new Array(o),c={endingStart:er,endingEnd:er};for(let l=0;l!==o;++l){let h=r[l].createInterpolant(null);a[l]=h,h.settings=c}this._interpolantSettings=c,this._interpolants=a,this._propertyBindings=new Array(o),this._cacheIndex=null,this._byClipCacheIndex=null,this._timeScaleInterpolant=null,this._weightInterpolant=null,this.loop=D0,this._loopCount=-1,this._startTime=null,this.time=0,this.timeScale=1,this._effectiveTimeScale=1,this.weight=1,this._effectiveWeight=1,this.repetitions=1/0,this.paused=!1,this.enabled=!0,this.clampWhenFinished=!1,this.zeroSlopeAtStart=!0,this.zeroSlopeAtEnd=!0}play(){return this._mixer._activateAction(this),this}stop(){return this._mixer._deactivateAction(this),this.reset()}reset(){return this.paused=!1,this.enabled=!0,this.time=0,this._loopCount=-1,this._startTime=null,this.stopFading().stopWarping()}isRunning(){return this.enabled&&!this.paused&&this.timeScale!==0&&this._startTime===null&&this._mixer._isActiveAction(this)}isScheduled(){return this._mixer._isActiveAction(this)}startAt(e){return this._startTime=e,this}setLoop(e,t){return this.loop=e,this.repetitions=t,this}setEffectiveWeight(e){return this.weight=e,this._effectiveWeight=this.enabled?e:0,this.stopFading()}getEffectiveWeight(){return this._effectiveWeight}fadeIn(e){return this._scheduleFading(e,0,1)}fadeOut(e){return this._scheduleFading(e,1,0)}crossFadeFrom(e,t,n){if(e.fadeOut(t),this.fadeIn(t),n){let i=this._clip.duration,r=e._clip.duration,o=r/i,a=i/r;e.warp(1,o,t),this.warp(a,1,t)}return this}crossFadeTo(e,t,n){return e.crossFadeFrom(this,t,n)}stopFading(){let e=this._weightInterpolant;return e!==null&&(this._weightInterpolant=null,this._mixer._takeBackControlInterpolant(e)),this}setEffectiveTimeScale(e){return this.timeScale=e,this._effectiveTimeScale=this.paused?0:e,this.stopWarping()}getEffectiveTimeScale(){return this._effectiveTimeScale}setDuration(e){return this.timeScale=this._clip.duration/e,this.stopWarping()}syncWith(e){return this.time=e.time,this.timeScale=e.timeScale,this.stopWarping()}halt(e){return this.warp(this._effectiveTimeScale,0,e)}warp(e,t,n){let i=this._mixer,r=i.time,o=this.timeScale,a=this._timeScaleInterpolant;a===null&&(a=i._lendControlInterpolant(),this._timeScaleInterpolant=a);let c=a.parameterPositions,l=a.sampleValues;return c[0]=r,c[1]=r+n,l[0]=e/o,l[1]=t/o,this}stopWarping(){let e=this._timeScaleInterpolant;return e!==null&&(this._timeScaleInterpolant=null,this._mixer._takeBackControlInterpolant(e)),this}getMixer(){return this._mixer}getClip(){return this._clip}getRoot(){return this._localRoot||this._mixer._root}_update(e,t,n,i){if(!this.enabled){this._updateWeight(e);return}let r=this._startTime;if(r!==null){let c=(e-r)*n;c<0||n===0?t=0:(this._startTime=null,t=n*c)}t*=this._updateTimeScale(e);let o=this._updateTime(t),a=this._updateWeight(e);if(a>0){let c=this._interpolants,l=this._propertyBindings;switch(this.blendMode){case U0:for(let h=0,u=c.length;h!==u;++h)c[h].evaluate(o),l[h].accumulateAdditive(a);break;case nu:default:for(let h=0,u=c.length;h!==u;++h)c[h].evaluate(o),l[h].accumulate(i,a)}}}_updateWeight(e){let t=0;if(this.enabled){t=this.weight;let n=this._weightInterpolant;if(n!==null){let i=n.evaluate(e)[0];t*=i,e>n.parameterPositions[1]&&(this.stopFading(),i===0&&(this.enabled=!1))}}return this._effectiveWeight=t,t}_updateTimeScale(e){let t=0;if(!this.paused){t=this.timeScale;let n=this._timeScaleInterpolant;if(n!==null){let i=n.evaluate(e)[0];t*=i,e>n.parameterPositions[1]&&(this.stopWarping(),t===0?this.paused=!0:this.timeScale=t)}}return this._effectiveTimeScale=t,t}_updateTime(e){let t=this._clip.duration,n=this.loop,i=this.time+e,r=this._loopCount,o=n===N0;if(e===0)return r===-1?i:o&&(r&1)===1?t-i:i;if(n===L0){r===-1&&(this._loopCount=0,this._setEndings(!0,!0,!1));e:{if(i>=t)i=t;else if(i<0)i=0;else{this.time=i;break e}this.clampWhenFinished?this.paused=!0:this.enabled=!1,this.time=i,this._mixer.dispatchEvent({type:"finished",action:this,direction:e<0?-1:1})}}else{if(r===-1&&(e>=0?(r=0,this._setEndings(!0,this.repetitions===0,o)):this._setEndings(this.repetitions===0,!0,o)),i>=t||i<0){let a=Math.floor(i/t);i-=t*a,r+=Math.abs(a);let c=this.repetitions-r;if(c<=0)this.clampWhenFinished?this.paused=!0:this.enabled=!1,i=e>0?t:0,this.time=i,this._mixer.dispatchEvent({type:"finished",action:this,direction:e>0?1:-1});else{if(c===1){let l=e<0;this._setEndings(l,!l,o)}else this._setEndings(!1,!1,o);this._loopCount=r,this.time=i,this._mixer.dispatchEvent({type:"loop",action:this,loopDelta:a})}}else this.time=i;if(o&&(r&1)===1)return t-i}return i}_setEndings(e,t,n){let i=this._interpolantSettings;n?(i.endingStart=tr,i.endingEnd=tr):(e?i.endingStart=this.zeroSlopeAtStart?tr:er:i.endingStart=Ra,t?i.endingEnd=this.zeroSlopeAtEnd?tr:er:i.endingEnd=Ra)}_scheduleFading(e,t,n){let i=this._mixer,r=i.time,o=this._weightInterpolant;o===null&&(o=i._lendControlInterpolant(),this._weightInterpolant=o);let a=o.parameterPositions,c=o.sampleValues;return a[0]=r,c[0]=t,a[1]=r+e,c[1]=n,this}},AM=new Float32Array(1),rc=class extends xi{constructor(e){super(),this._root=e,this._initMemoryManager(),this._accuIndex=0,this.time=0,this.timeScale=1}_bindAction(e,t){let n=e._localRoot||this._root,i=e._clip.tracks,r=i.length,o=e._propertyBindings,a=e._interpolants,c=n.uuid,l=this._bindingsByRootAndName,h=l[c];h===void 0&&(h={},l[c]=h);for(let u=0;u!==r;++u){let d=i[u],f=d.name,g=h[f];if(g!==void 0)++g.referenceCount,o[u]=g;else{if(g=o[u],g!==void 0){g._cacheIndex===null&&(++g.referenceCount,this._addInactiveBinding(g,c,f));continue}let _=t&&t._propertyBindings[u].binding.parsedPath;g=new Hh(Et.create(n,f,_),d.ValueTypeName,d.getValueSize()),++g.referenceCount,this._addInactiveBinding(g,c,f),o[u]=g}a[u].resultBuffer=g.buffer}}_activateAction(e){if(!this._isActiveAction(e)){if(e._cacheIndex===null){let n=(e._localRoot||this._root).uuid,i=e._clip.uuid,r=this._actionsByClip[i];this._bindAction(e,r&&r.knownActions[0]),this._addInactiveAction(e,i,n)}let t=e._propertyBindings;for(let n=0,i=t.length;n!==i;++n){let r=t[n];r.useCount++===0&&(this._lendBinding(r),r.saveOriginalState())}this._lendAction(e)}}_deactivateAction(e){if(this._isActiveAction(e)){let t=e._propertyBindings;for(let n=0,i=t.length;n!==i;++n){let r=t[n];--r.useCount===0&&(r.restoreOriginalState(),this._takeBackBinding(r))}this._takeBackAction(e)}}_initMemoryManager(){this._actions=[],this._nActiveActions=0,this._actionsByClip={},this._bindings=[],this._nActiveBindings=0,this._bindingsByRootAndName={},this._controlInterpolants=[],this._nActiveControlInterpolants=0;let e=this;this.stats={actions:{get total(){return e._actions.length},get inUse(){return e._nActiveActions}},bindings:{get total(){return e._bindings.length},get inUse(){return e._nActiveBindings}},controlInterpolants:{get total(){return e._controlInterpolants.length},get inUse(){return e._nActiveControlInterpolants}}}}_isActiveAction(e){let t=e._cacheIndex;return t!==null&&t<this._nActiveActions}_addInactiveAction(e,t,n){let i=this._actions,r=this._actionsByClip,o=r[t];if(o===void 0)o={knownActions:[e],actionByRoot:{}},e._byClipCacheIndex=0,r[t]=o;else{let a=o.knownActions;e._byClipCacheIndex=a.length,a.push(e)}e._cacheIndex=i.length,i.push(e),o.actionByRoot[n]=e}_removeInactiveAction(e){let t=this._actions,n=t[t.length-1],i=e._cacheIndex;n._cacheIndex=i,t[i]=n,t.pop(),e._cacheIndex=null;let r=e._clip.uuid,o=this._actionsByClip,a=o[r],c=a.knownActions,l=c[c.length-1],h=e._byClipCacheIndex;l._byClipCacheIndex=h,c[h]=l,c.pop(),e._byClipCacheIndex=null;let u=a.actionByRoot,d=(e._localRoot||this._root).uuid;delete u[d],c.length===0&&delete o[r],this._removeInactiveBindingsForAction(e)}_removeInactiveBindingsForAction(e){let t=e._propertyBindings;for(let n=0,i=t.length;n!==i;++n){let r=t[n];--r.referenceCount===0&&this._removeInactiveBinding(r)}}_lendAction(e){let t=this._actions,n=e._cacheIndex,i=this._nActiveActions++,r=t[i];e._cacheIndex=i,t[i]=e,r._cacheIndex=n,t[n]=r}_takeBackAction(e){let t=this._actions,n=e._cacheIndex,i=--this._nActiveActions,r=t[i];e._cacheIndex=i,t[i]=e,r._cacheIndex=n,t[n]=r}_addInactiveBinding(e,t,n){let i=this._bindingsByRootAndName,r=this._bindings,o=i[t];o===void 0&&(o={},i[t]=o),o[n]=e,e._cacheIndex=r.length,r.push(e)}_removeInactiveBinding(e){let t=this._bindings,n=e.binding,i=n.rootNode.uuid,r=n.path,o=this._bindingsByRootAndName,a=o[i],c=t[t.length-1],l=e._cacheIndex;c._cacheIndex=l,t[l]=c,t.pop(),delete a[r],Object.keys(a).length===0&&delete o[i]}_lendBinding(e){let t=this._bindings,n=e._cacheIndex,i=this._nActiveBindings++,r=t[i];e._cacheIndex=i,t[i]=e,r._cacheIndex=n,t[n]=r}_takeBackBinding(e){let t=this._bindings,n=e._cacheIndex,i=--this._nActiveBindings,r=t[i];e._cacheIndex=i,t[i]=e,r._cacheIndex=n,t[n]=r}_lendControlInterpolant(){let e=this._controlInterpolants,t=this._nActiveControlInterpolants++,n=e[t];return n===void 0&&(n=new tc(new Float32Array(2),new Float32Array(2),1,AM),n.__cacheIndex=t,e[t]=n),n}_takeBackControlInterpolant(e){let t=this._controlInterpolants,n=e.__cacheIndex,i=--this._nActiveControlInterpolants,r=t[i];e.__cacheIndex=i,t[i]=e,r.__cacheIndex=n,t[n]=r}clipAction(e,t,n){let i=t||this._root,r=i.uuid,o=typeof e=="string"?_r.findByName(i,e):e,a=o!==null?o.uuid:e,c=this._actionsByClip[a],l=null;if(n===void 0&&(o!==null?n=o.blendMode:n=nu),c!==void 0){let u=c.actionByRoot[r];if(u!==void 0&&u.blendMode===n)return u;l=c.knownActions[0],o===null&&(o=l._clip)}if(o===null)return null;let h=new Gh(this,o,t,n);return this._bindAction(h,l),this._addInactiveAction(h,a,r),h}existingAction(e,t){let n=t||this._root,i=n.uuid,r=typeof e=="string"?_r.findByName(n,e):e,o=r?r.uuid:e,a=this._actionsByClip[o];return a!==void 0&&a.actionByRoot[i]||null}stopAllAction(){let e=this._actions,t=this._nActiveActions;for(let n=t-1;n>=0;--n)e[n].stop();return this}update(e){e*=this.timeScale;let t=this._actions,n=this._nActiveActions,i=this.time+=e,r=Math.sign(e),o=this._accuIndex^=1;for(let l=0;l!==n;++l)t[l]._update(i,e,r,o);let a=this._bindings,c=this._nActiveBindings;for(let l=0;l!==c;++l)a[l].apply(o);return this}setTime(e){this.time=0;for(let t=0;t<this._actions.length;t++)this._actions[t].time=0;return this.update(e)}getRoot(){return this._root}uncacheClip(e){let t=this._actions,n=e.uuid,i=this._actionsByClip,r=i[n];if(r!==void 0){let o=r.knownActions;for(let a=0,c=o.length;a!==c;++a){let l=o[a];this._deactivateAction(l);let h=l._cacheIndex,u=t[t.length-1];l._cacheIndex=null,l._byClipCacheIndex=null,u._cacheIndex=h,t[h]=u,t.pop(),this._removeInactiveBindingsForAction(l)}delete i[n]}}uncacheRoot(e){let t=e.uuid,n=this._actionsByClip;for(let o in n){let a=n[o].actionByRoot,c=a[t];c!==void 0&&(this._deactivateAction(c),this._removeInactiveAction(c))}let i=this._bindingsByRootAndName,r=i[t];if(r!==void 0)for(let o in r){let a=r[o];a.restoreOriginalState(),this._removeInactiveBinding(a)}}uncacheAction(e,t){let n=this.existingAction(e,t);n!==null&&(this._deactivateAction(n),this._removeInactiveAction(n))}};var Zf=new Ye,oc=class{constructor(e,t,n=0,i=1/0){this.ray=new vs(e,t),this.near=n,this.far=i,this.camera=null,this.layers=new yo,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(e,t){this.ray.set(e,t)}setFromCamera(e,t){t.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(e.x,e.y,.5).unproject(t).sub(this.ray.origin).normalize(),this.camera=t):t.isOrthographicCamera?(this.ray.origin.set(e.x,e.y,(t.near+t.far)/(t.near-t.far)).unproject(t),this.ray.direction.set(0,0,-1).transformDirection(t.matrixWorld),this.camera=t):console.error("THREE.Raycaster: Unsupported camera type: "+t.type)}setFromXRController(e){return Zf.identity().extractRotation(e.matrixWorld),this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(Zf),this}intersectObject(e,t=!0,n=[]){return Wh(e,this,n,t),n.sort(Jf),n}intersectObjects(e,t=!0,n=[]){for(let i=0,r=e.length;i<r;i++)Wh(e[i],this,n,t);return n.sort(Jf),n}};function Jf(s,e){return s.distance-e.distance}function Wh(s,e,t,n){let i=!0;if(s.layers.test(e.layers)&&s.raycast(e,t)===!1&&(i=!1),i===!0&&n===!0){let r=s.children;for(let o=0,a=r.length;o<a;o++)Wh(r[o],e,t,!0)}}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:$h}}));typeof window<"u"&&(window.__THREE__?console.warn("WARNING: Multiple instances of Three.js being imported."):window.__THREE__=$h);var RM="wss://game-server-jxzl.onrender.com",Ep=window.__TAURI__,Bn=!!Ep;function wp(){return/^https?:$/.test(location.protocol)&&!location.hostname.endsWith("tauri.localhost")?location.origin.replace(/^http/,"ws"):RM}var Tp=()=>Ep?.window?.getCurrentWindow?.();async function lu(s){try{if(Bn){await Tp()?.setFullscreen(s);return}s&&!document.fullscreenElement&&await document.documentElement.requestFullscreen({navigationUI:"hide"}),!s&&document.fullscreenElement&&await document.exitFullscreen()}catch{}}async function Ap(){if(Bn)try{await Tp()?.close();return}catch{}window.close()}var Ip="proto.settings.v1",Pp=[["forward","Avancer"],["back","Reculer"],["left","Gauche"],["right","Droite"],["jump","Sauter / Escalader"],["sprint","Sprint"],["crouch","S'accroupir"],["aim","Viser (zoom)"],["attack","Frapper / Tirer / Utiliser"],["reload","Recharger"],["slot1","Inventaire : Poings"],["slot2","Inventaire : Pistolet"],["slot3","Inventaire : Bandage"],["heal","Se soigner (bandage direct)"],["emote","Roue d'emotes"]],dc={forward:"KeyW",back:"KeyS",left:"KeyA",right:"KeyD",jump:"Space",sprint:"ShiftLeft",crouch:"ControlLeft",aim:"Mouse2",attack:"Mouse0",emote:"KeyB",reload:"KeyR",slot1:"Digit1",slot2:"Digit2",slot3:"Digit3",heal:"KeyH"},Ts={low:{label:"Basse",shadows:0,pixelRatio:.75,aa:!1},medium:{label:"Moyenne",shadows:1024,pixelRatio:1,aa:!1},high:{label:"Haute",shadows:2048,pixelRatio:1,aa:!0},ultra:{label:"Ultra",shadows:2048,pixelRatio:1.5,aa:!0}},Lp=[60,120,144,180,240,360,0],Rp={fullscreen:Bn,quality:"high",renderScale:100,fov:75,sensitivity:50,showFps:!1,showPing:!1,showFrameTime:!1,cameraShake:100,fpsCap:0,vsync:!0,volMaster:80,volSfx:80,volMusic:50,binds:{...dc}};function CM(){try{let s=JSON.parse(localStorage.getItem(Ip)||"{}");return{...Rp,...s,binds:{...dc,...s.binds||{}}}}catch{return structuredClone(Rp)}}var Oe=CM(),Dp=new Set;function Ti(s){try{localStorage.setItem(Ip,JSON.stringify(Oe))}catch{}Dp.forEach(e=>e(s))}function fc(s){Dp.add(s)}var Np=null;navigator.keyboard?.getLayoutMap?.().then(s=>{Np=s}).catch(()=>{});var Cp={Space:"Espace",ShiftLeft:"Maj G",ShiftRight:"Maj D",ControlLeft:"Ctrl G",ControlRight:"Ctrl D",AltLeft:"Alt",AltRight:"Alt Gr",Tab:"Tab",CapsLock:"Verr Maj",Enter:"Entr\xE9e",Backspace:"Retour",Mouse0:"Clic gauche",Mouse1:"Clic molette",Mouse2:"Clic droit",Mouse3:"Souris 4",Mouse4:"Souris 5",ArrowUp:"\u2191",ArrowDown:"\u2193",ArrowLeft:"\u2190",ArrowRight:"\u2192"};function wr(s){if(!s)return"\u2014";if(Cp[s])return Cp[s];let e=Np?.get(s);return e?e.toUpperCase():s.replace(/^Key|^Digit/,"")}var hu=class{constructor(){Id(this,"ctx",null)}init(){if(this.ctx){this.ctx.resume();return}let e=this.ctx=new(window.AudioContext||window.webkitAudioContext);this.master=e.createGain(),this.comp=e.createDynamicsCompressor(),this.master.connect(this.comp).connect(e.destination),this.sfx=e.createGain(),this.sfx.connect(this.master),this.music=e.createGain(),this.music.connect(this.master),this.musicBus=e.createGain(),this.musicBus.gain.value=0,this.musicBus.connect(this.music),this.reverb=e.createConvolver(),this.reverb.buffer=this.impulse(2.4,2.5);let t=e.createGain();t.gain.value=.35,this.reverb.connect(t).connect(this.musicBus);let n=e.sampleRate*2,i=e.createBuffer(1,n,e.sampleRate),r=i.getChannelData(0);for(let o=0;o<n;o++)r[o]=Math.random()*2-1;this.noiseBuf=i,this.applyVolumes(),fc(()=>this.applyVolumes())}applyVolumes(){if(!this.ctx)return;let e=this.ctx.currentTime,t=n=>Math.pow(n/100,1.6);this.master.gain.setTargetAtTime(t(Oe.volMaster),e,.05),this.sfx.gain.setTargetAtTime(t(Oe.volSfx),e,.05),this.music.gain.setTargetAtTime(t(Oe.volMusic)*.8,e,.05)}impulse(e,t){let n=this.ctx,i=n.sampleRate*e,r=n.createBuffer(2,i,n.sampleRate);for(let o=0;o<2;o++){let a=r.getChannelData(o);for(let c=0;c<i;c++)a[c]=(Math.random()*2-1)*Math.pow(1-c/i,t)}return r}env(e,t,n,i,r){let o=e.gain;o.setValueAtTime(1e-4,t),o.exponentialRampToValueAtTime(i,t+n),o.exponentialRampToValueAtTime(1e-4,t+r)}out(e=1,t=0){let n=this.ctx.createGain();if(n.gain.value=e,t&&this.ctx.createStereoPanner){let i=this.ctx.createStereoPanner();i.pan.value=Math.max(-1,Math.min(1,t)),n.connect(i).connect(this.sfx)}else n.connect(this.sfx);return n}tone({type:e="sine",f0:t,f1:n=t,dur:i=.1,vol:r=.2,a:o=.005,dest:a,delay:c=0}){let l=this.ctx.currentTime+c,h=this.ctx.createOscillator(),u=this.ctx.createGain();h.type=e,h.frequency.setValueAtTime(t,l),n!==t&&h.frequency.exponentialRampToValueAtTime(n,l+i),this.env(u,l,o,r,i),h.connect(u).connect(a||this.sfx),h.start(l),h.stop(l+i+.05)}noise({dur:e=.1,vol:t=.2,type:n="lowpass",f0:i=1e3,f1:r=i,q:o=1,a=.003,dest:c,delay:l=0}){let h=this.ctx.currentTime+l,u=this.ctx.createBufferSource(),d=this.ctx.createBiquadFilter(),f=this.ctx.createGain();u.buffer=this.noiseBuf,u.loop=!0,d.type=n,d.Q.value=o,d.frequency.setValueAtTime(i,h),r!==i&&d.frequency.exponentialRampToValueAtTime(r,h+e),this.env(f,h,a,t,e),u.connect(d).connect(f).connect(c||this.sfx),u.start(h,Math.random()),u.stop(h+e+.05)}play(e,t={}){if(!this.ctx||this.ctx.state!=="running")return;let n=t.vol??1;if(n<.01)return;let i=this.out(n,t.pan||0),r=(c,l)=>c+Math.random()*(l-c),o=t.mat||"asphalt",a=Math.max(0,Math.min(1,t.k??.5));switch(e){case"hover":this.tone({f0:2200,dur:.035,vol:.035,dest:i});break;case"click":this.tone({type:"triangle",f0:1100,f1:700,dur:.07,vol:.18,dest:i}),this.noise({dur:.02,vol:.08,type:"highpass",f0:4e3,dest:i});break;case"back":this.tone({type:"triangle",f0:700,f1:420,dur:.08,vol:.15,dest:i});break;case"error":this.tone({type:"square",f0:220,dur:.09,vol:.06,dest:i}),this.tone({type:"square",f0:175,dur:.14,vol:.06,dest:i,delay:.1});break;case"notify":this.tone({f0:880,dur:.5,vol:.12,dest:i}),this.tone({f0:1318,dur:.6,vol:.1,dest:i,delay:.09});break;case"open":this.noise({dur:.22,vol:.12,type:"bandpass",f0:500,f1:2600,q:2,a:.05,dest:i});break;case"close":this.noise({dur:.2,vol:.1,type:"bandpass",f0:2400,f1:500,q:2,a:.04,dest:i});break;case"play":this.tone({type:"sawtooth",f0:110,f1:220,dur:.5,vol:.08,a:.02,dest:i}),this.noise({dur:.6,vol:.15,type:"bandpass",f0:300,f1:3e3,q:1.5,a:.2,dest:i});break;case"step":{let c=(t.run?1.1:.7)*(t.crouch?.45:1);this.footstep(o,c,i);break}case"jump":this.surface(o,.9,i,!1),this.noise({dur:.2,vol:.1,type:"bandpass",f0:400,f1:1300,q:1,a:.03,dest:i}),this.tone({f0:210,f1:150,dur:.12,vol:.04,dest:i,delay:.02});break;case"land":this.surface(o,.8+a*1.6,i,!0),this.noise({dur:.15,vol:.08*(.5+a),type:"bandpass",f0:700,q:.8,a:.01,dest:i}),a>.6&&this.tone({f0:140,f1:90,dur:.18,vol:.06,dest:i,delay:.05});break;case"crouch":this.noise({dur:.22,vol:.06,type:"bandpass",f0:r(900,1400),q:1.2,a:.04,dest:i});break;case"grab":this.noise({dur:.04,vol:.2,type:"highpass",f0:1500,dest:i}),this.surface(o,.7,i,!1);break;case"climb":this.noise({dur:.12,vol:.1,type:"bandpass",f0:r(700,1100),q:3,dest:i}),o==="metal"&&this.tone({type:"triangle",f0:r(260,340),dur:.18,vol:.05,dest:i});break;case"mantle":this.noise({dur:.25,vol:.16,type:"bandpass",f0:300,f1:1400,q:1,a:.03,dest:i}),this.tone({f0:180,f1:120,dur:.15,vol:.05,dest:i,delay:.05}),this.surface(o,1,i,!1,.22);break;case"swing":{let c=r(320,420);this.noise({dur:.17,vol:.22,type:"bandpass",f0:c,f1:c*4.5,q:1.8,a:.04,dest:i}),this.tone({f0:190,f1:140,dur:.08,vol:.04,dest:i});break}case"hit":this.tone({f0:r(130,160),f1:45,dur:.16,vol:.5,dest:i}),this.noise({dur:.05,vol:.4,type:"bandpass",f0:r(1200,1800),q:1.2,dest:i}),this.noise({dur:.12,vol:.25,type:"lowpass",f0:900,f1:200,dest:i,delay:.01});break;case"hitMetal":for(let c of[320,517,811])this.tone({type:"triangle",f0:c*r(.97,1.03),dur:.5,vol:.06,dest:i});this.noise({dur:.05,vol:.3,type:"highpass",f0:2e3,dest:i});break;case"hitmarker":this.tone({type:"triangle",f0:2600,dur:.05,vol:.12,dest:i});break;case"hurt":this.tone({f0:120,f1:50,dur:.22,vol:.45,dest:i}),this.noise({dur:.25,vol:.18,type:"lowpass",f0:700,f1:120,dest:i}),this.tone({type:"sawtooth",f0:260,f1:180,dur:.18,vol:.03,dest:i,delay:.03});break;case"heartbeat":this.tone({f0:60,f1:40,dur:.14,vol:.5,dest:i}),this.tone({f0:55,f1:38,dur:.16,vol:.38,dest:i,delay:.22});break;case"kill":this.tone({type:"triangle",f0:660,dur:.12,vol:.12,dest:i}),this.tone({type:"triangle",f0:990,dur:.25,vol:.12,dest:i,delay:.1});break;case"death":this.tone({type:"sawtooth",f0:220,f1:40,dur:1,vol:.1,a:.01,dest:i}),this.noise({dur:.9,vol:.16,type:"lowpass",f0:1200,f1:80,dest:i});break;case"body":this.surface(o,.6+a*1.4,i,!0),this.tone({f0:95,f1:45,dur:.18,vol:.25*(.4+a),dest:i});break;case"bigImpact":{let c=this.sfxReverb();this.tone({f0:70,f1:30,dur:.6,vol:.9,dest:i});for(let l of[88,141,209,317,466])this.tone({type:"triangle",f0:l*r(.97,1.03),dur:r(1,1.8),vol:.09,dest:c,a:.003});this.noise({dur:.25,vol:.6,type:"lowpass",f0:3e3,f1:200,dest:i}),this.noise({dur:.4,vol:.25,type:"bandpass",f0:2200,q:6,dest:c,delay:.02});break}case"whoosh":this.noise({dur:.45,vol:.2,type:"bandpass",f0:250,f1:1800,q:1.5,a:.1,dest:i});break;case"explosion":{let c=this.sfxReverb();this.tone({f0:55,f1:22,dur:1.6,vol:1,dest:i,a:.002}),this.noise({dur:2.6,vol:.9,type:"lowpass",f0:2400,f1:60,a:.002,dest:i}),this.noise({dur:2,vol:.5,type:"lowpass",f0:1500,f1:80,dest:c}),this.noise({dur:.08,vol:.8,type:"highpass",f0:1500,dest:i});for(let l=0;l<14;l++)this.noise({dur:r(.02,.06),vol:r(.05,.15),type:"bandpass",f0:r(1500,5e3),q:2,dest:i,delay:r(.1,1.2)});break}case"debris":for(let c=0;c<6;c++){let l=Math.random()<.5?"wood":"concrete";this.surface(l,r(.3,.7),i,!1,r(.4,1.6))}break;case"propBreak":this.noise({dur:.3,vol:.4,type:"bandpass",f0:r(500,900),q:1.5,dest:i});for(let c=0;c<4;c++)this.noise({dur:.04,vol:.2,type:"bandpass",f0:r(800,2e3),q:4,dest:i,delay:r(0,.15)});break;case"punchSurface":if(o==="metal")this.tone({f0:r(80,100),f1:50,dur:.35,vol:.4,dest:i}),this.tone({type:"triangle",f0:r(180,260),dur:.5,vol:.06,dest:i}),this.noise({dur:.05,vol:.2,type:"bandpass",f0:1500,q:2,dest:i});else if(o==="wood")this.tone({f0:r(150,190),f1:90,dur:.12,vol:.4,dest:i}),this.noise({dur:.08,vol:.3,type:"bandpass",f0:r(600,900),q:3,dest:i});else if(o==="concrete")this.tone({f0:110,f1:50,dur:.1,vol:.4,dest:i}),this.noise({dur:.06,vol:.35,type:"lowpass",f0:1800,f1:400,dest:i}),this.noise({dur:.15,vol:.06,type:"highpass",f0:3e3,dest:i,delay:.03});else if(o==="barrel"){for(let c of[320,517,811])this.tone({type:"triangle",f0:c*r(.97,1.03),dur:.5,vol:.06,dest:i});this.tone({f0:90,f1:60,dur:.3,vol:.3,dest:i})}break;case"gunshot":{let c=this.sfxReverb(),l=t.far?.5:1;this.noise({dur:.09,vol:.9*l,type:"highpass",f0:900,a:.001,dest:i}),this.noise({dur:.25,vol:.7,type:"lowpass",f0:3500,f1:300,a:.001,dest:i}),this.tone({f0:160,f1:45,dur:.18,vol:.7,dest:i,a:.001}),this.noise({dur:.9,vol:.25,type:"lowpass",f0:1500,f1:200,dest:c}),t.far||this.tone({type:"triangle",f0:r(3800,4400),dur:.08,vol:.03,dest:i,delay:.35});break}case"dryfire":this.noise({dur:.03,vol:.2,type:"bandpass",f0:2500,q:4,dest:i});break;case"reload":this.noise({dur:.05,vol:.2,type:"bandpass",f0:1800,q:5,dest:i}),this.noise({dur:.06,vol:.25,type:"bandpass",f0:1200,q:5,dest:i,delay:.55}),this.tone({type:"triangle",f0:900,dur:.05,vol:.06,dest:i,delay:.55}),this.noise({dur:.05,vol:.3,type:"bandpass",f0:2200,q:6,dest:i,delay:1.05});break;case"equip":this.noise({dur:.08,vol:.15,type:"bandpass",f0:1600,q:3,dest:i}),this.tone({type:"triangle",f0:700,dur:.05,vol:.05,dest:i,delay:.06});break;case"impact":o==="metal"?(this.tone({type:"triangle",f0:r(1800,2600),f1:r(900,1400),dur:.25,vol:.12,dest:i}),this.noise({dur:.04,vol:.3,type:"highpass",f0:2500,dest:i})):o==="wood"?this.noise({dur:.07,vol:.35,type:"bandpass",f0:r(700,1e3),q:3,dest:i}):this.noise({dur:.06,vol:.35,type:"bandpass",f0:r(1500,2500),q:1.5,dest:i});break;case"flesh":this.tone({f0:r(120,150),f1:60,dur:.1,vol:.5,dest:i}),this.noise({dur:.06,vol:.35,type:"bandpass",f0:900,q:1.5,dest:i});break;case"headshot":this.tone({type:"triangle",f0:1900,dur:.12,vol:.15,dest:i}),this.tone({type:"triangle",f0:2850,dur:.2,vol:.1,dest:i,delay:.05});break;case"bandage":for(let c=0;c<6;c++)this.noise({dur:.18,vol:.08,type:"bandpass",f0:r(1500,3e3),q:1.5,a:.06,dest:i,delay:c*.3});break;case"healed":this.tone({f0:520,f1:780,dur:.3,vol:.12,dest:i}),this.tone({f0:1040,dur:.4,vol:.06,dest:i,delay:.12});break;case"pickup":this.tone({type:"triangle",f0:880,dur:.1,vol:.1,dest:i}),this.tone({type:"triangle",f0:1320,dur:.18,vol:.08,dest:i,delay:.08});break;case"slide":this.noise({dur:.75,vol:.28,type:"bandpass",f0:o==="metal"?1400:700,f1:300,q:1.2,a:.03,dest:i}),this.noise({dur:.3,vol:.12,type:"bandpass",f0:500,f1:1500,q:1,a:.02,dest:i});break;case"emote":this.tone({f0:660,f1:990,dur:.15,vol:.12,dest:i}),this.tone({f0:1320,dur:.3,vol:.06,dest:i,delay:.08});break;case"wheel":this.tone({type:"triangle",f0:1500,dur:.03,vol:.06,dest:i});break;case"spawn":this.noise({dur:.7,vol:.12,type:"bandpass",f0:2400,f1:300,q:2,a:.05,dest:i}),this.tone({f0:330,f1:660,dur:.4,vol:.08,dest:i});break}}surface(e,t,n,i,r=0){let o=(c,l)=>c+Math.random()*(l-c),a=r;switch(e){case"metal":this.tone({f0:o(70,90),f1:45,dur:i?.5:.22,vol:.22*t,dest:n,delay:a}),this.tone({type:"triangle",f0:o(160,240),dur:i?.6:.25,vol:.05*t,dest:n,delay:a}),this.noise({dur:.08,vol:.12*t,type:"bandpass",f0:o(1800,2800),q:6,dest:n,delay:a});break;case"wood":this.tone({f0:o(120,150),f1:80,dur:.1,vol:.2*t,dest:n,delay:a}),this.noise({dur:.07,vol:.18*t,type:"bandpass",f0:o(500,900),q:4,dest:n,delay:a}),i&&this.noise({dur:.18,vol:.06*t,type:"bandpass",f0:o(300,500),q:8,dest:n,delay:a+.04});break;case"concrete":this.tone({f0:o(90,110),f1:50,dur:.08,vol:.2*t,dest:n,delay:a}),this.noise({dur:.06,vol:.2*t,type:"lowpass",f0:o(1200,1600),f1:300,dest:n,delay:a});break;default:this.tone({f0:o(85,105),f1:48,dur:i?.16:.07,vol:.2*t,dest:n,delay:a}),this.noise({dur:o(.06,.09),vol:.2*t,type:"lowpass",f0:o(600,900),f1:200,dest:n,delay:a}),this.noise({dur:.04,vol:.05*t,type:"highpass",f0:o(3e3,5e3),dest:n,delay:a+.01})}}footstep(e,t,n){let i=(o,a)=>o+Math.random()*(a-o),r={metal:900,wood:1100,concrete:1300,asphalt:1e3}[e]||1e3;this.tone({f0:i(70,90),f1:45,dur:.09,vol:.16*t,dest:n}),this.noise({dur:.07,vol:.14*t,type:"lowpass",f0:r,f1:r*.4,a:.006,dest:n}),this.noise({dur:.06,vol:.07*t,type:"lowpass",f0:r*.8,f1:r*.3,a:.008,dest:n,delay:i(.06,.09)}),e==="metal"&&this.tone({f0:i(110,140),dur:.22,vol:.05*t,dest:n}),e==="wood"&&this.tone({f0:i(170,210),f1:140,dur:.08,vol:.06*t,dest:n})}sfxReverb(){if(!this.rv){this.rv=this.ctx.createConvolver(),this.rv.buffer=this.impulse(2.8,2.2);let e=this.ctx.createGain();e.gain.value=.6,this.rv.connect(e).connect(this.sfx)}return this.rv}startMusic(){if(!this.ctx||this.musicOn)return;this.musicOn=!0;let e=this.ctx.currentTime;if(this.musicBus.gain.cancelScheduledValues(e),this.musicBus.gain.setTargetAtTime(1,e,.8),this.timer)return;this.bpm=92,this.step=0,this.nextTime=this.ctx.currentTime+.1,this.musicDry=this.ctx.createGain(),this.musicDry.connect(this.musicBus),this.delay=this.ctx.createDelay(1),this.delay.delayTime.value=60/this.bpm*.75;let t=this.ctx.createGain();t.gain.value=.35;let n=this.ctx.createBiquadFilter();n.type="lowpass",n.frequency.value=2500,this.delay.connect(n).connect(t).connect(this.delay),n.connect(this.musicBus),this.timer=setInterval(()=>this.schedule(),25)}stopMusic(){if(!this.ctx||!this.musicOn)return;this.musicOn=!1;let e=this.ctx.currentTime;this.musicBus.gain.cancelScheduledValues(e),this.musicBus.gain.setTargetAtTime(0,e,.6),setTimeout(()=>{this.musicOn||(clearInterval(this.timer),this.timer=null)},4e3)}schedule(){let e=60/this.bpm/4;for(;this.nextTime<this.ctx.currentTime+.15;)this.playStep(this.step,this.nextTime,e),this.step++,this.nextTime+=e}playStep(e,t,n){let i=this.ctx,r=Math.floor(e/16)%4,o=e%16,c=[[57,60,64,69],[53,57,60,65],[48,55,60,64],[55,59,62,67]][r],l=u=>440*Math.pow(2,(u-69)/12),h=(u,d,f,g,_,y,m=this.musicDry,w=.01)=>{let A=i.createOscillator(),M=i.createGain(),L=i.createBiquadFilter();A.type=u,A.frequency.value=d,L.type="lowpass",L.frequency.value=y,M.gain.setValueAtTime(1e-4,f),M.gain.exponentialRampToValueAtTime(_,f+w),M.gain.exponentialRampToValueAtTime(1e-4,f+g),A.connect(L).connect(M),M.connect(m),M.connect(this.reverb),A.start(f),A.stop(f+g+.1)};if(o===0)for(let u of c)for(let d of[-7,7]){let f=i.createOscillator(),g=i.createGain(),_=i.createBiquadFilter();f.type="sawtooth",f.frequency.value=l(u),f.detune.value=d,_.type="lowpass",_.frequency.value=900;let y=n*16;g.gain.setValueAtTime(1e-4,t),g.gain.exponentialRampToValueAtTime(.018,t+.8),g.gain.setValueAtTime(.018,t+y-.6),g.gain.exponentialRampToValueAtTime(1e-4,t+y+.4),f.connect(_).connect(g),g.connect(this.musicDry),g.connect(this.reverb),f.start(t),f.stop(t+y+.5)}if((o%4===0||o===14)&&h("triangle",l(c[0]-24),t,n*3,.16,400),o%2===0){let u=[0,1,2,3,2,1,3,2],d=c[u[o/2%8]]+12,f=i.createOscillator(),g=i.createGain();f.type="triangle",f.frequency.value=l(d),g.gain.setValueAtTime(1e-4,t),g.gain.exponentialRampToValueAtTime(.035,t+.005),g.gain.exponentialRampToValueAtTime(1e-4,t+n*1.8),f.connect(g),g.connect(this.musicDry),g.connect(this.delay),f.start(t),f.stop(t+n*2)}if(o===0||o===8||o===10){let u=i.createOscillator(),d=i.createGain();u.frequency.setValueAtTime(140,t),u.frequency.exponentialRampToValueAtTime(42,t+.18),d.gain.setValueAtTime(.22,t),d.gain.exponentialRampToValueAtTime(1e-4,t+.3),u.connect(d).connect(this.musicDry),u.start(t),u.stop(t+.35)}(o===4||o===12)&&this.noise({dur:.18,vol:.05,type:"bandpass",f0:1800,q:.8,dest:this.musicDry,delay:t-i.currentTime}),o%2===1&&this.noise({dur:.04,vol:o%4===3?.025:.015,type:"highpass",f0:7e3,dest:this.musicDry,delay:t-i.currentTime})}startAmbience(){if(!this.ctx||this.amb)return;let e=this.ctx.createBufferSource(),t=this.ctx.createBiquadFilter(),n=this.ctx.createGain(),i=this.ctx.createOscillator(),r=this.ctx.createGain();e.buffer=this.noiseBuf,e.loop=!0,t.type="lowpass",t.frequency.value=380,n.gain.value=0,i.frequency.value=.08,r.gain.value=120,i.connect(r).connect(t.frequency),e.connect(t).connect(n).connect(this.sfx),e.start(),i.start(),n.gain.setTargetAtTime(.06,this.ctx.currentTime,1.5),this.amb={s:e,g:n,lfo:i}}stopAmbience(){if(!this.amb)return;let{s:e,g:t,lfo:n}=this.amb;this.amb=null,t.gain.setTargetAtTime(0,this.ctx.currentTime,.4),setTimeout(()=>{e.stop(),n.stop()},2e3)}},le=new hu;var hm=t0(am());var cm="proto.token",lm="proto.name",Sb=wp(),Qe={client:new hm.Client(Sb),social:null,game:null,me:null,get token(){try{return localStorage.getItem(cm)}catch{return null}},set token(s){try{localStorage.setItem(cm,s)}catch{}},get savedName(){try{return localStorage.getItem(lm)}catch{return null}},set savedName(s){try{localStorage.setItem(lm,s)}catch{}},async connectSocial(s){let e=await this.client.joinOrCreate("social",{token:this.token,name:s});return this.social=e,e.onMessage("me",t=>{this.me=t,this.token=t.token,this.savedName=t.name}),e},async createPlayground(s="private"){return this.game=await this.client.create("playground",{token:this.token,privacy:s}),this.game},async joinPlayground(s){return this.game=await this.client.joinById(s,{token:this.token}),this.game},async leaveGame(){let s=this.game;if(this.game=null,s)try{await s.leave(!0)}catch{}},setStatus(s,e){try{this.social?.send("status",{status:s,roomId:e})}catch{}}};function dm(s,e=!1){let t=s[0].index!==null,n=new Set(Object.keys(s[0].attributes)),i=new Set(Object.keys(s[0].morphAttributes)),r={},o={},a=s[0].morphTargetsRelative,c=new wt,l=0;for(let h=0;h<s.length;++h){let u=s[h],d=0;if(t!==(u.index!==null))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them."),null;for(let f in u.attributes){if(!n.has(f))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+'. All geometries must have compatible attributes; make sure "'+f+'" attribute exists among all geometries, or in none of them.'),null;r[f]===void 0&&(r[f]=[]),r[f].push(u.attributes[f]),d++}if(d!==n.size)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". Make sure all geometries have the same number of attributes."),null;if(a!==u.morphTargetsRelative)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". .morphTargetsRelative must be consistent throughout all geometries."),null;for(let f in u.morphAttributes){if(!i.has(f))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+".  .morphAttributes must be consistent throughout all geometries."),null;o[f]===void 0&&(o[f]=[]),o[f].push(u.morphAttributes[f])}if(e){let f;if(t)f=u.index.count;else if(u.attributes.position!==void 0)f=u.attributes.position.count;else return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". The geometry must have either an index or a position attribute"),null;c.addGroup(l,f,h),l+=f}}if(t){let h=0,u=[];for(let d=0;d<s.length;++d){let f=s[d].index;for(let g=0;g<f.count;++g)u.push(f.getX(g)+h);h+=s[d].attributes.position.count}c.setIndex(u)}for(let h in r){let u=um(r[h]);if(!u)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+h+" attribute."),null;c.setAttribute(h,u)}for(let h in o){let u=o[h][0].length;if(u===0)break;c.morphAttributes=c.morphAttributes||{},c.morphAttributes[h]=[];for(let d=0;d<u;++d){let f=[];for(let _=0;_<o[h].length;++_)f.push(o[h][_][d]);let g=um(f);if(!g)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+h+" morphAttribute."),null;c.morphAttributes[h].push(g)}}return c}function um(s){let e,t,n,i=-1,r=0;for(let l=0;l<s.length;++l){let h=s[l];if(e===void 0&&(e=h.array.constructor),e!==h.array.constructor)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes."),null;if(t===void 0&&(t=h.itemSize),t!==h.itemSize)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes."),null;if(n===void 0&&(n=h.normalized),n!==h.normalized)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes."),null;if(i===-1&&(i=h.gpuType),i!==h.gpuType)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes."),null;r+=h.count*t}let o=new e(r),a=new Rt(o,t,n),c=0;for(let l=0;l<s.length;++l){let h=s[l];if(h.isInterleavedBufferAttribute){let u=c/t;for(let d=0,f=h.count;d<f;d++)for(let g=0;g<t;g++){let _=h.getComponent(d,g);a.setComponent(d+u,g,_)}}else o.set(h.array,c);c+=h.count*t}return i!==void 0&&(a.gpuType=i),a}function Lu(s,e){if(e===up)return console.warn("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Geometry already defined as triangles."),s;if(e===Ro||e===lc){let t=s.getIndex();if(t===null){let o=[],a=s.getAttribute("position");if(a!==void 0){for(let c=0;c<a.count;c++)o.push(c);s.setIndex(o),t=s.getIndex()}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Undefined position attribute. Processing not possible."),s}let n=t.count-2,i=[];if(e===Ro)for(let o=1;o<=n;o++)i.push(t.getX(0)),i.push(t.getX(o)),i.push(t.getX(o+1));else for(let o=0;o<n;o++)o%2===0?(i.push(t.getX(o)),i.push(t.getX(o+1)),i.push(t.getX(o+2))):(i.push(t.getX(o+2)),i.push(t.getX(o+1)),i.push(t.getX(o)));i.length/3!==n&&console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unable to generate correct amount of triangles.");let r=s.clone();return r.setIndex(i),r.clearGroups(),r}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unknown draw mode:",e),s}var Tc=class extends wi{constructor(e){super(e),this.dracoLoader=null,this.ktx2Loader=null,this.meshoptDecoder=null,this.pluginCallbacks=[],this.register(function(t){return new ku(t)}),this.register(function(t){return new zu(t)}),this.register(function(t){return new Ku(t)}),this.register(function(t){return new ju(t)}),this.register(function(t){return new Zu(t)}),this.register(function(t){return new Vu(t)}),this.register(function(t){return new Gu(t)}),this.register(function(t){return new Wu(t)}),this.register(function(t){return new $u(t)}),this.register(function(t){return new Bu(t)}),this.register(function(t){return new Xu(t)}),this.register(function(t){return new Hu(t)}),this.register(function(t){return new Yu(t)}),this.register(function(t){return new qu(t)}),this.register(function(t){return new Ou(t)}),this.register(function(t){return new Ju(t)}),this.register(function(t){return new Qu(t)})}load(e,t,n,i){let r=this,o;if(this.resourcePath!=="")o=this.resourcePath;else if(this.path!==""){let l=ji.extractUrlBase(e);o=ji.resolveURL(l,this.path)}else o=ji.extractUrlBase(e);this.manager.itemStart(e);let a=function(l){i?i(l):console.error(l),r.manager.itemError(e),r.manager.itemEnd(e)},c=new wo(this.manager);c.setPath(this.path),c.setResponseType("arraybuffer"),c.setRequestHeader(this.requestHeader),c.setWithCredentials(this.withCredentials),c.load(e,function(l){try{r.parse(l,o,function(h){t(h),r.manager.itemEnd(e)},a)}catch(h){a(h)}},n,a)}setDRACOLoader(e){return this.dracoLoader=e,this}setKTX2Loader(e){return this.ktx2Loader=e,this}setMeshoptDecoder(e){return this.meshoptDecoder=e,this}register(e){return this.pluginCallbacks.indexOf(e)===-1&&this.pluginCallbacks.push(e),this}unregister(e){return this.pluginCallbacks.indexOf(e)!==-1&&this.pluginCallbacks.splice(this.pluginCallbacks.indexOf(e),1),this}parse(e,t,n,i){let r,o={},a={},c=new TextDecoder;if(typeof e=="string")r=JSON.parse(e);else if(e instanceof ArrayBuffer)if(c.decode(new Uint8Array(e,0,4))===ym){try{o[ut.KHR_BINARY_GLTF]=new ed(e)}catch(u){i&&i(u);return}r=JSON.parse(o[ut.KHR_BINARY_GLTF].content)}else r=JSON.parse(c.decode(e));else r=e;if(r.asset===void 0||r.asset.version[0]<2){i&&i(new Error("THREE.GLTFLoader: Unsupported asset. glTF versions >=2.0 are supported."));return}let l=new ad(r,{path:t||this.resourcePath||"",crossOrigin:this.crossOrigin,requestHeader:this.requestHeader,manager:this.manager,ktx2Loader:this.ktx2Loader,meshoptDecoder:this.meshoptDecoder});l.fileLoader.setRequestHeader(this.requestHeader);for(let h=0;h<this.pluginCallbacks.length;h++){let u=this.pluginCallbacks[h](l);u.name||console.error("THREE.GLTFLoader: Invalid plugin found: missing name"),a[u.name]=u,o[u.name]=!0}if(r.extensionsUsed)for(let h=0;h<r.extensionsUsed.length;++h){let u=r.extensionsUsed[h],d=r.extensionsRequired||[];switch(u){case ut.KHR_MATERIALS_UNLIT:o[u]=new Fu;break;case ut.KHR_DRACO_MESH_COMPRESSION:o[u]=new td(r,this.dracoLoader);break;case ut.KHR_TEXTURE_TRANSFORM:o[u]=new nd;break;case ut.KHR_MESH_QUANTIZATION:o[u]=new id;break;default:d.indexOf(u)>=0&&a[u]===void 0&&console.warn('THREE.GLTFLoader: Unknown extension "'+u+'".')}}l.setExtensions(o),l.setPlugins(a),l.parse(n,i)}parseAsync(e,t){let n=this;return new Promise(function(i,r){n.parse(e,t,i,r)})}};function Eb(){let s={};return{get:function(e){return s[e]},add:function(e,t){s[e]=t},remove:function(e){delete s[e]},removeAll:function(){s={}}}}var ut={KHR_BINARY_GLTF:"KHR_binary_glTF",KHR_DRACO_MESH_COMPRESSION:"KHR_draco_mesh_compression",KHR_LIGHTS_PUNCTUAL:"KHR_lights_punctual",KHR_MATERIALS_CLEARCOAT:"KHR_materials_clearcoat",KHR_MATERIALS_DISPERSION:"KHR_materials_dispersion",KHR_MATERIALS_IOR:"KHR_materials_ior",KHR_MATERIALS_SHEEN:"KHR_materials_sheen",KHR_MATERIALS_SPECULAR:"KHR_materials_specular",KHR_MATERIALS_TRANSMISSION:"KHR_materials_transmission",KHR_MATERIALS_IRIDESCENCE:"KHR_materials_iridescence",KHR_MATERIALS_ANISOTROPY:"KHR_materials_anisotropy",KHR_MATERIALS_UNLIT:"KHR_materials_unlit",KHR_MATERIALS_VOLUME:"KHR_materials_volume",KHR_TEXTURE_BASISU:"KHR_texture_basisu",KHR_TEXTURE_TRANSFORM:"KHR_texture_transform",KHR_MESH_QUANTIZATION:"KHR_mesh_quantization",KHR_MATERIALS_EMISSIVE_STRENGTH:"KHR_materials_emissive_strength",EXT_MATERIALS_BUMP:"EXT_materials_bump",EXT_TEXTURE_WEBP:"EXT_texture_webp",EXT_TEXTURE_AVIF:"EXT_texture_avif",EXT_MESHOPT_COMPRESSION:"EXT_meshopt_compression",EXT_MESH_GPU_INSTANCING:"EXT_mesh_gpu_instancing"},Ou=class{constructor(e){this.parser=e,this.name=ut.KHR_LIGHTS_PUNCTUAL,this.cache={refs:{},uses:{}}}_markDefs(){let e=this.parser,t=this.parser.json.nodes||[];for(let n=0,i=t.length;n<i;n++){let r=t[n];r.extensions&&r.extensions[this.name]&&r.extensions[this.name].light!==void 0&&e._addNodeRef(this.cache,r.extensions[this.name].light)}}_loadLight(e){let t=this.parser,n="light:"+e,i=t.cache.get(n);if(i)return i;let r=t.json,c=((r.extensions&&r.extensions[this.name]||{}).lights||[])[e],l,h=new Fe(16777215);c.color!==void 0&&h.setRGB(c.color[0],c.color[1],c.color[2],nn);let u=c.range!==void 0?c.range:0;switch(c.type){case"directional":l=new Sr(h),l.target.position.set(0,0,-1),l.add(l.target);break;case"point":l=new br(h),l.distance=u;break;case"spot":l=new Ki(h),l.distance=u,c.spot=c.spot||{},c.spot.innerConeAngle=c.spot.innerConeAngle!==void 0?c.spot.innerConeAngle:0,c.spot.outerConeAngle=c.spot.outerConeAngle!==void 0?c.spot.outerConeAngle:Math.PI/4,l.angle=c.spot.outerConeAngle,l.penumbra=1-c.spot.innerConeAngle/c.spot.outerConeAngle,l.target.position.set(0,0,-1),l.add(l.target);break;default:throw new Error("THREE.GLTFLoader: Unexpected light type: "+c.type)}return l.position.set(0,0,0),l.decay=2,Ai(l,c),c.intensity!==void 0&&(l.intensity=c.intensity),l.name=t.createUniqueName(c.name||"light_"+e),i=Promise.resolve(l),t.cache.add(n,i),i}getDependency(e,t){if(e==="light")return this._loadLight(t)}createNodeAttachment(e){let t=this,n=this.parser,r=n.json.nodes[e],a=(r.extensions&&r.extensions[this.name]||{}).light;return a===void 0?null:this._loadLight(a).then(function(c){return n._getNodeRef(t.cache,a,c)})}},Fu=class{constructor(){this.name=ut.KHR_MATERIALS_UNLIT}getMaterialType(){return jt}extendParams(e,t,n){let i=[];e.color=new Fe(1,1,1),e.opacity=1;let r=t.pbrMetallicRoughness;if(r){if(Array.isArray(r.baseColorFactor)){let o=r.baseColorFactor;e.color.setRGB(o[0],o[1],o[2],nn),e.opacity=o[3]}r.baseColorTexture!==void 0&&i.push(n.assignTexture(e,"map",r.baseColorTexture,At))}return Promise.all(i)}},Bu=class{constructor(e){this.parser=e,this.name=ut.KHR_MATERIALS_EMISSIVE_STRENGTH}extendMaterialParams(e,t){let i=this.parser.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=i.extensions[this.name].emissiveStrength;return r!==void 0&&(t.emissiveIntensity=r),Promise.resolve()}},ku=class{constructor(e){this.parser=e,this.name=ut.KHR_MATERIALS_CLEARCOAT}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:xn}extendMaterialParams(e,t){let n=this.parser,i=n.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=[],o=i.extensions[this.name];if(o.clearcoatFactor!==void 0&&(t.clearcoat=o.clearcoatFactor),o.clearcoatTexture!==void 0&&r.push(n.assignTexture(t,"clearcoatMap",o.clearcoatTexture)),o.clearcoatRoughnessFactor!==void 0&&(t.clearcoatRoughness=o.clearcoatRoughnessFactor),o.clearcoatRoughnessTexture!==void 0&&r.push(n.assignTexture(t,"clearcoatRoughnessMap",o.clearcoatRoughnessTexture)),o.clearcoatNormalTexture!==void 0&&(r.push(n.assignTexture(t,"clearcoatNormalMap",o.clearcoatNormalTexture)),o.clearcoatNormalTexture.scale!==void 0)){let a=o.clearcoatNormalTexture.scale;t.clearcoatNormalScale=new ve(a,a)}return Promise.all(r)}},zu=class{constructor(e){this.parser=e,this.name=ut.KHR_MATERIALS_DISPERSION}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:xn}extendMaterialParams(e,t){let i=this.parser.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=i.extensions[this.name];return t.dispersion=r.dispersion!==void 0?r.dispersion:0,Promise.resolve()}},Hu=class{constructor(e){this.parser=e,this.name=ut.KHR_MATERIALS_IRIDESCENCE}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:xn}extendMaterialParams(e,t){let n=this.parser,i=n.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=[],o=i.extensions[this.name];return o.iridescenceFactor!==void 0&&(t.iridescence=o.iridescenceFactor),o.iridescenceTexture!==void 0&&r.push(n.assignTexture(t,"iridescenceMap",o.iridescenceTexture)),o.iridescenceIor!==void 0&&(t.iridescenceIOR=o.iridescenceIor),t.iridescenceThicknessRange===void 0&&(t.iridescenceThicknessRange=[100,400]),o.iridescenceThicknessMinimum!==void 0&&(t.iridescenceThicknessRange[0]=o.iridescenceThicknessMinimum),o.iridescenceThicknessMaximum!==void 0&&(t.iridescenceThicknessRange[1]=o.iridescenceThicknessMaximum),o.iridescenceThicknessTexture!==void 0&&r.push(n.assignTexture(t,"iridescenceThicknessMap",o.iridescenceThicknessTexture)),Promise.all(r)}},Vu=class{constructor(e){this.parser=e,this.name=ut.KHR_MATERIALS_SHEEN}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:xn}extendMaterialParams(e,t){let n=this.parser,i=n.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=[];t.sheenColor=new Fe(0,0,0),t.sheenRoughness=0,t.sheen=1;let o=i.extensions[this.name];if(o.sheenColorFactor!==void 0){let a=o.sheenColorFactor;t.sheenColor.setRGB(a[0],a[1],a[2],nn)}return o.sheenRoughnessFactor!==void 0&&(t.sheenRoughness=o.sheenRoughnessFactor),o.sheenColorTexture!==void 0&&r.push(n.assignTexture(t,"sheenColorMap",o.sheenColorTexture,At)),o.sheenRoughnessTexture!==void 0&&r.push(n.assignTexture(t,"sheenRoughnessMap",o.sheenRoughnessTexture)),Promise.all(r)}},Gu=class{constructor(e){this.parser=e,this.name=ut.KHR_MATERIALS_TRANSMISSION}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:xn}extendMaterialParams(e,t){let n=this.parser,i=n.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=[],o=i.extensions[this.name];return o.transmissionFactor!==void 0&&(t.transmission=o.transmissionFactor),o.transmissionTexture!==void 0&&r.push(n.assignTexture(t,"transmissionMap",o.transmissionTexture)),Promise.all(r)}},Wu=class{constructor(e){this.parser=e,this.name=ut.KHR_MATERIALS_VOLUME}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:xn}extendMaterialParams(e,t){let n=this.parser,i=n.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=[],o=i.extensions[this.name];t.thickness=o.thicknessFactor!==void 0?o.thicknessFactor:0,o.thicknessTexture!==void 0&&r.push(n.assignTexture(t,"thicknessMap",o.thicknessTexture)),t.attenuationDistance=o.attenuationDistance||1/0;let a=o.attenuationColor||[1,1,1];return t.attenuationColor=new Fe().setRGB(a[0],a[1],a[2],nn),Promise.all(r)}},$u=class{constructor(e){this.parser=e,this.name=ut.KHR_MATERIALS_IOR}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:xn}extendMaterialParams(e,t){let i=this.parser.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=i.extensions[this.name];return t.ior=r.ior!==void 0?r.ior:1.5,Promise.resolve()}},Xu=class{constructor(e){this.parser=e,this.name=ut.KHR_MATERIALS_SPECULAR}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:xn}extendMaterialParams(e,t){let n=this.parser,i=n.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=[],o=i.extensions[this.name];t.specularIntensity=o.specularFactor!==void 0?o.specularFactor:1,o.specularTexture!==void 0&&r.push(n.assignTexture(t,"specularIntensityMap",o.specularTexture));let a=o.specularColorFactor||[1,1,1];return t.specularColor=new Fe().setRGB(a[0],a[1],a[2],nn),o.specularColorTexture!==void 0&&r.push(n.assignTexture(t,"specularColorMap",o.specularColorTexture,At)),Promise.all(r)}},qu=class{constructor(e){this.parser=e,this.name=ut.EXT_MATERIALS_BUMP}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:xn}extendMaterialParams(e,t){let n=this.parser,i=n.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=[],o=i.extensions[this.name];return t.bumpScale=o.bumpFactor!==void 0?o.bumpFactor:1,o.bumpTexture!==void 0&&r.push(n.assignTexture(t,"bumpMap",o.bumpTexture)),Promise.all(r)}},Yu=class{constructor(e){this.parser=e,this.name=ut.KHR_MATERIALS_ANISOTROPY}getMaterialType(e){let n=this.parser.json.materials[e];return!n.extensions||!n.extensions[this.name]?null:xn}extendMaterialParams(e,t){let n=this.parser,i=n.json.materials[e];if(!i.extensions||!i.extensions[this.name])return Promise.resolve();let r=[],o=i.extensions[this.name];return o.anisotropyStrength!==void 0&&(t.anisotropy=o.anisotropyStrength),o.anisotropyRotation!==void 0&&(t.anisotropyRotation=o.anisotropyRotation),o.anisotropyTexture!==void 0&&r.push(n.assignTexture(t,"anisotropyMap",o.anisotropyTexture)),Promise.all(r)}},Ku=class{constructor(e){this.parser=e,this.name=ut.KHR_TEXTURE_BASISU}loadTexture(e){let t=this.parser,n=t.json,i=n.textures[e];if(!i.extensions||!i.extensions[this.name])return null;let r=i.extensions[this.name],o=t.options.ktx2Loader;if(!o){if(n.extensionsRequired&&n.extensionsRequired.indexOf(this.name)>=0)throw new Error("THREE.GLTFLoader: setKTX2Loader must be called before loading KTX2 textures");return null}return t.loadTextureImage(e,r.source,o)}},ju=class{constructor(e){this.parser=e,this.name=ut.EXT_TEXTURE_WEBP,this.isSupported=null}loadTexture(e){let t=this.name,n=this.parser,i=n.json,r=i.textures[e];if(!r.extensions||!r.extensions[t])return null;let o=r.extensions[t],a=i.images[o.source],c=n.textureLoader;if(a.uri){let l=n.options.manager.getHandler(a.uri);l!==null&&(c=l)}return this.detectSupport().then(function(l){if(l)return n.loadTextureImage(e,o.source,c);if(i.extensionsRequired&&i.extensionsRequired.indexOf(t)>=0)throw new Error("THREE.GLTFLoader: WebP required by asset but unsupported.");return n.loadTexture(e)})}detectSupport(){return this.isSupported||(this.isSupported=new Promise(function(e){let t=new Image;t.src="data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA",t.onload=t.onerror=function(){e(t.height===1)}})),this.isSupported}},Zu=class{constructor(e){this.parser=e,this.name=ut.EXT_TEXTURE_AVIF,this.isSupported=null}loadTexture(e){let t=this.name,n=this.parser,i=n.json,r=i.textures[e];if(!r.extensions||!r.extensions[t])return null;let o=r.extensions[t],a=i.images[o.source],c=n.textureLoader;if(a.uri){let l=n.options.manager.getHandler(a.uri);l!==null&&(c=l)}return this.detectSupport().then(function(l){if(l)return n.loadTextureImage(e,o.source,c);if(i.extensionsRequired&&i.extensionsRequired.indexOf(t)>=0)throw new Error("THREE.GLTFLoader: AVIF required by asset but unsupported.");return n.loadTexture(e)})}detectSupport(){return this.isSupported||(this.isSupported=new Promise(function(e){let t=new Image;t.src="data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAABcAAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQAMAAAAABNjb2xybmNseAACAAIABoAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAAB9tZGF0EgAKCBgABogQEDQgMgkQAAAAB8dSLfI=",t.onload=t.onerror=function(){e(t.height===1)}})),this.isSupported}},Ju=class{constructor(e){this.name=ut.EXT_MESHOPT_COMPRESSION,this.parser=e}loadBufferView(e){let t=this.parser.json,n=t.bufferViews[e];if(n.extensions&&n.extensions[this.name]){let i=n.extensions[this.name],r=this.parser.getDependency("buffer",i.buffer),o=this.parser.options.meshoptDecoder;if(!o||!o.supported){if(t.extensionsRequired&&t.extensionsRequired.indexOf(this.name)>=0)throw new Error("THREE.GLTFLoader: setMeshoptDecoder must be called before loading compressed files");return null}return r.then(function(a){let c=i.byteOffset||0,l=i.byteLength||0,h=i.count,u=i.byteStride,d=new Uint8Array(a,c,l);return o.decodeGltfBufferAsync?o.decodeGltfBufferAsync(h,u,d,i.mode,i.filter).then(function(f){return f.buffer}):o.ready.then(function(){let f=new ArrayBuffer(h*u);return o.decodeGltfBuffer(new Uint8Array(f),h,u,d,i.mode,i.filter),f})})}else return null}},Qu=class{constructor(e){this.name=ut.EXT_MESH_GPU_INSTANCING,this.parser=e}createNodeMesh(e){let t=this.parser.json,n=t.nodes[e];if(!n.extensions||!n.extensions[this.name]||n.mesh===void 0)return null;let i=t.meshes[n.mesh];for(let l of i.primitives)if(l.mode!==In.TRIANGLES&&l.mode!==In.TRIANGLE_STRIP&&l.mode!==In.TRIANGLE_FAN&&l.mode!==void 0)return null;let o=n.extensions[this.name].attributes,a=[],c={};for(let l in o)a.push(this.parser.getDependency("accessor",o[l]).then(h=>(c[l]=h,c[l])));return a.length<1?null:(a.push(this.parser.createNodeMesh(e)),Promise.all(a).then(l=>{let h=l.pop(),u=h.isGroup?h.children:[h],d=l[0].count,f=[];for(let g of u){let _=new Ye,y=new C,m=new Pt,w=new C(1,1,1),A=new Va(g.geometry,g.material,d);for(let M=0;M<d;M++)c.TRANSLATION&&y.fromBufferAttribute(c.TRANSLATION,M),c.ROTATION&&m.fromBufferAttribute(c.ROTATION,M),c.SCALE&&w.fromBufferAttribute(c.SCALE,M),A.setMatrixAt(M,_.compose(y,m,w));for(let M in c)if(M==="_COLOR_0"){let L=c[M];A.instanceColor=new Ms(L.array,L.itemSize,L.normalized)}else M!=="TRANSLATION"&&M!=="ROTATION"&&M!=="SCALE"&&g.geometry.setAttribute(M,c[M]);Lt.prototype.copy.call(A,g),this.parser.assignFinalMaterial(A),f.push(A)}return h.isGroup?(h.clear(),h.add(...f),h):f[0]}))}},ym="glTF",Lo=12,fm={JSON:1313821514,BIN:5130562},ed=class{constructor(e){this.name=ut.KHR_BINARY_GLTF,this.content=null,this.body=null;let t=new DataView(e,0,Lo),n=new TextDecoder;if(this.header={magic:n.decode(new Uint8Array(e.slice(0,4))),version:t.getUint32(4,!0),length:t.getUint32(8,!0)},this.header.magic!==ym)throw new Error("THREE.GLTFLoader: Unsupported glTF-Binary header.");if(this.header.version<2)throw new Error("THREE.GLTFLoader: Legacy binary file detected.");let i=this.header.length-Lo,r=new DataView(e,Lo),o=0;for(;o<i;){let a=r.getUint32(o,!0);o+=4;let c=r.getUint32(o,!0);if(o+=4,c===fm.JSON){let l=new Uint8Array(e,Lo+o,a);this.content=n.decode(l)}else if(c===fm.BIN){let l=Lo+o;this.body=e.slice(l,l+a)}o+=a}if(this.content===null)throw new Error("THREE.GLTFLoader: JSON content not found.")}},td=class{constructor(e,t){if(!t)throw new Error("THREE.GLTFLoader: No DRACOLoader instance provided.");this.name=ut.KHR_DRACO_MESH_COMPRESSION,this.json=e,this.dracoLoader=t,this.dracoLoader.preload()}decodePrimitive(e,t){let n=this.json,i=this.dracoLoader,r=e.extensions[this.name].bufferView,o=e.extensions[this.name].attributes,a={},c={},l={};for(let h in o){let u=rd[h]||h.toLowerCase();a[u]=o[h]}for(let h in e.attributes){let u=rd[h]||h.toLowerCase();if(o[h]!==void 0){let d=n.accessors[e.attributes[h]],f=Dr[d.componentType];l[u]=f.name,c[u]=d.normalized===!0}}return t.getDependency("bufferView",r).then(function(h){return new Promise(function(u,d){i.decodeDracoFile(h,function(f){for(let g in f.attributes){let _=f.attributes[g],y=c[g];y!==void 0&&(_.normalized=y)}u(f)},a,l,nn,d)})})}},nd=class{constructor(){this.name=ut.KHR_TEXTURE_TRANSFORM}extendTexture(e,t){return(t.texCoord===void 0||t.texCoord===e.channel)&&t.offset===void 0&&t.rotation===void 0&&t.scale===void 0||(e=e.clone(),t.texCoord!==void 0&&(e.channel=t.texCoord),t.offset!==void 0&&e.offset.fromArray(t.offset),t.rotation!==void 0&&(e.rotation=t.rotation),t.scale!==void 0&&e.repeat.fromArray(t.scale),e.needsUpdate=!0),e}},id=class{constructor(){this.name=ut.KHR_MESH_QUANTIZATION}},Ac=class extends Xi{constructor(e,t,n,i){super(e,t,n,i)}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,i=this.valueSize,r=e*i*3+i;for(let o=0;o!==i;o++)t[o]=n[r+o];return t}interpolate_(e,t,n,i){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,c=a*2,l=a*3,h=i-t,u=(n-t)/h,d=u*u,f=d*u,g=e*l,_=g-l,y=-2*f+3*d,m=f-d,w=1-y,A=m-d+u;for(let M=0;M!==a;M++){let L=o[_+M+a],P=o[_+M+c]*h,D=o[g+M+a],B=o[g+M]*h;r[M]=w*L+A*P+y*D+m*B}return r}},wb=new Pt,sd=class extends Ac{interpolate_(e,t,n,i){let r=super.interpolate_(e,t,n,i);return wb.fromArray(r).normalize().toArray(r),r}},In={FLOAT:5126,FLOAT_MAT3:35675,FLOAT_MAT4:35676,FLOAT_VEC2:35664,FLOAT_VEC3:35665,FLOAT_VEC4:35666,LINEAR:9729,REPEAT:10497,SAMPLER_2D:35678,POINTS:0,LINES:1,LINE_LOOP:2,LINE_STRIP:3,TRIANGLES:4,TRIANGLE_STRIP:5,TRIANGLE_FAN:6,UNSIGNED_BYTE:5121,UNSIGNED_SHORT:5123},Dr={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},pm={9728:tn,9729:hn,9984:Yh,9985:ao,9986:Qs,9987:Xn},mm={33071:fi,33648:po,10497:gi},Du={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16},rd={POSITION:"position",NORMAL:"normal",TANGENT:"tangent",TEXCOORD_0:"uv",TEXCOORD_1:"uv1",TEXCOORD_2:"uv2",TEXCOORD_3:"uv3",COLOR_0:"color",WEIGHTS_0:"skinWeight",JOINTS_0:"skinIndex"},es={scale:"scale",translation:"position",rotation:"quaternion",weights:"morphTargetInfluences"},Tb={CUBICSPLINE:void 0,LINEAR:dr,STEP:ur},Nu={OPAQUE:"OPAQUE",MASK:"MASK",BLEND:"BLEND"};function Ab(s){return s.DefaultMaterial===void 0&&(s.DefaultMaterial=new Ct({color:16777215,emissive:0,metalness:1,roughness:1,transparent:!1,depthTest:!0,side:Yn})),s.DefaultMaterial}function Cs(s,e,t){for(let n in t.extensions)s[n]===void 0&&(e.userData.gltfExtensions=e.userData.gltfExtensions||{},e.userData.gltfExtensions[n]=t.extensions[n])}function Ai(s,e){e.extras!==void 0&&(typeof e.extras=="object"?Object.assign(s.userData,e.extras):console.warn("THREE.GLTFLoader: Ignoring primitive type .extras, "+e.extras))}function Rb(s,e,t){let n=!1,i=!1,r=!1;for(let l=0,h=e.length;l<h;l++){let u=e[l];if(u.POSITION!==void 0&&(n=!0),u.NORMAL!==void 0&&(i=!0),u.COLOR_0!==void 0&&(r=!0),n&&i&&r)break}if(!n&&!i&&!r)return Promise.resolve(s);let o=[],a=[],c=[];for(let l=0,h=e.length;l<h;l++){let u=e[l];if(n){let d=u.POSITION!==void 0?t.getDependency("accessor",u.POSITION):s.attributes.position;o.push(d)}if(i){let d=u.NORMAL!==void 0?t.getDependency("accessor",u.NORMAL):s.attributes.normal;a.push(d)}if(r){let d=u.COLOR_0!==void 0?t.getDependency("accessor",u.COLOR_0):s.attributes.color;c.push(d)}}return Promise.all([Promise.all(o),Promise.all(a),Promise.all(c)]).then(function(l){let h=l[0],u=l[1],d=l[2];return n&&(s.morphAttributes.position=h),i&&(s.morphAttributes.normal=u),r&&(s.morphAttributes.color=d),s.morphTargetsRelative=!0,s})}function Cb(s,e){if(s.updateMorphTargets(),e.weights!==void 0)for(let t=0,n=e.weights.length;t<n;t++)s.morphTargetInfluences[t]=e.weights[t];if(e.extras&&Array.isArray(e.extras.targetNames)){let t=e.extras.targetNames;if(s.morphTargetInfluences.length===t.length){s.morphTargetDictionary={};for(let n=0,i=t.length;n<i;n++)s.morphTargetDictionary[t[n]]=n}else console.warn("THREE.GLTFLoader: Invalid extras.targetNames length. Ignoring names.")}}function Ib(s){let e,t=s.extensions&&s.extensions[ut.KHR_DRACO_MESH_COMPRESSION];if(t?e="draco:"+t.bufferView+":"+t.indices+":"+Uu(t.attributes):e=s.indices+":"+Uu(s.attributes)+":"+s.mode,s.targets!==void 0)for(let n=0,i=s.targets.length;n<i;n++)e+=":"+Uu(s.targets[n]);return e}function Uu(s){let e="",t=Object.keys(s).sort();for(let n=0,i=t.length;n<i;n++)e+=t[n]+":"+s[t[n]]+";";return e}function od(s){switch(s){case Int8Array:return 1/127;case Uint8Array:return 1/255;case Int16Array:return 1/32767;case Uint16Array:return 1/65535;default:throw new Error("THREE.GLTFLoader: Unsupported normalized accessor component type.")}}function Pb(s){return s.search(/\.jpe?g($|\?)/i)>0||s.search(/^data\:image\/jpeg/)===0?"image/jpeg":s.search(/\.webp($|\?)/i)>0||s.search(/^data\:image\/webp/)===0?"image/webp":s.search(/\.ktx2($|\?)/i)>0||s.search(/^data\:image\/ktx2/)===0?"image/ktx2":"image/png"}var Lb=new Ye,ad=class{constructor(e={},t={}){this.json=e,this.extensions={},this.plugins={},this.options=t,this.cache=new Eb,this.associations=new Map,this.primitiveCache={},this.nodeCache={},this.meshCache={refs:{},uses:{}},this.cameraCache={refs:{},uses:{}},this.lightCache={refs:{},uses:{}},this.sourceCache={},this.textureCache={},this.nodeNamesUsed={};let n=!1,i=-1,r=!1,o=-1;if(typeof navigator<"u"){let a=navigator.userAgent;n=/^((?!chrome|android).)*safari/i.test(a)===!0;let c=a.match(/Version\/(\d+)/);i=n&&c?parseInt(c[1],10):-1,r=a.indexOf("Firefox")>-1,o=r?a.match(/Firefox\/([0-9]+)\./)[1]:-1}typeof createImageBitmap>"u"||n&&i<17||r&&o<98?this.textureLoader=new ic(this.options.manager):this.textureLoader=new sc(this.options.manager),this.textureLoader.setCrossOrigin(this.options.crossOrigin),this.textureLoader.setRequestHeader(this.options.requestHeader),this.fileLoader=new wo(this.options.manager),this.fileLoader.setResponseType("arraybuffer"),this.options.crossOrigin==="use-credentials"&&this.fileLoader.setWithCredentials(!0)}setExtensions(e){this.extensions=e}setPlugins(e){this.plugins=e}parse(e,t){let n=this,i=this.json,r=this.extensions;this.cache.removeAll(),this.nodeCache={},this._invokeAll(function(o){return o._markDefs&&o._markDefs()}),Promise.all(this._invokeAll(function(o){return o.beforeRoot&&o.beforeRoot()})).then(function(){return Promise.all([n.getDependencies("scene"),n.getDependencies("animation"),n.getDependencies("camera")])}).then(function(o){let a={scene:o[0][i.scene||0],scenes:o[0],animations:o[1],cameras:o[2],asset:i.asset,parser:n,userData:{}};return Cs(r,a,i),Ai(a,i),Promise.all(n._invokeAll(function(c){return c.afterRoot&&c.afterRoot(a)})).then(function(){for(let c of a.scenes)c.updateMatrixWorld();e(a)})}).catch(t)}_markDefs(){let e=this.json.nodes||[],t=this.json.skins||[],n=this.json.meshes||[];for(let i=0,r=t.length;i<r;i++){let o=t[i].joints;for(let a=0,c=o.length;a<c;a++)e[o[a]].isBone=!0}for(let i=0,r=e.length;i<r;i++){let o=e[i];o.mesh!==void 0&&(this._addNodeRef(this.meshCache,o.mesh),o.skin!==void 0&&(n[o.mesh].isSkinnedMesh=!0)),o.camera!==void 0&&this._addNodeRef(this.cameraCache,o.camera)}}_addNodeRef(e,t){t!==void 0&&(e.refs[t]===void 0&&(e.refs[t]=e.uses[t]=0),e.refs[t]++)}_getNodeRef(e,t,n){if(e.refs[t]<=1)return n;let i=n.clone(),r=(o,a)=>{let c=this.associations.get(o);c!=null&&this.associations.set(a,c);for(let[l,h]of o.children.entries())r(h,a.children[l])};return r(n,i),i.name+="_instance_"+e.uses[t]++,i}_invokeOne(e){let t=Object.values(this.plugins);t.push(this);for(let n=0;n<t.length;n++){let i=e(t[n]);if(i)return i}return null}_invokeAll(e){let t=Object.values(this.plugins);t.unshift(this);let n=[];for(let i=0;i<t.length;i++){let r=e(t[i]);r&&n.push(r)}return n}getDependency(e,t){let n=e+":"+t,i=this.cache.get(n);if(!i){switch(e){case"scene":i=this.loadScene(t);break;case"node":i=this._invokeOne(function(r){return r.loadNode&&r.loadNode(t)});break;case"mesh":i=this._invokeOne(function(r){return r.loadMesh&&r.loadMesh(t)});break;case"accessor":i=this.loadAccessor(t);break;case"bufferView":i=this._invokeOne(function(r){return r.loadBufferView&&r.loadBufferView(t)});break;case"buffer":i=this.loadBuffer(t);break;case"material":i=this._invokeOne(function(r){return r.loadMaterial&&r.loadMaterial(t)});break;case"texture":i=this._invokeOne(function(r){return r.loadTexture&&r.loadTexture(t)});break;case"skin":i=this.loadSkin(t);break;case"animation":i=this._invokeOne(function(r){return r.loadAnimation&&r.loadAnimation(t)});break;case"camera":i=this.loadCamera(t);break;default:if(i=this._invokeOne(function(r){return r!=this&&r.getDependency&&r.getDependency(e,t)}),!i)throw new Error("Unknown type: "+e);break}this.cache.add(n,i)}return i}getDependencies(e){let t=this.cache.get(e);if(!t){let n=this,i=this.json[e+(e==="mesh"?"es":"s")]||[];t=Promise.all(i.map(function(r,o){return n.getDependency(e,o)})),this.cache.add(e,t)}return t}loadBuffer(e){let t=this.json.buffers[e],n=this.fileLoader;if(t.type&&t.type!=="arraybuffer")throw new Error("THREE.GLTFLoader: "+t.type+" buffer type is not supported.");if(t.uri===void 0&&e===0)return Promise.resolve(this.extensions[ut.KHR_BINARY_GLTF].body);let i=this.options;return new Promise(function(r,o){n.load(ji.resolveURL(t.uri,i.path),r,void 0,function(){o(new Error('THREE.GLTFLoader: Failed to load buffer "'+t.uri+'".'))})})}loadBufferView(e){let t=this.json.bufferViews[e];return this.getDependency("buffer",t.buffer).then(function(n){let i=t.byteLength||0,r=t.byteOffset||0;return n.slice(r,r+i)})}loadAccessor(e){let t=this,n=this.json,i=this.json.accessors[e];if(i.bufferView===void 0&&i.sparse===void 0){let o=Du[i.type],a=Dr[i.componentType],c=i.normalized===!0,l=new a(i.count*o);return Promise.resolve(new Rt(l,o,c))}let r=[];return i.bufferView!==void 0?r.push(this.getDependency("bufferView",i.bufferView)):r.push(null),i.sparse!==void 0&&(r.push(this.getDependency("bufferView",i.sparse.indices.bufferView)),r.push(this.getDependency("bufferView",i.sparse.values.bufferView))),Promise.all(r).then(function(o){let a=o[0],c=Du[i.type],l=Dr[i.componentType],h=l.BYTES_PER_ELEMENT,u=h*c,d=i.byteOffset||0,f=i.bufferView!==void 0?n.bufferViews[i.bufferView].byteStride:void 0,g=i.normalized===!0,_,y;if(f&&f!==u){let m=Math.floor(d/f),w="InterleavedBuffer:"+i.bufferView+":"+i.componentType+":"+m+":"+i.count,A=t.cache.get(w);A||(_=new l(a,m*f,i.count*f/h),A=new xr(_,f/h),t.cache.add(w,A)),y=new _s(A,c,d%f/h,g)}else a===null?_=new l(i.count*c):_=new l(a,d,i.count*c),y=new Rt(_,c,g);if(i.sparse!==void 0){let m=Du.SCALAR,w=Dr[i.sparse.indices.componentType],A=i.sparse.indices.byteOffset||0,M=i.sparse.values.byteOffset||0,L=new w(o[1],A,i.sparse.count*m),P=new l(o[2],M,i.sparse.count*c);a!==null&&(y=new Rt(y.array.slice(),y.itemSize,y.normalized)),y.normalized=!1;for(let D=0,B=L.length;D<B;D++){let R=L[D];if(y.setX(R,P[D*c]),c>=2&&y.setY(R,P[D*c+1]),c>=3&&y.setZ(R,P[D*c+2]),c>=4&&y.setW(R,P[D*c+3]),c>=5)throw new Error("THREE.GLTFLoader: Unsupported itemSize in sparse BufferAttribute.")}y.normalized=g}return y})}loadTexture(e){let t=this.json,n=this.options,r=t.textures[e].source,o=t.images[r],a=this.textureLoader;if(o.uri){let c=n.manager.getHandler(o.uri);c!==null&&(a=c)}return this.loadTextureImage(e,r,a)}loadTextureImage(e,t,n){let i=this,r=this.json,o=r.textures[e],a=r.images[t],c=(a.uri||a.bufferView)+":"+o.sampler;if(this.textureCache[c])return this.textureCache[c];let l=this.loadImageSource(t,n).then(function(h){h.flipY=!1,h.name=o.name||a.name||"",h.name===""&&typeof a.uri=="string"&&a.uri.startsWith("data:image/")===!1&&(h.name=a.uri);let d=(r.samplers||{})[o.sampler]||{};return h.magFilter=pm[d.magFilter]||hn,h.minFilter=pm[d.minFilter]||Xn,h.wrapS=mm[d.wrapS]||gi,h.wrapT=mm[d.wrapT]||gi,h.generateMipmaps=!h.isCompressedTexture&&h.minFilter!==tn&&h.minFilter!==hn,i.associations.set(h,{textures:e}),h}).catch(function(){return null});return this.textureCache[c]=l,l}loadImageSource(e,t){let n=this,i=this.json,r=this.options;if(this.sourceCache[e]!==void 0)return this.sourceCache[e].then(u=>u.clone());let o=i.images[e],a=self.URL||self.webkitURL,c=o.uri||"",l=!1;if(o.bufferView!==void 0)c=n.getDependency("bufferView",o.bufferView).then(function(u){l=!0;let d=new Blob([u],{type:o.mimeType});return c=a.createObjectURL(d),c});else if(o.uri===void 0)throw new Error("THREE.GLTFLoader: Image "+e+" is missing URI and bufferView");let h=Promise.resolve(c).then(function(u){return new Promise(function(d,f){let g=d;t.isImageBitmapLoader===!0&&(g=function(_){let y=new qt(_);y.needsUpdate=!0,d(y)}),t.load(ji.resolveURL(u,r.path),g,void 0,f)})}).then(function(u){return l===!0&&a.revokeObjectURL(c),Ai(u,o),u.userData.mimeType=o.mimeType||Pb(o.uri),u}).catch(function(u){throw console.error("THREE.GLTFLoader: Couldn't load texture",c),u});return this.sourceCache[e]=h,h}assignTexture(e,t,n,i){let r=this;return this.getDependency("texture",n.index).then(function(o){if(!o)return null;if(n.texCoord!==void 0&&n.texCoord>0&&(o=o.clone(),o.channel=n.texCoord),r.extensions[ut.KHR_TEXTURE_TRANSFORM]){let a=n.extensions!==void 0?n.extensions[ut.KHR_TEXTURE_TRANSFORM]:void 0;if(a){let c=r.associations.get(o);o=r.extensions[ut.KHR_TEXTURE_TRANSFORM].extendTexture(o,a),r.associations.set(o,c)}}return i!==void 0&&(o.colorSpace=i),e[t]=o,o})}assignFinalMaterial(e){let t=e.geometry,n=e.material,i=t.attributes.tangent===void 0,r=t.attributes.color!==void 0,o=t.attributes.normal===void 0;if(e.isPoints){let a="PointsMaterial:"+n.uuid,c=this.cache.get(a);c||(c=new $i,un.prototype.copy.call(c,n),c.color.copy(n.color),c.map=n.map,c.sizeAttenuation=!1,this.cache.add(a,c)),n=c}else if(e.isLine){let a="LineBasicMaterial:"+n.uuid,c=this.cache.get(a);c||(c=new bs,un.prototype.copy.call(c,n),c.color.copy(n.color),c.map=n.map,this.cache.add(a,c)),n=c}if(i||r||o){let a="ClonedMaterial:"+n.uuid+":";i&&(a+="derivative-tangents:"),r&&(a+="vertex-colors:"),o&&(a+="flat-shading:");let c=this.cache.get(a);c||(c=n.clone(),r&&(c.vertexColors=!0),o&&(c.flatShading=!0),i&&(c.normalScale&&(c.normalScale.y*=-1),c.clearcoatNormalScale&&(c.clearcoatNormalScale.y*=-1)),this.cache.add(a,c),this.associations.set(c,this.associations.get(n))),n=c}e.material=n}getMaterialType(){return Ct}loadMaterial(e){let t=this,n=this.json,i=this.extensions,r=n.materials[e],o,a={},c=r.extensions||{},l=[];if(c[ut.KHR_MATERIALS_UNLIT]){let u=i[ut.KHR_MATERIALS_UNLIT];o=u.getMaterialType(),l.push(u.extendParams(a,r,t))}else{let u=r.pbrMetallicRoughness||{};if(a.color=new Fe(1,1,1),a.opacity=1,Array.isArray(u.baseColorFactor)){let d=u.baseColorFactor;a.color.setRGB(d[0],d[1],d[2],nn),a.opacity=d[3]}u.baseColorTexture!==void 0&&l.push(t.assignTexture(a,"map",u.baseColorTexture,At)),a.metalness=u.metallicFactor!==void 0?u.metallicFactor:1,a.roughness=u.roughnessFactor!==void 0?u.roughnessFactor:1,u.metallicRoughnessTexture!==void 0&&(l.push(t.assignTexture(a,"metalnessMap",u.metallicRoughnessTexture)),l.push(t.assignTexture(a,"roughnessMap",u.metallicRoughnessTexture))),o=this._invokeOne(function(d){return d.getMaterialType&&d.getMaterialType(e)}),l.push(Promise.all(this._invokeAll(function(d){return d.extendMaterialParams&&d.extendMaterialParams(e,a)})))}r.doubleSided===!0&&(a.side=cn);let h=r.alphaMode||Nu.OPAQUE;if(h===Nu.BLEND?(a.transparent=!0,a.depthWrite=!1):(a.transparent=!1,h===Nu.MASK&&(a.alphaTest=r.alphaCutoff!==void 0?r.alphaCutoff:.5)),r.normalTexture!==void 0&&o!==jt&&(l.push(t.assignTexture(a,"normalMap",r.normalTexture)),a.normalScale=new ve(1,1),r.normalTexture.scale!==void 0)){let u=r.normalTexture.scale;a.normalScale.set(u,u)}if(r.occlusionTexture!==void 0&&o!==jt&&(l.push(t.assignTexture(a,"aoMap",r.occlusionTexture)),r.occlusionTexture.strength!==void 0&&(a.aoMapIntensity=r.occlusionTexture.strength)),r.emissiveFactor!==void 0&&o!==jt){let u=r.emissiveFactor;a.emissive=new Fe().setRGB(u[0],u[1],u[2],nn)}return r.emissiveTexture!==void 0&&o!==jt&&l.push(t.assignTexture(a,"emissiveMap",r.emissiveTexture,At)),Promise.all(l).then(function(){let u=new o(a);return r.name&&(u.name=r.name),Ai(u,r),t.associations.set(u,{materials:e}),r.extensions&&Cs(i,u,r),u})}createUniqueName(e){let t=Et.sanitizeNodeName(e||"");return t in this.nodeNamesUsed?t+"_"+ ++this.nodeNamesUsed[t]:(this.nodeNamesUsed[t]=0,t)}loadGeometries(e){let t=this,n=this.extensions,i=this.primitiveCache;function r(a){return n[ut.KHR_DRACO_MESH_COMPRESSION].decodePrimitive(a,t).then(function(c){return gm(c,a,t)})}let o=[];for(let a=0,c=e.length;a<c;a++){let l=e[a],h=Ib(l),u=i[h];if(u)o.push(u.promise);else{let d;l.extensions&&l.extensions[ut.KHR_DRACO_MESH_COMPRESSION]?d=r(l):d=gm(new wt,l,t),i[h]={primitive:l,promise:d},o.push(d)}}return Promise.all(o)}loadMesh(e){let t=this,n=this.json,i=this.extensions,r=n.meshes[e],o=r.primitives,a=[];for(let c=0,l=o.length;c<l;c++){let h=o[c].material===void 0?Ab(this.cache):this.getDependency("material",o[c].material);a.push(h)}return a.push(t.loadGeometries(o)),Promise.all(a).then(function(c){let l=c.slice(0,c.length-1),h=c[c.length-1],u=[];for(let f=0,g=h.length;f<g;f++){let _=h[f],y=o[f],m,w=l[f];if(y.mode===In.TRIANGLES||y.mode===In.TRIANGLE_STRIP||y.mode===In.TRIANGLE_FAN||y.mode===void 0)m=r.isSkinnedMesh===!0?new ka(_,w):new ht(_,w),m.isSkinnedMesh===!0&&m.normalizeSkinWeights(),y.mode===In.TRIANGLE_STRIP?m.geometry=Lu(m.geometry,lc):y.mode===In.TRIANGLE_FAN&&(m.geometry=Lu(m.geometry,Ro));else if(y.mode===In.LINES)m=new $a(_,w);else if(y.mode===In.LINE_STRIP)m=new Wi(_,w);else if(y.mode===In.LINE_LOOP)m=new Xa(_,w);else if(y.mode===In.POINTS)m=new Ss(_,w);else throw new Error("THREE.GLTFLoader: Primitive mode unsupported: "+y.mode);Object.keys(m.geometry.morphAttributes).length>0&&Cb(m,r),m.name=t.createUniqueName(r.name||"mesh_"+e),Ai(m,r),y.extensions&&Cs(i,m,y),t.assignFinalMaterial(m),u.push(m)}for(let f=0,g=u.length;f<g;f++)t.associations.set(u[f],{meshes:e,primitives:f});if(u.length===1)return r.extensions&&Cs(i,u[0],r),u[0];let d=new Qt;r.extensions&&Cs(i,d,r),t.associations.set(d,{meshes:e});for(let f=0,g=u.length;f<g;f++)d.add(u[f]);return d})}loadCamera(e){let t,n=this.json.cameras[e],i=n[n.type];if(!i){console.warn("THREE.GLTFLoader: Missing camera parameters.");return}return n.type==="perspective"?t=new zt(Rn.radToDeg(i.yfov),i.aspectRatio||1,i.znear||1,i.zfar||2e6):n.type==="orthographic"&&(t=new mr(-i.xmag,i.xmag,i.ymag,-i.ymag,i.znear,i.zfar)),n.name&&(t.name=this.createUniqueName(n.name)),Ai(t,n),Promise.resolve(t)}loadSkin(e){let t=this.json.skins[e],n=[];for(let i=0,r=t.joints.length;i<r;i++)n.push(this._loadNodeShallow(t.joints[i]));return t.inverseBindMatrices!==void 0?n.push(this.getDependency("accessor",t.inverseBindMatrices)):n.push(null),Promise.all(n).then(function(i){let r=i.pop(),o=i,a=[],c=[];for(let l=0,h=o.length;l<h;l++){let u=o[l];if(u){a.push(u);let d=new Ye;r!==null&&d.fromArray(r.array,l*16),c.push(d)}else console.warn('THREE.GLTFLoader: Joint "%s" could not be found.',t.joints[l])}return new Ha(a,c)})}loadAnimation(e){let t=this.json,n=this,i=t.animations[e],r=i.name?i.name:"animation_"+e,o=[],a=[],c=[],l=[],h=[];for(let u=0,d=i.channels.length;u<d;u++){let f=i.channels[u],g=i.samplers[f.sampler],_=f.target,y=_.node,m=i.parameters!==void 0?i.parameters[g.input]:g.input,w=i.parameters!==void 0?i.parameters[g.output]:g.output;_.node!==void 0&&(o.push(this.getDependency("node",y)),a.push(this.getDependency("accessor",m)),c.push(this.getDependency("accessor",w)),l.push(g),h.push(_))}return Promise.all([Promise.all(o),Promise.all(a),Promise.all(c),Promise.all(l),Promise.all(h)]).then(function(u){let d=u[0],f=u[1],g=u[2],_=u[3],y=u[4],m=[];for(let w=0,A=d.length;w<A;w++){let M=d[w],L=f[w],P=g[w],D=_[w],B=y[w];if(M===void 0)continue;M.updateMatrix&&M.updateMatrix();let R=n._createAnimationTracks(M,L,P,D,B);if(R)for(let T=0;T<R.length;T++)m.push(R[T])}return new _r(r,void 0,m)})}createNodeMesh(e){let t=this.json,n=this,i=t.nodes[e];return i.mesh===void 0?null:n.getDependency("mesh",i.mesh).then(function(r){let o=n._getNodeRef(n.meshCache,i.mesh,r);return i.weights!==void 0&&o.traverse(function(a){if(a.isMesh)for(let c=0,l=i.weights.length;c<l;c++)a.morphTargetInfluences[c]=i.weights[c]}),o})}loadNode(e){let t=this.json,n=this,i=t.nodes[e],r=n._loadNodeShallow(e),o=[],a=i.children||[];for(let l=0,h=a.length;l<h;l++)o.push(n.getDependency("node",a[l]));let c=i.skin===void 0?Promise.resolve(null):n.getDependency("skin",i.skin);return Promise.all([r,Promise.all(o),c]).then(function(l){let h=l[0],u=l[1],d=l[2];d!==null&&h.traverse(function(f){f.isSkinnedMesh&&f.bind(d,Lb)});for(let f=0,g=u.length;f<g;f++)h.add(u[f]);return h})}_loadNodeShallow(e){let t=this.json,n=this.extensions,i=this;if(this.nodeCache[e]!==void 0)return this.nodeCache[e];let r=t.nodes[e],o=r.name?i.createUniqueName(r.name):"",a=[],c=i._invokeOne(function(l){return l.createNodeMesh&&l.createNodeMesh(e)});return c&&a.push(c),r.camera!==void 0&&a.push(i.getDependency("camera",r.camera).then(function(l){return i._getNodeRef(i.cameraCache,r.camera,l)})),i._invokeAll(function(l){return l.createNodeAttachment&&l.createNodeAttachment(e)}).forEach(function(l){a.push(l)}),this.nodeCache[e]=Promise.all(a).then(function(l){let h;if(r.isBone===!0?h=new So:l.length>1?h=new Qt:l.length===1?h=l[0]:h=new Lt,h!==l[0])for(let u=0,d=l.length;u<d;u++)h.add(l[u]);if(r.name&&(h.userData.name=r.name,h.name=o),Ai(h,r),r.extensions&&Cs(n,h,r),r.matrix!==void 0){let u=new Ye;u.fromArray(r.matrix),h.applyMatrix4(u)}else r.translation!==void 0&&h.position.fromArray(r.translation),r.rotation!==void 0&&h.quaternion.fromArray(r.rotation),r.scale!==void 0&&h.scale.fromArray(r.scale);return i.associations.has(h)||i.associations.set(h,{}),i.associations.get(h).nodes=e,h}),this.nodeCache[e]}loadScene(e){let t=this.extensions,n=this.json.scenes[e],i=this,r=new Qt;n.name&&(r.name=i.createUniqueName(n.name)),Ai(r,n),n.extensions&&Cs(t,r,n);let o=n.nodes||[],a=[];for(let c=0,l=o.length;c<l;c++)a.push(i.getDependency("node",o[c]));return Promise.all(a).then(function(c){for(let h=0,u=c.length;h<u;h++)r.add(c[h]);let l=h=>{let u=new Map;for(let[d,f]of i.associations)(d instanceof un||d instanceof qt)&&u.set(d,f);return h.traverse(d=>{let f=i.associations.get(d);f!=null&&u.set(d,f)}),u};return i.associations=l(r),r})}_createAnimationTracks(e,t,n,i,r){let o=[],a=e.name?e.name:e.uuid,c=[];es[r.path]===es.weights?e.traverse(function(d){d.morphTargetInfluences&&c.push(d.name?d.name:d.uuid)}):c.push(a);let l;switch(es[r.path]){case es.weights:l=bi;break;case es.rotation:l=Si;break;case es.position:case es.scale:l=Ei;break;default:switch(n.itemSize){case 1:l=bi;break;case 2:case 3:default:l=Ei;break}break}let h=i.interpolation!==void 0?Tb[i.interpolation]:dr,u=this._getArrayFromAccessor(n);for(let d=0,f=c.length;d<f;d++){let g=new l(c[d]+"."+es[r.path],t.array,u,h);i.interpolation==="CUBICSPLINE"&&this._createCubicSplineTrackInterpolant(g),o.push(g)}return o}_getArrayFromAccessor(e){let t=e.array;if(e.normalized){let n=od(t.constructor),i=new Float32Array(t.length);for(let r=0,o=t.length;r<o;r++)i[r]=t[r]*n;t=i}return t}_createCubicSplineTrackInterpolant(e){e.createInterpolant=function(n){let i=this instanceof Si?sd:Ac;return new i(this.times,this.values,this.getValueSize()/3,n)},e.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline=!0}};function Db(s,e,t){let n=e.attributes,i=new En;if(n.POSITION!==void 0){let a=t.json.accessors[n.POSITION],c=a.min,l=a.max;if(c!==void 0&&l!==void 0){if(i.set(new C(c[0],c[1],c[2]),new C(l[0],l[1],l[2])),a.normalized){let h=od(Dr[a.componentType]);i.min.multiplyScalar(h),i.max.multiplyScalar(h)}}else{console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.");return}}else return;let r=e.targets;if(r!==void 0){let a=new C,c=new C;for(let l=0,h=r.length;l<h;l++){let u=r[l];if(u.POSITION!==void 0){let d=t.json.accessors[u.POSITION],f=d.min,g=d.max;if(f!==void 0&&g!==void 0){if(c.setX(Math.max(Math.abs(f[0]),Math.abs(g[0]))),c.setY(Math.max(Math.abs(f[1]),Math.abs(g[1]))),c.setZ(Math.max(Math.abs(f[2]),Math.abs(g[2]))),d.normalized){let _=od(Dr[d.componentType]);c.multiplyScalar(_)}a.max(c)}else console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.")}}i.expandByVector(a)}s.boundingBox=i;let o=new yn;i.getCenter(o.center),o.radius=i.min.distanceTo(i.max)/2,s.boundingSphere=o}function gm(s,e,t){let n=e.attributes,i=[];function r(o,a){return t.getDependency("accessor",o).then(function(c){s.setAttribute(a,c)})}for(let o in n){let a=rd[o]||o.toLowerCase();a in s.attributes||i.push(r(n[o],a))}if(e.indices!==void 0&&!s.index){let o=t.getDependency("accessor",e.indices).then(function(a){s.setIndex(a)});i.push(o)}return ft.workingColorSpace!==nn&&"COLOR_0"in n&&console.warn(`THREE.GLTFLoader: Converting vertex colors from "srgb-linear" to "${ft.workingColorSpace}" not supported.`),Ai(s,e),Db(s,e,t),Promise.all(i).then(function(){return e.targets!==void 0?Rb(s,e.targets,t):s})}function xm(s){let e=new Map,t=new Map,n=s.clone();return vm(s,n,function(i,r){e.set(r,i),t.set(i,r)}),n.traverse(function(i){if(!i.isSkinnedMesh)return;let r=i,o=e.get(i),a=o.skeleton.bones;r.skeleton=o.skeleton.clone(),r.bindMatrix.copy(o.bindMatrix),r.skeleton.bones=a.map(function(c){return t.get(c)}),r.bind(r.skeleton,r.bindMatrix)}),n}function vm(s,e,t){t(s,e);for(let n=0;n<s.children.length;n++)vm(s.children[n],e.children[n],t)}var Nb="https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/Soldier.glb",Nr=.95,Do=null;async function Em(s){try{let e=await new Tc().loadAsync(Nb,t=>t.total&&s?.(t.loaded/t.total));e.scene.traverse(t=>{t.isMesh&&(t.castShadow=!0,t.receiveShadow=!1,t.frustumCulled=!1)}),Do={scene:e.scene,clips:e.animations}}catch(e){console.warn("Mod\xE8le non charg\xE9, personnage de secours utilis\xE9.",e),Do=null}}var No=[{id:"default",name:"D\xE9faut",rar:"#8b95a3",color:16777215},{id:"urban",name:"Urbain",rar:"#46b6ff",color:7305606,roughness:.9},{id:"desert",name:"D\xE9sert",rar:"#46b6ff",color:14926991},{id:"arctic",name:"Arctique",rar:"#a26bff",color:16054527,emissive:1713200},{id:"neon",name:"N\xE9on",rar:"#a26bff",color:6288127,emissive:413788},{id:"gold",name:"Dor\xE9",rar:"#ffb020",color:16763989,metalness:.9,roughness:.28}],cd=Object.fromEntries(No.map(s=>[s.id,s])),zn=[{id:"wave",label:"Coucou",icon:"\u{1F44B}",dur:2.4},{id:"dance",label:"Danse",icon:"\u{1F57A}",dur:4.8},{id:"salute",label:"Salut",icon:"\u{1FAE1}",dur:2.2},{id:"clap",label:"Bravo",icon:"\u{1F44F}",dur:2.4},{id:"shrug",label:"Bof",icon:"\u{1F937}",dur:1.8},{id:"victory",label:"Victoire",icon:"\u{1F64C}",dur:2.6}],_m=Object.fromEntries(zn.map(s=>[s.id,s.dur])),Ub=new Set(["walk","run","sprint","jump","fall","climb","crouchwalk","slide"]),xe=(s,e,t)=>new C(s,e,t).normalize();function Ob(s,e){let t=Math.sin,n=Math.cos;switch(s){case"wave":return{arms:{R:[xe(-.55,.8,.15),xe(-.15+.45*t(e*11),1,.25)]}};case"salute":return{arms:{R:[xe(-.85,.1,.5),xe(.75,.55,.25)]}};case"clap":{let i=.5+.5*t(e*14);return{arms:{R:[xe(-.3,-.35,.9),xe(.35+.5*i,.25,.8)],L:[xe(.3,-.35,.9),xe(-.35-.5*i,.25,.8)]}}}case"shrug":return{arms:{R:[xe(-.35,-.9,.15),xe(-.75,.15,.65)],L:[xe(.35,-.9,.15),xe(.75,.15,.65)]}};case"victory":{let i=.15*t(e*8);return{arms:{R:[xe(-.5,.9,.1),xe(-.3,1,i)],L:[xe(.5,.9,.1),xe(.3,1,-i)]},bob:.06*Math.abs(t(e*8))}}case"dance":{let i=e*7.2;return{arms:{R:[xe(-.7,.35*t(i),.6*n(i)),xe(-.1,.9*t(i+1),.6)],L:[xe(.7,-.35*t(i),-.6*n(i)+.4),xe(.1,-.9*t(i+1),.6)]},legs:{R:[xe(-.15,-1,.35*Math.max(0,t(i))),xe(0,-1,-.2)],L:[xe(.15,-1,.35*Math.max(0,-t(i))),xe(0,-1,-.2)]},bob:.05*Math.abs(t(i)),sway:.35*t(i*.5)}}}return null}function Fb(s){let e=Math.sin(s*9),t=Math.sin(s*9+Math.PI);return{arms:{R:[xe(-.3,.85+.15*e,.45),xe(-.1,1,.3)],L:[xe(.3,.85+.15*t,.45),xe(.1,1,.3)]},legs:{R:[xe(-.1,-.6+.3*e,.75),xe(0,-1,-.15)],L:[xe(.1,-.6+.3*t,.75),xe(0,-1,-.15)]}}}var Bb={legs:{R:[xe(-.1,-.55,.8),xe(0,-1,-.45)],L:[xe(.1,-.85,.35),xe(0,-1,-.6)]},arms:{R:[xe(-.55,-.35,.5)],L:[xe(.55,-.1,.4)]}};function kb(s){let e=Math.sin(s*10)*.25;return{legs:{R:[xe(-.15,-.9,.3),xe(0,-1,-.25)],L:[xe(.15,-.95,.1),xe(0,-1,-.15)]},arms:{R:[xe(-.8,.35+e,.2)],L:[xe(.8,.35-e,.2)]}}}function zb(s,e,t){let n=i=>Math.sin(s*(9+t*3)+i)*e;return{arms:{R:[xe(-.9,.2+n(0),.3+n(1)),xe(-.6,.4+n(2),.4)],L:[xe(.9,.1+n(3),.2-n(1)),xe(.6,.5-n(2),.3)]},legs:{R:[xe(-.35,-.9,.15+n(4)),xe(-.1,-1,-.2+n(5)*.5)],L:[xe(.4,-.9,-.1-n(4)),xe(.1,-1,.1-n(5)*.5)]}}}function Hb(s){let e=Math.sin(s*9)*.35;return{arms:{R:[xe(-.25,-.55,.8),xe(.55,.25+e*.3,.6+e)],L:[xe(.25,-.6,.75),xe(-.55,.3-e*.3,.6-e)]}}}var ld=null;function Vb(){if(!ld){let s=new Ct({color:2369323,metalness:.75,roughness:.38}),e=new Ct({color:1382170,roughness:.85}),t=new Qt,n=(i,r,o,a,c,l=0)=>{let h=new ht(i,r);h.position.set(o,a,c),h.rotation.x=l,h.castShadow=!0,t.add(h)};n(new Yt(.032,.04,.19),s,0,.025,.06),n(new Yt(.03,.025,.16),e,0,-.005,.05),n(new Yt(.028,.1,.045),e,0,-.06,-.015,-.25),n(new Mi(.007,.007,.02,8),s,0,.025,.16,Math.PI/2),ld=t}return ld.clone()}var Ur=new C,hd=new C,Gb=new C,ud=new C,ts=new Pt,Or=new Pt,Rc=new Pt,Mm=new Pt,Wb=new Pt,bm=new C,Fr=new C,$b=new C,Sm=new C,Cc=new C,ns=class{constructor(e="default"){this.root=new Qt,this.pivot=new Qt,this.pivot.position.y=Nr,this.root.add(this.pivot),this.state="idle",this.overlay=null,this.punchT=-1,this.punchSide=1,this.climbT=0,this.airT=0,this.healT=0,this.recoilT=-1,this.flashT=-1,this.airW=0,this.overlayW=0,this.crouchW=0,this.slideW=0,this.healW=0,this.stepPhase=0,this.lean=0,this.roll=0,this.landT=-1,this.landK=0,this.flinchT=-1,this.flinchDir=0,this.aimPitch=0,this.aiming=!1,this.weapon="fists",this.ragdoll=null,this.seed=Math.random(),Do?this.buildFromTemplate():this.buildFallback(),this.pistol=Vb(),this.pistol.visible=!1,this.root.add(this.pistol),this.setSkin(e)}buildFromTemplate(){let e=xm(Do.scene);e.rotation.y=Math.PI,e.position.y=-Nr,this.pivot.add(e),this.materials=[],e.traverse(i=>{i.isMesh&&(i.material=i.material.clone(),this.materials.push(i.material))}),this.mixer=new rc(e),this.actions={};for(let i of Do.clips)this.actions[i.name]=this.mixer.clipAction(i);for(let i of["Idle","Walk","Run"])this.actions[i]?.play().setEffectiveWeight(i==="Idle"?1:0);this.bones={},e.traverse(i=>{i.isBone&&(this.bones[i.name.replace("mixamorig","")]=i)}),this.weights={Idle:1,Walk:0,Run:0},this.root.updateMatrixWorld(!0);let t=this.bones,n=(i,r)=>i&&r?i.getWorldPosition(Ur).distanceTo(r.getWorldPosition(hd)):.45;this.legLen=[n(t.RightUpLeg,t.RightLeg),n(t.RightLeg,t.RightFoot)]}buildFallback(){let e=new Ct({color:9080698,roughness:.8}),t=new ht(new Za(.28,1,6,12),e);t.position.y=.9-Nr;let n=new ht(new Qa(.16,16,12),new Ct({color:14267276,roughness:.6}));n.position.y=1.62-Nr;for(let i of[t,n])i.castShadow=!0,this.pivot.add(i);this.materials=[e,n.material]}setSkin(e){var n;let t=cd[e]||cd.default;this.skin=t.id;for(let i of this.materials||[])(n=i.userData).base??(n.base={roughness:i.roughness,metalness:i.metalness}),i.color.setHex(t.color),i.emissive?.setHex(t.emissive||0),i.roughness=t.roughness??i.userData.base.roughness,i.metalness=t.metalness??i.userData.base.metalness}setState(e){e!==this.state&&(Ub.has(e)&&(this.overlay=null),(e==="jump"||e==="fall")&&this.state!=="jump"&&this.state!=="fall"&&(this.airT=0),this.state=e)}playEmote(e){_m[e]&&(this.overlay={id:e,t:0},this.state="emote")}cancelEmote(){this.overlay=null,this.state==="emote"&&(this.state="idle")}get emoting(){return!!this.overlay}punch(){this.punchT=0,this.punchSide=-this.punchSide}recoil(){this.recoilT=0}land(e){this.landT=0,this.landK=Math.min(1,e)}flinch(e=0){this.flinchT=0,this.flinchDir=e}flash(){this.flashT=0}setAimPitch(e){this.aimPitch=e}setAiming(e){this.aiming=e}setWeapon(e){this.weapon=e,this.pistol.visible=e==="pistol"&&!this.ragdoll}setLean(e,t){this.leanTarget=e,this.rollTarget=t}muzzleWorld(e){return this.pistol.localToWorld(e.set(0,.025,.18))}startRagdoll(){this.ragdoll={t:0,energy:1},this.overlay=null,this.pistol.visible=!1}stopRagdoll(){this.ragdoll=null,this.pivot.quaternion.identity(),this.pivot.position.set(0,Nr,0),this.setWeapon(this.weapon)}setRagdollEnergy(e){this.ragdoll&&(this.ragdoll.energy=e)}update(e,t=0){this.overlay&&(this.overlay.t+=e,this.overlay.t>_m[this.overlay.id]&&this.cancelEmote());let n=(h,u,d)=>h+((u?1:0)-h)*Math.min(1,e*d);this.overlayW=n(this.overlayW,this.overlay,10);let i=this.state==="jump"||this.state==="fall";if(this.airW=n(this.airW,i,8),this.airT+=e,this.crouchW=n(this.crouchW,this.state==="crouch"||this.state==="crouchwalk",12),this.slideW=n(this.slideW,this.state==="slide",14),this.healW=n(this.healW,this.state==="heal",10),this.state==="heal"&&(this.healT+=e),this.state==="climb"&&(this.climbT+=e),this.punchT>=0&&(this.punchT+=e,this.punchT>.36&&(this.punchT=-1)),this.recoilT>=0&&(this.recoilT+=e,this.recoilT>.18&&(this.recoilT=-1)),this.landT>=0&&(this.landT+=e,this.landT>.35&&(this.landT=-1)),this.flinchT>=0&&(this.flinchT+=e,this.flinchT>.35&&(this.flinchT=-1)),this.flashT>=0){this.flashT+=e;let h=Math.max(0,1-this.flashT/.18),u=cd[this.skin]?.emissive||0;for(let d of this.materials)d.emissive?.setRGB((u>>16&255)/255+.9*h,(u>>8&255)/255,(u&255)/255);h<=0&&(this.flashT=-1)}if(this.stepPhase+=e*Math.max(2,t*2.6),this.ragdoll&&(this.ragdoll.t+=e),this.mixer){let h={Idle:0,Walk:0,Run:0},u=1;switch(this.ragdoll?"idle":this.state){case"walk":case"aim":case"crouchwalk":h.Walk=1,u=Math.max(.6,t/2.6);break;case"run":h.Run=1,u=.85;break;case"sprint":h.Run=1,u=1.15;break;default:h.Idle=1}(this.state==="aim"||this.state==="crouchwalk")&&t<.3&&(h.Walk=0,h.Idle=1);let d=Math.min(1,e*9);for(let f in h)this.weights[f]+=(h[f]-this.weights[f])*d,this.actions[f]?.setEffectiveWeight(this.weights[f]);this.actions.Walk&&(this.actions.Walk.timeScale=u),this.actions.Run&&(this.actions.Run.timeScale=u),this.mixer.update(e)}if(this.ragdoll){this.applyBones(zb(this.ragdoll.t,this.ragdoll.energy,this.seed),1);return}let r=this.overlay?Ob(this.overlay.id,this.overlay.t):null,o=this.landT>=0?Math.sin(Math.min(1,this.landT/.35)*Math.PI)*(.08+.17*this.landK):0;this.lean+=((this.leanTarget||0)-this.lean)*Math.min(1,e*6),this.roll+=((this.rollTarget||0)-this.roll)*Math.min(1,e*6);let a=this.flinchT>=0?Math.sin(Math.min(1,this.flinchT/.35)*Math.PI):0;if(this.drop=.42*this.crouchW+.5*this.slideW+o,this.pivot.position.y=Nr+(r?.bob||0)*this.overlayW-this.drop,this.pivot.rotation.set(this.lean*(1-this.slideW)+.22*this.crouchW-.45*this.slideW-.3*a+o*.8,(r?.sway||0)*this.overlayW,this.roll+a*this.flinchDir*.25,"YXZ"),!this.mixer)return;let c=null,l=0;this.overlay?(c=r,l=this.overlayW):this.state==="climb"?(c=Fb(this.climbT),l=1):this.airW>.01?(c=this.state==="fall"&&this.airT>.5?kb(this.airT):Bb,l=this.airW*.85):this.healW>.01&&(c=Hb(this.healT),l=this.healW),this.applyBones(c,l)}applyBones(e,t){let n=this.bones;this.root.updateMatrixWorld(!0),this.pivot.getWorldQuaternion(Rc);let i=(l,h,u,d)=>{if(!l||!h||d<=0)return;l.getWorldPosition(Ur),h.getWorldPosition(hd);let f=hd.sub(Ur).normalize();Mm.setFromUnitVectors(f,u),ts.slerpQuaternions(Wb,Mm,Math.min(1,d)),l.getWorldQuaternion(Or),Or.premultiply(ts),l.parent.getWorldQuaternion(ts).invert(),l.quaternion.copy(ts.multiply(Or)),l.updateMatrixWorld(!0)},r=(l,h,u,d)=>i(l,h,Gb.copy(u).applyQuaternion(Rc),d),o=(l,h,u,d,f,g)=>{f&&(r(n[l+h],n[l+u],f[0],g),f[1]&&r(n[l+u],n[l+d],f[1],g))},a=(l,h,u)=>{let d=n[l+"UpLeg"],f=n[l+"Leg"],g=n[l+"Foot"];if(!d||!f||!g||u<=0)return;let[_,y]=this.legLen;d.getWorldPosition(Fr);let m=$b.copy(h).sub(Fr),w=m.length();w=Math.min(w,(_+y)*.999),m.normalize();let A=(_*_-y*y+w*w)/(2*w),M=Math.sqrt(Math.max(0,_*_-A*A));Cc.set(0,0,1).applyQuaternion(this.root.quaternion),Cc.addScaledVector(m,-Cc.dot(m)).normalize(),Sm.copy(Fr).addScaledVector(m,A).addScaledVector(Cc,M),i(d,f,ud.copy(Sm).sub(Fr).normalize(),u),f.getWorldPosition(Fr),i(f,g,ud.subVectors(h,Fr).normalize(),u)},c=(l,h,u)=>this.root.localToWorld(ud.set(l,h,u)).clone();if(!this.overlay&&n.Spine1&&Math.abs(this.aimPitch)>.02&&(bm.set(-1,0,0).applyQuaternion(Rc),ts.setFromAxisAngle(bm,-this.aimPitch*(this.aiming?.6:.35)),n.Spine1.getWorldQuaternion(Or),Or.premultiply(ts),n.Spine1.parent.getWorldQuaternion(ts).invert(),n.Spine1.quaternion.copy(ts.multiply(Or)),n.Spine1.updateMatrixWorld(!0),this.pivot.getWorldQuaternion(Rc)),e&&(o("Right","Arm","ForeArm","Hand",e.arms?.R,t),o("Left","Arm","ForeArm","Hand",e.arms?.L,t),o("Right","UpLeg","Leg","Foot",e.legs?.R,t),o("Left","UpLeg","Leg","Foot",e.legs?.L,t)),this.crouchW>.01&&!this.ragdoll){let l=this.state==="crouchwalk",h=Math.sin(this.stepPhase),u=l?.28*h:.16,d=l?-.28*h:-.08,f=.09+(l?Math.max(0,Math.cos(this.stepPhase))*.07:0),g=.09+(l?Math.max(0,-Math.cos(this.stepPhase))*.07:0);a("Right",c(-.14,f,u),this.crouchW),a("Left",c(.14,g,d),this.crouchW),this.weapon!=="pistol"&&(o("Right","Arm","ForeArm","Hand",[xe(-.3,-.75,.55),xe(-.1,-.2,1)],this.crouchW*.6),o("Left","Arm","ForeArm","Hand",[xe(.3,-.75,.55),xe(.1,-.2,1)],this.crouchW*.6))}if(this.slideW>.01&&!this.ragdoll&&(a("Right",c(-.16,.1,.95),this.slideW),a("Left",c(.18,.08,.15),this.slideW),o("Left","Arm","ForeArm","Hand",[xe(.6,-.6,-.4),xe(.2,-1,-.2)],this.slideW),this.weapon!=="pistol"&&o("Right","Arm","ForeArm","Hand",[xe(-.4,.15,.85),xe(-.1,.4,1)],this.slideW)),this.landT>=0&&this.crouchW<.5&&this.slideW<.5){let l=Math.sin(Math.min(1,this.landT/.35)*Math.PI)*(.4+this.landK*.6);a("Right",c(-.12,.09,.08),l),a("Left",c(.12,.09,-.02),l)}if(this.weapon==="pistol"&&!this.overlay&&this.state!=="climb"&&this.healW<.5){let l=this.recoilT>=0?Math.sin(Math.min(1,this.recoilT/.18)*Math.PI)*.45:0;if(this.aiming){let h=Math.sin(this.aimPitch*.6),u=Math.cos(this.aimPitch*.6);o("Right","Arm","ForeArm","Hand",[xe(-.12,h*.9-.05,u),xe(.02,h+l,u)],1),o("Left","Arm","ForeArm","Hand",[xe(.38,h*.8-.12,u),xe(-.55,h+.05+l,u)],1)}else o("Right","Arm","ForeArm","Hand",[xe(-.22,-.78,.5),xe(-.05,-.15+l,1)],.9)}if(this.punchT>=0&&!this.ragdoll){let l=Math.sin(Math.min(1,this.punchT/.3)*Math.PI),h=this.punchSide,u=h>0?"Right":"Left",d=h>0?"Left":"Right",f=h>0?-1:1;o(u,"Arm","ForeArm","Hand",[xe(.1*f,.22,1),xe(-.05*f,.18,1)],l),o(d,"Arm","ForeArm","Hand",[xe(-.35*f,-.45,.6),xe(.3*f,.65,.6)],.8),this.pivot.rotation.y+=-.35*l*h}if(this.pistol.visible&&n.RightHand){n.RightHand.getWorldPosition(Ur),this.root.worldToLocal(Ur),this.pistol.position.copy(Ur);let l=this.aiming?this.aimPitch:-.25;this.pistol.rotation.set(-l-(this.recoilT>=0?Math.sin(Math.min(1,this.recoilT/.18)*Math.PI)*.4:0),0,0)}}dispose(){this.root.removeFromParent(),this.mixer?.stopAllAction();for(let e of this.materials||[])e.dispose()}};function wm(s){return`<svg viewBox="0 0 60 120"><g fill="${s}"><circle cx="30" cy="14" r="10"/><rect x="18" y="27" width="24" height="42" rx="8"/>
  <rect x="8" y="29" width="9" height="36" rx="4.5"/><rect x="43" y="29" width="9" height="36" rx="4.5"/>
  <rect x="19" y="68" width="10" height="46" rx="5"/><rect x="31" y="68" width="10" height="46" rx="5"/></g></svg>`}var Uo=class s extends ht{constructor(){let e=s.SkyShader,t=new wn({name:e.name,uniforms:su.clone(e.uniforms),vertexShader:e.vertexShader,fragmentShader:e.fragmentShader,side:en,depthWrite:!1});super(new Yt(1,1,1),t),this.isSky=!0}};Uo.SkyShader={name:"SkyShader",uniforms:{turbidity:{value:2},rayleigh:{value:1},mieCoefficient:{value:.005},mieDirectionalG:{value:.8},sunPosition:{value:new C},up:{value:new C(0,1,0)}},vertexShader:`
		uniform vec3 sunPosition;
		uniform float rayleigh;
		uniform float turbidity;
		uniform float mieCoefficient;
		uniform vec3 up;

		varying vec3 vWorldPosition;
		varying vec3 vSunDirection;
		varying float vSunfade;
		varying vec3 vBetaR;
		varying vec3 vBetaM;
		varying float vSunE;

		// constants for atmospheric scattering
		const float e = 2.71828182845904523536028747135266249775724709369995957;
		const float pi = 3.141592653589793238462643383279502884197169;

		// wavelength of used primaries, according to preetham
		const vec3 lambda = vec3( 680E-9, 550E-9, 450E-9 );
		// this pre-calcuation replaces older TotalRayleigh(vec3 lambda) function:
		// (8.0 * pow(pi, 3.0) * pow(pow(n, 2.0) - 1.0, 2.0) * (6.0 + 3.0 * pn)) / (3.0 * N * pow(lambda, vec3(4.0)) * (6.0 - 7.0 * pn))
		const vec3 totalRayleigh = vec3( 5.804542996261093E-6, 1.3562911419845635E-5, 3.0265902468824876E-5 );

		// mie stuff
		// K coefficient for the primaries
		const float v = 4.0;
		const vec3 K = vec3( 0.686, 0.678, 0.666 );
		// MieConst = pi * pow( ( 2.0 * pi ) / lambda, vec3( v - 2.0 ) ) * K
		const vec3 MieConst = vec3( 1.8399918514433978E14, 2.7798023919660528E14, 4.0790479543861094E14 );

		// earth shadow hack
		// cutoffAngle = pi / 1.95;
		const float cutoffAngle = 1.6110731556870734;
		const float steepness = 1.5;
		const float EE = 1000.0;

		float sunIntensity( float zenithAngleCos ) {
			zenithAngleCos = clamp( zenithAngleCos, -1.0, 1.0 );
			return EE * max( 0.0, 1.0 - pow( e, -( ( cutoffAngle - acos( zenithAngleCos ) ) / steepness ) ) );
		}

		vec3 totalMie( float T ) {
			float c = ( 0.2 * T ) * 10E-18;
			return 0.434 * c * MieConst;
		}

		void main() {

			vec4 worldPosition = modelMatrix * vec4( position, 1.0 );
			vWorldPosition = worldPosition.xyz;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			gl_Position.z = gl_Position.w; // set z to camera.far

			vSunDirection = normalize( sunPosition );

			vSunE = sunIntensity( dot( vSunDirection, up ) );

			vSunfade = 1.0 - clamp( 1.0 - exp( ( sunPosition.y / 450000.0 ) ), 0.0, 1.0 );

			float rayleighCoefficient = rayleigh - ( 1.0 * ( 1.0 - vSunfade ) );

			// extinction (absorbtion + out scattering)
			// rayleigh coefficients
			vBetaR = totalRayleigh * rayleighCoefficient;

			// mie coefficients
			vBetaM = totalMie( turbidity ) * mieCoefficient;

		}`,fragmentShader:`
		varying vec3 vWorldPosition;
		varying vec3 vSunDirection;
		varying float vSunfade;
		varying vec3 vBetaR;
		varying vec3 vBetaM;
		varying float vSunE;

		uniform float mieDirectionalG;
		uniform vec3 up;

		// constants for atmospheric scattering
		const float pi = 3.141592653589793238462643383279502884197169;

		const float n = 1.0003; // refractive index of air
		const float N = 2.545E25; // number of molecules per unit volume for air at 288.15K and 1013mb (sea level -45 celsius)

		// optical length at zenith for molecules
		const float rayleighZenithLength = 8.4E3;
		const float mieZenithLength = 1.25E3;
		// 66 arc seconds -> degrees, and the cosine of that
		const float sunAngularDiameterCos = 0.999956676946448443553574619906976478926848692873900859324;

		// 3.0 / ( 16.0 * pi )
		const float THREE_OVER_SIXTEENPI = 0.05968310365946075;
		// 1.0 / ( 4.0 * pi )
		const float ONE_OVER_FOURPI = 0.07957747154594767;

		float rayleighPhase( float cosTheta ) {
			return THREE_OVER_SIXTEENPI * ( 1.0 + pow( cosTheta, 2.0 ) );
		}

		float hgPhase( float cosTheta, float g ) {
			float g2 = pow( g, 2.0 );
			float inverse = 1.0 / pow( 1.0 - 2.0 * g * cosTheta + g2, 1.5 );
			return ONE_OVER_FOURPI * ( ( 1.0 - g2 ) * inverse );
		}

		void main() {

			vec3 direction = normalize( vWorldPosition - cameraPosition );

			// optical length
			// cutoff angle at 90 to avoid singularity in next formula.
			float zenithAngle = acos( max( 0.0, dot( up, direction ) ) );
			float inverse = 1.0 / ( cos( zenithAngle ) + 0.15 * pow( 93.885 - ( ( zenithAngle * 180.0 ) / pi ), -1.253 ) );
			float sR = rayleighZenithLength * inverse;
			float sM = mieZenithLength * inverse;

			// combined extinction factor
			vec3 Fex = exp( -( vBetaR * sR + vBetaM * sM ) );

			// in scattering
			float cosTheta = dot( direction, vSunDirection );

			float rPhase = rayleighPhase( cosTheta * 0.5 + 0.5 );
			vec3 betaRTheta = vBetaR * rPhase;

			float mPhase = hgPhase( cosTheta, mieDirectionalG );
			vec3 betaMTheta = vBetaM * mPhase;

			vec3 Lin = pow( vSunE * ( ( betaRTheta + betaMTheta ) / ( vBetaR + vBetaM ) ) * ( 1.0 - Fex ), vec3( 1.5 ) );
			Lin *= mix( vec3( 1.0 ), pow( vSunE * ( ( betaRTheta + betaMTheta ) / ( vBetaR + vBetaM ) ) * Fex, vec3( 1.0 / 2.0 ) ), clamp( pow( 1.0 - dot( up, vSunDirection ), 5.0 ), 0.0, 1.0 ) );

			// nightsky
			float theta = acos( direction.y ); // elevation --> y-axis, [-pi/2, pi/2]
			float phi = atan( direction.z, direction.x ); // azimuth --> x-axis [-pi/2, pi/2]
			vec2 uv = vec2( phi, theta ) / vec2( 2.0 * pi, pi ) + vec2( 0.5, 0.0 );
			vec3 L0 = vec3( 0.1 ) * Fex;

			// composition + solar disc
			float sundisk = smoothstep( sunAngularDiameterCos, sunAngularDiameterCos + 0.00002, cosTheta );
			L0 += ( vSunE * 19000.0 * Fex ) * sundisk;

			vec3 texColor = ( Lin + L0 ) * 0.04 + vec3( 0.0, 0.0003, 0.00075 );

			vec3 retColor = pow( texColor, vec3( 1.0 / ( 1.2 + ( 1.2 * vSunfade ) ) ) );

			gl_FragColor = vec4( retColor, 1.0 );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>

		}`};function is(s,e,t,n=1,i=1,r=!0){let o=document.createElement("canvas");o.width=s,o.height=e,t(o.getContext("2d"),s,e);let a=new Es(o);return a.wrapS=a.wrapT=gi,a.repeat.set(n,i),a.anisotropy=8,r&&(a.colorSpace=At),a}function Ri(s,e,t,n,i,r=!1){for(let o=0;o<n;o++){let a=r?255:0;s.fillStyle=`rgba(${a},${a},${a},${Math.random()*i})`,s.fillRect(Math.random()*e,Math.random()*t,1+Math.random()*2,1+Math.random()*2)}}var dd=new Map;function Xb(s){if(dd.has(s))return dd.get(s);let e=new Fe(s),t=(c,l,h,u)=>{for(let d=0;d<l;d++){let f=d%32/32,g=f<.15||f>.5&&f<.65?1:f<.5?.55:.75;if(u){let _=Math.floor(g*255);c.fillStyle=`rgb(${_},${_},${_})`}else{let _=e.clone().multiplyScalar(.62+.45*g);c.fillStyle=`#${_.getHexString()}`}c.fillRect(d,0,1,h)}},n=is(512,256,(c,l,h)=>{t(c,l,h,!1),Ri(c,l,h,5e3,.18);for(let d=0;d<26;d++){let f=Math.random()*l,g=Math.random()*h,_=4+Math.random()*26,y=c.createRadialGradient(f,g,0,f,g,_);y.addColorStop(0,"rgba(110,55,25,0.55)"),y.addColorStop(1,"rgba(110,55,25,0)"),c.fillStyle=y,c.fillRect(f-_,g-_,_*2,_*2)}let u=c.createLinearGradient(0,h,0,h*.55);u.addColorStop(0,"rgba(40,30,20,0.55)"),u.addColorStop(1,"rgba(40,30,20,0)"),c.fillStyle=u,c.fillRect(0,0,l,h);for(let d=0;d<40;d++)c.fillStyle=`rgba(30,20,10,${Math.random()*.25})`,c.fillRect(Math.random()*l,Math.random()*h*.3,1,30+Math.random()*120)}),i=is(512,256,(c,l,h)=>{t(c,l,h,!0),Ri(c,l,h,3e3,.3)},1,1,!1),r=new Ct({map:n,bumpMap:i,bumpScale:3,roughness:.72,metalness:.35}),o=new Ct({color:e.clone().multiplyScalar(.7),roughness:.85,metalness:.3,map:is(256,256,(c,l,h)=>{c.fillStyle="#bbb",c.fillRect(0,0,l,h),Ri(c,l,h,4e3,.35)})}),a={side:r,roof:o};return dd.set(s,a),a}function qb(){let s=is(1024,1024,(e,t,n)=>{e.fillStyle="#5a5852",e.fillRect(0,0,t,n),Ri(e,t,n,6e4,.25),Ri(e,t,n,2e4,.12,!0);for(let i=0;i<30;i++){let r=Math.random()*t,o=Math.random()*n,a=30+Math.random()*120,c=e.createRadialGradient(r,o,0,r,o,a);c.addColorStop(0,"rgba(30,28,25,0.25)"),c.addColorStop(1,"rgba(30,28,25,0)"),e.fillStyle=c,e.fillRect(r-a,o-a,a*2,a*2)}e.strokeStyle="rgba(20,20,20,0.35)",e.lineWidth=2;for(let i=0;i<=4;i++)e.beginPath(),e.moveTo(i*t/4,0),e.lineTo(i*t/4,n),e.stroke(),e.beginPath(),e.moveTo(0,i*n/4),e.lineTo(t,i*n/4),e.stroke();for(let i=0;i<25;i++){e.strokeStyle="rgba(15,15,15,0.4)",e.lineWidth=1,e.beginPath();let r=Math.random()*t,o=Math.random()*n;e.moveTo(r,o);for(let a=0;a<8;a++)r+=(Math.random()-.5)*40,o+=(Math.random()-.5)*40,e.lineTo(r,o);e.stroke()}},12,12);return new Ct({map:s,roughness:.95,metalness:0})}function Tm(){let s=is(512,256,(e,t,n)=>{e.fillStyle="#8d8a82",e.fillRect(0,0,t,n),Ri(e,t,n,2e4,.2),Ri(e,t,n,8e3,.15,!0);for(let r=0;r<t;r+=128)e.fillStyle="rgba(0,0,0,0.25)",e.fillRect(r,0,2,n);let i=e.createLinearGradient(0,n,0,0);i.addColorStop(0,"rgba(50,45,35,0.5)"),i.addColorStop(.4,"rgba(50,45,35,0)"),e.fillStyle=i,e.fillRect(0,0,t,n)});return new Ct({map:s,roughness:.9})}var ei=null;async function Am(){return ei=await(await fetch("data/map.json")).json(),ei}function Yb(){let s=is(512,256,(e,t,n)=>{e.fillStyle="#a8231b",e.fillRect(0,0,t,n),Ri(e,t,n,6e3,.2);for(let i of[n*.18,n*.5,n*.82])e.fillStyle="rgba(0,0,0,0.35)",e.fillRect(0,i-6,t,4),e.fillStyle="rgba(255,255,255,0.12)",e.fillRect(0,i-2,t,3);for(let i of[t*.25,t*.75])e.save(),e.translate(i,n*.5),e.rotate(Math.PI/4),e.fillStyle="#f2b33d",e.fillRect(-34,-34,68,68),e.strokeStyle="#111",e.lineWidth=4,e.strokeRect(-30,-30,60,60),e.restore(),e.fillStyle="#111",e.beginPath(),e.moveTo(i,n*.5-24),e.quadraticCurveTo(i+22,n*.5+2,i,n*.5+20),e.quadraticCurveTo(i-22,n*.5+2,i,n*.5-24),e.fill();for(let i=0;i<20;i++)e.fillStyle=`rgba(60,30,15,${Math.random()*.4})`,e.fillRect(Math.random()*t,Math.random()*n,2+Math.random()*14,2+Math.random()*10)});return{side:new Ct({map:s,roughness:.5,metalness:.55}),cap:new Ct({color:8198676,roughness:.45,metalness:.6})}}function Kb(s){let e=s.toNonIndexed(),t=[];for(let n of s.groups){let i=new wt;for(let r of["position","normal","uv"]){let o=e.attributes[r];i.setAttribute(r,new Rt(o.array.slice(n.start*o.itemSize,(n.start+n.count)*o.itemSize),o.itemSize))}t.push(i)}return e.dispose(),t}function Rm(s){let e=new yr,t=[],n=[],i=new Map,r=ei.half,o=new Map,a=(K,ne)=>{o.has(ne)||o.set(ne,[]),o.get(ne).push(K)},c=new C().setFromSphericalCoords(1,Rn.degToRad(58),Rn.degToRad(135)),l=new yr,h=new Uo;h.scale.setScalar(50),l.add(h);let u=h.material.uniforms;u.turbidity.value=6,u.rayleigh.value=1.6,u.mieCoefficient.value=.005,u.mieDirectionalG.value=.8,u.sunPosition.value.copy(c);let d=new vo(256,{type:ws});new xo(.1,100,d).update(s,l),e.background=d.texture;let f=new gr(s);e.environment=f.fromScene(l,.04).texture,e.environmentIntensity=.55,f.dispose(),h.geometry.dispose(),h.material.dispose(),e.fog=new Mo(12174540,60,260);let g=new Sr(16773596,2.6);g.position.copy(c).multiplyScalar(50),g.castShadow=!0;let _=g.shadow.camera;_.left=-28,_.right=28,_.top=28,_.bottom=-28,_.near=1,_.far=120,g.shadow.bias=-5e-4,g.shadow.normalBias=.04,e.add(g,g.target),e.add(new To(13623551,5984838,.6));let y=new br(16752704,0,30,1.6);e.add(y);let m=new ht(new _i(400,400),qb());m.rotation.x=-Math.PI/2,m.receiveShadow=!0,m.material.map.repeat.set(40,40),e.add(m);let w=(K,ne,de,we,He,q,ae,Ee=!0,pe=null)=>{let Ce={min:new C(K-we/2,ne,de-q/2),max:new C(K+we/2,ne+He,de+q/2),mat:ae,climbable:Ee,disabled:!1,mesh:pe};return t.push(Ce),Ce},A=(K,ne,de,we,He,q,ae,Ee,pe=!0)=>{let Ce=new Yt(we,He,q);Ce.translate(K,ne+He/2,de);let Xe=Array.isArray(ae)?ae:Array(6).fill(ae);return Kb(Ce).forEach((Ke,et)=>a(Ke,Xe[et])),Ce.dispose(),w(K,ne,de,we,He,q,Ee,pe)},M=(K,ne,de,we,He,q,ae,Ee)=>{let pe=new ht(new Yt(we,He,q),ae);return pe.position.set(K,ne+He/2,de),pe.castShadow=pe.receiveShadow=!0,e.add(pe),n.push(pe),w(K,ne,de,we,He,q,Ee,!0,pe)},L=Tm();L.map.repeat.set(6,1);let P=ei.wall.height,D=ei.wall.thick,B=r*2+D*2;A(0,0,-r-D/2,B,P,D,L,"concrete",!1),A(0,0,r+D/2,B,P,D,L,"concrete",!1),A(-r-D/2,0,0,D,P,B,L,"concrete",!1),A(r+D/2,0,0,D,P,B,L,"concrete",!1);let R=[3104650,10235684,3042117,11892266,7171955,9059103,2051950],T=2.44,F=2.59;ei.containers.forEach(([K,ne,de,we,He,q],ae)=>{let Ee=de?12.19:6.06,pe=q?parseInt(q,16):R[ae%R.length],Ce=Xb(pe);A(K,He*F,ne,we?Ee:T,F,we?T:Ee,[Ce.side,Ce.side,Ce.roof,Ce.roof,Ce.side,Ce.side],"metal")});let $=new Ct({roughness:.85,map:is(256,256,(K,ne,de)=>{K.fillStyle="#8a6a43",K.fillRect(0,0,ne,de);for(let we=0;we<de;we+=32)K.fillStyle=`rgba(0,0,0,${.1+Math.random()*.15})`,K.fillRect(0,we,ne,2);Ri(K,ne,de,6e3,.2),K.strokeStyle="#5b4429",K.lineWidth=18,K.strokeRect(9,9,ne-18,de-18),K.beginPath(),K.moveTo(9,9),K.lineTo(ne-9,de-9),K.stroke()})});for(let K of ei.crates)i.set(K.id,{type:"crate",collider:M(K.x,K.lvl*1.1,K.z,1.1,1.1,1.1,$,"wood"),mat:$});let W=Tm();for(let K of ei.barriers)i.set(K.id,{type:"barrier",collider:M(K.x,0,K.z,K.alongX?3.6:.7,.9,K.alongX?.7:3.6,W,"concrete"),mat:W});let X=Yb(),J=new Mi(.3,.3,.92,20);for(let K of ei.barrels){let ne=M(K.x,0,K.z,.6,.92,.6,X.side,"metal");ne.mesh.geometry.dispose(),ne.mesh.geometry=J,ne.mesh.material=[X.side,X.cap,X.cap],ne.mesh.rotation.y=Math.random()*Math.PI,i.set(K.id,{type:"barrel",collider:ne,mat:X.side})}let Z=new Ct({color:8225416,roughness:.8,metalness:.2});for(let K=0;K<14;K++){let ne=K/14*Math.PI*2,de=70+Math.random()*50,we=20+Math.random()*30,He=8+Math.random()*14,q=new Yt(we,He,18+Math.random()*20);q.rotateY(-ne),q.translate(Math.cos(ne)*de,He/2,Math.sin(ne)*de),a(q,Z)}let ue=new Ct({color:3816768,metalness:.7,roughness:.4});for(let[K,ne]of[[-28,-28],[28,-28],[-28,28],[28,28]]){let de=new Mi(.1,.14,9,8);de.translate(K,4.5,ne),a(de.toNonIndexed(),ue),de.dispose()}for(let[K,ne]of o){let de=dm(ne.map(He=>He.index?He.toNonIndexed():He),!1),we=new ht(de,K);we.castShadow=we.receiveShadow=!0,we.matrixAutoUpdate=!1,e.add(we),K!==Z&&K!==ue&&n.push(we),ne.forEach(He=>He.dispose())}let Y=(K,ne)=>{let de=i.get(K);if(!de)return;de.collider.disabled=!ne,de.collider.mesh.visible=ne;let we=n.indexOf(de.collider.mesh);!ne&&we>=0?n.splice(we,1):ne&&we<0&&n.push(de.collider.mesh)};return{scene:e,sun:g,sunOffset:g.position.clone(),colliders:t,solids:n,props:i,setProp:Y,flashLight:y,spawns:ei.spawns}}var fd=null;function Cm(){if(!fd){let s=is(128,128,(r,o,a)=>{r.fillStyle="#f3f1ea",r.fillRect(0,0,o,a),r.fillStyle="#d22b2b",r.fillRect(o*.4,a*.18,o*.2,a*.64),r.fillRect(o*.18,a*.4,o*.64,a*.2)}),e=new Qt,t=new ht(new Yt(.34,.16,.24),new Ct({map:s,roughness:.7})),n=new ht(new Mi(.07,.07,.16,16),new Ct({color:16184558,roughness:.9}));n.rotation.z=Math.PI/2,n.position.set(0,.15,0);let i=new ht(new vr(.35,.45,32),new jt({color:5230987,transparent:!0,opacity:.45,side:cn,depthWrite:!1}));i.rotation.x=-Math.PI/2,i.position.y=-.33,i.name="glow",t.castShadow=n.castShadow=!0,e.add(t,n,i),fd=e}return fd.clone()}function Im(){let s=new yr;s.background=new Fe(724498),s.fog=new Mo(724498,9,24);let e=new ht(new Ja(30,64),new Ct({color:1382687,roughness:.55,metalness:.3}));e.rotation.x=-Math.PI/2,e.receiveShadow=!0,s.add(e);let t=new ht(new Mi(1.25,1.35,.12,64),new Ct({color:1909547,roughness:.35,metalness:.7}));t.position.y=.06,t.receiveShadow=!0,s.add(t);let n=new ht(new ec(1.3,.012,8,96),new jt({color:15905597}));n.rotation.x=Math.PI/2,n.position.y=.125,s.add(n);let i=new Ki(16770756,60,20,.45,.6,1.6);i.position.set(3,6,4),i.castShadow=!0,i.shadow.mapSize.set(1024,1024),i.shadow.bias=-5e-4,s.add(i,i.target);let r=new Ki(7321343,50,20,.5,.7,1.6);r.position.set(-3,4,-4),s.add(r,r.target);let o=new Ki(15905597,25,20,.5,.8,1.6);o.position.set(4,2,-3),s.add(o,o.target),s.add(new To(8952234,1118481,.6));let a=new jt({color:2306109});for(let c=-4;c<=4;c++){let l=new ht(new _i(.06,6),a);l.position.set(c*1.6,3,-7-Math.abs(c)*.4),s.add(l)}return{scene:s,ring:n,key:i}}function pd(s,e){let t=document.createElement("canvas");t.width=t.height=128;let n=t.getContext("2d"),i=n.createRadialGradient(64,64,0,64,64,64);i.addColorStop(0,s),i.addColorStop(1,e),n.fillStyle=i,n.fillRect(0,0,128,128);let r=new Es(t);return r.colorSpace=At,r}var jb=()=>{let s=document.createElement("canvas");s.width=s.height=128;let e=s.getContext("2d");for(let n=0;n<18;n++){let i=34+Math.random()*60,r=34+Math.random()*60,o=18+Math.random()*28,a=e.createRadialGradient(i,r,0,i,r,o);a.addColorStop(0,"rgba(255,255,255,0.35)"),a.addColorStop(1,"rgba(255,255,255,0)"),e.fillStyle=a,e.fillRect(0,0,128,128)}let t=new Es(s);return t.colorSpace=At,t},Ic=class{constructor(e,t){this.scene=e,this.items=[],this.light=t,this.lightT=0,this.lightPeak=0,this.tex={glow:pd("rgba(255,220,150,1)","rgba(255,120,20,0)"),smoke:jb(),dot:pd("rgba(255,255,255,1)","rgba(255,255,255,0)"),scorch:pd("rgba(10,8,6,0.85)","rgba(10,8,6,0)")},this.boxGeo=new Yt(1,1,1)}sprite(e,t,n=qn,i=1){let r=new Ba(new bo({map:e,color:t,transparent:!0,depthWrite:!1,blending:n,opacity:i}));return this.scene.add(r),r}add(e){this.items.push(e)}explosion(e){this.flash(e.clone().add(new C(0,1,0)),16752704,160,.6);for(let i=0;i<9;i++){let r=this.sprite(this.tex.glow,new Fe().setHSL(.06+Math.random()*.06,1,.6),ys),o=new C((Math.random()-.5)*2,Math.random()*1.8,(Math.random()-.5)*2);r.position.copy(e).add(o);let a=3+Math.random()*3;this.add({t:0,life:.5+Math.random()*.35,obj:r,upd:(c,l)=>{r.scale.setScalar(a*(.3+l*.9)),r.material.opacity=(1-l)**1.5,r.position.y+=.03}})}for(let i=0;i<16;i++){let r=this.sprite(this.tex.smoke,new Fe(.18,.17,.16),qn,0),o=new C((Math.random()-.5)*3,1.5+Math.random()*2.5,(Math.random()-.5)*3);r.position.copy(e).add(new C(0,.8,0));let a=Math.random()*6;r.material.rotation=a,this.add({t:-Math.random()*.25,life:3+Math.random()*2,obj:r,upd:(c,l,h)=>{r.position.addScaledVector(o,h),o.multiplyScalar(1-h*.8),r.scale.setScalar(2+l*6),r.material.opacity=Math.min(1,l*8)*(1-l)*.85,r.material.rotation=a+l}})}this.sparks(e,70,16756832,14);let t=new ht(new vr(.8,1,48),new jt({color:16769200,transparent:!0,opacity:.6,depthWrite:!1,side:cn}));t.rotation.x=-Math.PI/2,t.position.set(e.x,.05,e.z),this.scene.add(t),this.add({t:0,life:.45,obj:t,upd:(i,r)=>{t.scale.setScalar(1+r*9),t.material.opacity=.6*(1-r)}});let n=new ht(new _i(6,6),new jt({map:this.tex.scorch,transparent:!0,depthWrite:!1,opacity:.9}));n.rotation.x=-Math.PI/2,n.rotation.z=Math.random()*6,n.position.set(e.x,.02+Math.random()*.01,e.z),this.scene.add(n),this.add({t:0,life:30,obj:n,upd:(i,r)=>{n.material.opacity=.9*Math.min(1,(1-r)*5)}})}sparks(e,t,n,i){let r=new wt,o=new Float32Array(t*3),a=[];for(let l=0;l<t;l++){o.set([e.x,e.y+.5,e.z],l*3);let h=new C(Math.random()-.5,Math.random()*.9+.1,Math.random()-.5).normalize().multiplyScalar(i*(.3+Math.random()));a.push(h)}r.setAttribute("position",new Rt(o,3));let c=new Ss(r,new $i({color:n,size:.12,map:this.tex.dot,transparent:!0,depthWrite:!1,blending:ys}));this.scene.add(c),this.add({t:0,life:1.3,obj:c,upd:(l,h,u)=>{for(let d=0;d<t;d++)a[d].y-=15*u,o[d*3]+=a[d].x*u,o[d*3+1]=Math.max(.02,o[d*3+1]+a[d].y*u),o[d*3+2]+=a[d].z*u,o[d*3+1]<=.02&&(a[d].y*=-.3,a[d].x*=.6,a[d].z*=.6);r.attributes.position.needsUpdate=!0,c.material.opacity=1-h}})}debris(e,t,n,i,r=10){for(let a=0;a<10;a++){let c=new ht(this.boxGeo,n),l=new C(t.x*(.15+Math.random()*.3),t.y*(.1+Math.random()*.3),t.z*(.15+Math.random()*.3));c.scale.copy(l),c.castShadow=!0,c.position.copy(e).add(new C((Math.random()-.5)*t.x,(Math.random()-.5)*t.y,(Math.random()-.5)*t.z));let h=c.position.clone().sub(i);h.y=Math.abs(h.y)+.6,h.normalize();let u=h.multiplyScalar(r*(.4+Math.random()*.8)),d=new C(Math.random()-.5,Math.random()-.5,Math.random()-.5).multiplyScalar(14);this.scene.add(c),this.add({t:0,life:5+Math.random()*2,obj:c,upd:(f,g,_)=>{u.y-=20*_,c.position.addScaledVector(u,_);let y=l.y/2;c.position.y<y&&(c.position.y=y,u.y*=-.3,u.x*=.6,u.z*=.6,d.multiplyScalar(.6)),c.rotation.x+=d.x*_,c.rotation.y+=d.y*_,c.rotation.z+=d.z*_,g>.85&&c.scale.copy(l).multiplyScalar((1-g)/.15)}})}}dust(e,t=10,n=10260346,i=1){for(let r=0;r<t;r++){let o=this.sprite(this.tex.smoke,n,qn,0),a=new C((Math.random()-.5)*4,Math.random()*1.5,(Math.random()-.5)*4);o.position.copy(e),this.add({t:0,life:1.2+Math.random(),obj:o,upd:(c,l,h)=>{o.position.addScaledVector(a,h),a.multiplyScalar(1-h*2.5),o.scale.setScalar((.6+l*2.4)*i),o.material.opacity=Math.min(1,l*10)*(1-l)*.7}})}}flash(e,t,n,i){this.light&&(n<this.light.intensity||(this.light.position.copy(e),this.light.color.setHex(t),this.lightPeak=n,this.lightLife=i,this.lightT=0,this.light.intensity=n))}shot(e,t){this.flash(e,16760944,12,.06);let n=this.sprite(this.tex.glow,16765072,ys);n.position.copy(e),n.scale.setScalar(.35),this.add({t:0,life:.05,obj:n,upd:(o,a)=>{n.material.opacity=1-a}});let i=new wt().setFromPoints([e,t]),r=new Wi(i,new bs({color:16769696,transparent:!0,opacity:.8,blending:ys,depthWrite:!1}));this.scene.add(r),this.add({t:0,life:.07,obj:r,upd:(o,a)=>{r.material.opacity=.8*(1-a)}})}impact(e,t){t==="metal"?this.sparks(e.clone().setY(e.y-.5),10,16765072,4):this.dust(e,3,t==="wood"?9071171:10525328,.35)}blood(e,t=12){let n=new wt,i=new Float32Array(t*3),r=[];for(let a=0;a<t;a++)i.set([e.x,e.y,e.z],a*3),r.push(new C(Math.random()-.5,Math.random()*.8,Math.random()-.5).multiplyScalar(4));n.setAttribute("position",new Rt(i,3));let o=new Ss(n,new $i({color:9047309,size:.07,transparent:!0,depthWrite:!1}));this.scene.add(o),this.add({t:0,life:.5,obj:o,upd:(a,c,l)=>{for(let h=0;h<t;h++)r[h].y-=12*l,i[h*3]+=r[h].x*l,i[h*3+1]+=r[h].y*l,i[h*3+2]+=r[h].z*l;n.attributes.position.needsUpdate=!0,o.material.opacity=1-c}})}wobble(e,t=.12){if(!e||e.userData.wobbling)return;let n=e.position.clone();e.userData.wobbling=!0,this.add({t:0,life:.6,obj:null,upd:(i,r)=>{let o=t*(1-r)*Math.sin(r*50);e.position.set(n.x+o,n.y+o*.3,n.z-o*.6)},done:()=>{e.position.copy(n),e.userData.wobbling=!1}})}update(e){this.light&&this.light.intensity>0&&(this.lightT+=e,this.light.intensity=this.lightPeak*Math.max(0,1-this.lightT/this.lightLife)**2);for(let t=this.items.length-1;t>=0;t--){let n=this.items[t];if(n.t+=e,n.t<0){n.obj&&(n.obj.visible=!1);continue}n.obj&&(n.obj.visible=!0);let i=Math.min(1,n.t/n.life);n.upd(n,i,e),i>=1&&(this.dispose(n),this.items.splice(t,1))}}dispose(e){e.done?.(),e.obj&&(e.obj.removeFromParent(),(e.obj.isPoints||e.obj.isLine||e.obj.isMesh&&e.obj.geometry!==this.boxGeo)&&e.obj.geometry.dispose(),e.obj.material&&!(e.obj.isMesh&&e.obj.geometry===this.boxGeo)&&e.obj.material.dispose?.())}clear(){for(let e of this.items)this.dispose(e);this.items=[]}};var dn=.35,md=1.8,gd=1.25,Br=.4,Pm=22,Zb=7.2,Oo={jog:5.2,sprint:8.2,aim:3,crouch:2.3},Fo=1.3,Jb=2.75,Qb=4.4,eS=.3,tS=.6,ss={max:100,sprint:17,climb:14,vault:5,regen:24,delay:.8,recover:25},rs={mag:12,cooldown:180,reload:1.3,range:120},Lm=2,os={speed:11,decay:1.7,min:3.2,max:1.1,cooldown:.7},Pc=["fists","pistol","bandage"],nS=.05,yd=.95,iS={fists:"\u270A",explosion:"\u{1F4A5}",pistol:"\u{1F52B}",headshot:"\u{1F3AF}"},Bt=(s,e,t)=>Math.max(e,Math.min(t,s)),kr=null,Lc=class{constructor({renderer:e,camera:t,room:n,mySessionId:i}){this.renderer=e,this.camera=t,this.room=n,this.sid=i,kr??(kr=Rm(e)),this.world=kr,this.scene=kr.scene;for(let o of kr.props.keys())kr.setProp(o,!0);this.fx=new Ic(this.scene,kr.flashLight),this.keysEnabled=!1,this.lookEnabled=!1,this.keys=new Set,this.mouse={dx:0,dy:0},this.remotes=new Map,this.ragdolls=new Map,this.me=new ns,this.scene.add(this.me.root),this.pos=new C,this.vel=new C,this.yaw=0,this.pitch=-.15,this.facing=0,this.onGround=!0,this.groundMat="asphalt",this.crouching=!1,this.stamina=ss.max,this.staminaIdle=0,this.exhausted=!1,this.climb=null,this.mantle=null,this.ledge=null,this.stun=0,this.hp=100,this.shownHp=100,this.dead=!1,this.aiming=!1,this.punchCd=0,this.punchReady=0,this.sendT=0,this.stepDist=0,this.climbSnd=0,this.airTime=0,this.heartT=0,this.camPivot=new C,this.camDist=3.2,this.fov=Oe.fov,this.trauma=0,this.kick={pitch:0,roll:0},this.dip=0,this.bobPhase=0,this.shakeT=0,this.wheel={open:!1,x:0,y:0,sel:-1},this.ray=new oc,this.anim="idle",this.slot="fists",this.mag=rs.mag,this.reloadT=0,this.nextShot=0,this.faceT=0,this.heal=null,this.slide=null,this.slideCd=0,this.pickups=new Map,this.bandages=2,this.v1=new C,this.v2=new C,this.v3=new C;let r=o=>document.getElementById(o);this.dom={hp:r("hpBar"),hpLag:r("hpLag"),hpText:r("hpText"),hpRow:r("hpRow"),st:r("stBar"),stWrap:document.querySelector(".stat-bar.st"),players:r("hudPlayers"),cross:r("crosshair"),hit:r("hitmarker"),feed:r("killfeed"),tags:r("nametags"),death:r("deathScreen"),deathText:r("deathText"),wheel:r("emoteWheel"),wheelCenter:r("wheelCenter"),hints:r("hints"),vignette:r("vignette"),prompt:r("climbPrompt"),dmg:r("dmgPop"),canvas:e.domElement,hotbar:r("hotbar"),ammo:r("ammo"),healBar:r("healBar"),healFill:r("healFill")},this.renderHotbar(),this.buildWheel(),this.renderHints(),this.updateHpUi(!0),this.bindInput(),this.bindRoom()}bindRoom(){let e=this.room,t=e.state.players;e.onMessage("spawn",n=>this.teleport(n)),e.onMessage("props",n=>n.destroyed.forEach(i=>this.world.setProp(i,!1))),e.onMessage("respawn",n=>{if(n.sid===this.sid)this.teleport(n),this.dead=!1,this.hp=100,this.stopRagdoll(this.me),this.dom.death.classList.add("hidden"),le.play("spawn"),this.updateHpUi(!0);else{let i=this.remotes.get(n.sid);if(!i)return;this.stopRagdoll(i.char),i.target.set(n.x,n.y,n.z),i.char.root.position.copy(i.target)}}),e.onMessage("correct",n=>this.teleport(n)),e.onMessage("hit",n=>this.onHit(n)),e.onMessage("kill",n=>this.onKill(n)),e.onMessage("explode",n=>this.onExplode(n)),e.onMessage("shot",n=>this.onShot(n)),e.onMessage("healed",n=>{if(n.sid===this.sid)le.play("healed");else{let i=this.remotes.get(n.sid);i&&le.play("healed",this.spatial(i.char.root.position))}}),e.onMessage("pickup",n=>{let i=this.v1.set(n.x,.5,n.z);n.sid===this.sid?le.play("pickup"):le.play("pickup",this.spatial(i))}),e.state.pickups.onAdd((n,i)=>{let r=Cm();r.position.set(n.x,.45,n.z),r.userData.phase=Math.random()*6,this.scene.add(r),this.pickups.set(i,r)}),e.state.pickups.onRemove((n,i)=>{let r=this.pickups.get(i);r&&(this.fx.dust(r.position,3,16777215,.4),r.removeFromParent(),this.pickups.delete(i))}),e.onMessage("restore",n=>n.ids.forEach(i=>{this.world.setProp(i,!0);let r=this.world.props.get(i)?.collider;r&&this.fx.dust(this.center(r),4,12303291)})),t.onAdd((n,i)=>{if(i===this.sid){n.onChange(()=>{n.hp!==this.hp&&(this.hp=n.hp,this.updateHpUi()),n.bandages!==this.bandages&&(this.bandages=n.bandages,this.renderHotbar()),this.updatePlayerCount()});return}let r={state:n,char:new ns(n.skin),target:new C(n.x,n.y,n.z),ry:n.ry,emoteSeq:n.emoteSeq,punchSeq:n.punchSeq,stepDist:0,last:new C(n.x,n.y,n.z),prevAnim:n.anim};r.char.root.position.copy(r.target),this.scene.add(r.char.root),r.tag=document.createElement("div"),r.tag.className="nametag",r.tag.innerHTML='<div class="nt-name"></div><div class="nt-hp"><div></div></div>',r.tag.querySelector(".nt-name").textContent=n.name,this.dom.tags.appendChild(r.tag),n.onChange(()=>{r.target.set(n.x,n.y,n.z),r.ry=n.ry,n.emoteSeq!==r.emoteSeq&&(r.emoteSeq=n.emoteSeq,n.emote&&r.char.playEmote(n.emote)),n.punchSeq!==r.punchSeq&&(r.punchSeq=n.punchSeq,r.char.punch(),le.play("swing",this.spatial(r.char.root.position))),n.anim!=="emote"&&((r.prevAnim==="fall"||r.prevAnim==="jump")&&!["fall","jump","climb"].includes(n.anim)&&(r.char.land(.5),le.play("land",{...this.spatial(r.char.root.position),mat:this.groundAt(r.target).mat,k:.5})),r.char.setState(n.anim)),r.prevAnim=n.anim,r.char.setAimPitch(n.anim==="aim"?n.pitch:n.pitch*.4),r.char.setAiming(n.anim==="aim"&&n.weapon==="pistol"),r.char.weapon!==n.weapon&&r.char.setWeapon(n.weapon),r.char.setLean(n.anim==="sprint"?.14:0,0),r.tag.querySelector(".nt-hp > div").style.width=n.hp+"%"}),this.remotes.set(i,r),this.updatePlayerCount()}),t.onRemove((n,i)=>{let r=this.remotes.get(i);r&&(this.ragdolls.delete(r.char),r.char.dispose(),r.tag.remove(),this.remotes.delete(i),this.updatePlayerCount())})}onHit(e){let t=e.impulse?new C(e.impulse.x,e.impulse.y,e.impulse.z):null;if(e.target===this.sid){if(le.play("hurt"),this.flashDamage(e.amount),this.me.flash(),this.cancelHeal(),this.addTrauma(e.weapon==="explosion"?.8:.45),this.kick.pitch+=.06+e.amount*.002,this.kick.roll+=(Math.random()-.5)*.12,t&&!this.dead){this.vel.add(t),t.y>0&&(this.onGround=!1,this.airTime=.2),this.stun=e.weapon==="explosion"?.6:.25,this.climb=null,this.mantle=null,this.me.cancelEmote();let n=Math.sign(t.x*Math.cos(this.facing)-t.z*Math.sin(this.facing))||1;this.me.flinch(n)}}else{let n=this.remotes.get(e.target),i=e.weapon==="headshot";if(e.attacker===this.sid){le.play(e.weapon==="pistol"||i?"flesh":"hit"),le.play(i?"headshot":"hitmarker");let r=this.dom.hit;r.className="",r.offsetWidth,r.className=i?"show head":"show",this.addTrauma(.1),n&&this.damageNumber(n.char.root.position,e.amount,i)}else n&&le.play(e.weapon==="pistol"||i?"flesh":"hit",this.spatial(n.char.root.position));n?.char.flinch(Math.random()<.5?-1:1),n?.char.flash()}}onKill(e){let t=document.createElement("div");t.className="kf";let n=iS[e.weapon]||"\u2620";e.self?(t.innerHTML=`<span></span><i>${n}</i><span class="muted">s'est fait exploser</span>`,t.querySelector("span").textContent=e.victim):(t.innerHTML=`<b></b><i>${n}</i><span></span>`,t.querySelector("b").textContent=e.killer,t.querySelector("span").textContent=e.victim),this.dom.feed.prepend(t),setTimeout(()=>t.remove(),5e3);let i=new C(e.impulse?.x||0,e.impulse?.y||0,e.impulse?.z||0);if(Math.hypot(i.x,i.z)<2){let o=Math.random()*Math.PI*2;i.x+=Math.cos(o)*2,i.z+=Math.sin(o)*2}i.y=Math.max(i.y,3.2);let r=this.room.state.players.get(this.sid);if(e.victimSid===this.sid)this.dead=!0,this.climb=this.mantle=null,this.crouching=!1,this.closeWheel(!1),le.play("death"),this.dom.deathText.textContent=e.self?"Tu t'es fait exploser \u2014 r\xE9apparition dans 3 s":`\xC9limin\xE9 par ${e.killer} \u2014 r\xE9apparition dans 3 s`,this.dom.death.classList.remove("hidden"),this.startRagdoll(this.me,i.add(this.vel.clone().multiplyScalar(.5))),this.vel.set(0,0,0);else{r&&e.killer===r.name&&!e.self&&le.play("kill");let o=this.remotes.get(e.victimSid);o&&this.startRagdoll(o.char,i)}}onExplode(e){let t=new C(e.x,e.y-.5,e.z);this.fx.explosion(t);let n=t.distanceTo(this.camera.position),i=this.spatial(t);i.vol=Math.max(.35,1-n/60),le.play("explosion",i),setTimeout(()=>le.play("debris",{...i,vol:i.vol*.6}),350),this.addTrauma(Bt(1.1-n/22,0,1));let r=this.world.props.get(e.id);r&&(this.world.setProp(e.id,!1),this.fx.debris(this.center(r.collider),new C(.6,.9,.6),r.mat,t,12));for(let o of e.destroyed){let a=this.world.props.get(o);if(!a)continue;let c=this.center(a.collider),l=a.collider.max.clone().sub(a.collider.min);this.world.setProp(o,!1),this.fx.debris(c,l,a.mat,t,9),le.play("propBreak",this.spatial(c))}for(let o of this.ragdolls.values()){let a=o.c.clone().sub(t),c=a.length();c<7&&(a.y=Math.abs(a.y)+.8,o.v.addScaledVector(a.normalize(),14*(1-c/7)),o.w.addScalar(6))}}damageNumber(e,t,n){let i=this.v2.copy(e);if(i.y+=2.1,i.project(this.camera),i.z>1)return;let r=document.createElement("div");r.className="dmgnum"+(n?" head":"")+(t>=40?" big":""),r.textContent=t,r.style.left=`${(i.x*.5+.5)*innerWidth+(Math.random()-.5)*30}px`,r.style.top=`${(-i.y*.5+.5)*innerHeight}px`,this.dom.tags.appendChild(r),setTimeout(()=>r.remove(),900)}onShot(e){let t=new C(e.o.x,e.o.y,e.o.z),n=new C(e.e.x,e.e.y,e.e.z);if(e.sid!==this.sid){let i=this.remotes.get(e.sid);i&&(i.char.recoil(),this.fx.shot(i.char.pistol.visible?i.char.muzzleWorld(this.v3):t,n));let r=t.distanceTo(this.camera.position),o=this.spatial(t);o.vol=Math.max(.2,1-r/80),le.play("gunshot",{...o,far:r>30})}e.hit==="world"||e.hit==="barrel"?(this.fx.impact(n,e.mat),le.play("impact",{...this.spatial(n),mat:e.mat})):e.hit==="player"&&this.fx.blood(n)}updatePlayerCount(){let e=this.room.state.players.size;this.dom.players.textContent=`${e} joueur${e>1?"s":""}`}teleport(e){this.pos.set(e.x,e.y,e.z),this.vel.set(0,0,0),this.mantle=null,this.climb=null,this.camPivot.set(e.x,e.y+1.55,e.z)}spatial(e){let t=e.distanceTo(this.camera.position),n=new C(1,0,0).applyQuaternion(this.camera.quaternion),i=e.clone().sub(this.camera.position).normalize();return{vol:Math.max(0,1-t/35)**1.5,pan:i.dot(n)*.8}}center(e){return e.min.clone().add(e.max).multiplyScalar(.5)}bindInput(){let e=t=>"Mouse"+t.button;this.handlers={keydown:t=>{t.repeat||!this.keysEnabled||(this.press(t.code),["Space","Tab","ControlLeft","ControlRight","AltLeft"].includes(t.code)&&t.preventDefault())},keyup:t=>this.release(t.code),mousedown:t=>{this.lookEnabled&&this.press(e(t))},mouseup:t=>this.release(e(t)),mousemove:t=>{this.lookEnabled&&(this.mouse.dx+=t.movementX,this.mouse.dy+=t.movementY)},contextmenu:t=>t.preventDefault(),wheel:t=>{if(!this.lookEnabled||this.wheel.open||this.dead)return;let n=Pc.indexOf(this.slot);this.selectSlot(Pc[(n+(t.deltaY>0?1:-1)+Pc.length)%Pc.length])},blur:()=>{this.keys.clear(),this.closeWheel(!1)}};for(let[t,n]of Object.entries(this.handlers))window.addEventListener(t,n)}bound(e,t){return Oe.binds[e]===t}isDown(e){return this.keysEnabled&&this.keys.has(Oe.binds[e])}press(e){this.keys.add(e),!this.dead&&(this.bound("emote",e)&&this.openWheel(),this.bound("attack",e)&&!this.wheel.open&&this.useSlot(),this.bound("slot1",e)&&this.selectSlot("fists"),this.bound("slot2",e)&&this.selectSlot("pistol"),this.bound("slot3",e)&&this.selectSlot("bandage"),this.bound("reload",e)&&this.startReload(),this.bound("heal",e)&&this.startHeal(),this.bound("crouch",e)&&(this.anim==="sprint"&&this.onGround&&this.slideCd<=0?this.startSlide():le.play("crouch",{vol:.7})),this.bound("jump",e)&&!this.mantle&&!this.climb&&!this.wheel.open&&(this.onGround?(this.slide=null,this.crouching=!1,this.jump()):this.ledge&&this.startClimb(this.ledge)))}release(e){this.keys.delete(e),this.bound("emote",e)&&this.closeWheel(!0)}setInput(e,t){this.keysEnabled=e,this.lookEnabled=t,e||(this.keys.clear(),this.closeWheel(!1))}buildWheel(){let e=this.dom.wheel.querySelector(".wheel");e.querySelectorAll(".wheel-slot").forEach(t=>t.remove()),zn.forEach((t,n)=>{let i=n/zn.length*Math.PI*2-Math.PI/2,r=document.createElement("div");r.className="wheel-slot",r.style.left=`${50+Math.cos(i)*34}%`,r.style.top=`${50+Math.sin(i)*34}%`,r.innerHTML=`<div class="ico">${t.icon}</div><div class="lbl">${t.label}</div>`,e.appendChild(r)}),this.wheelSlots=[...e.querySelectorAll(".wheel-slot")]}openWheel(){this.wheel.open||(this.wheel={open:!0,x:0,y:0,sel:-1},this.dom.wheel.classList.remove("hidden"),le.play("open",{vol:.5}),this.paintWheel())}closeWheel(e){if(!this.wheel.open)return;let t=this.wheel.sel;this.wheel.open=!1,this.dom.wheel.classList.add("hidden"),e&&t>=0&&!this.dead&&this.startEmote(zn[t].id)}updateWheel(){let e=this.wheel;e.x+=this.mouse.dx,e.y+=this.mouse.dy;let t=Math.hypot(e.x,e.y);t>120&&(e.x*=120/t,e.y*=120/t);let n=-1;if(t>30){let i=Math.atan2(e.y,e.x)+Math.PI/2;i=(i+Math.PI*2)%(Math.PI*2),n=Math.round(i/(Math.PI*2/zn.length))%zn.length}n!==e.sel&&(e.sel=n,n>=0&&le.play("wheel"),this.paintWheel())}paintWheel(){this.wheelSlots.forEach((e,t)=>e.classList.toggle("sel",t===this.wheel.sel)),this.dom.wheelCenter.textContent=this.wheel.sel>=0?zn[this.wheel.sel].label.toUpperCase():"EMOTES"}startEmote(e){!this.onGround||this.climb||this.mantle||(this.crouching=!1,this.me.playEmote(e),this.anim="emote",this.sendState(!0),this.room.send("emote",e),le.play("emote"))}jump(){this.vel.y=Zb,this.onGround=!1,le.play("jump",{mat:this.groundMat}),this.me.setState("jump"),this.dip-=.04}tryPunch(){if(performance.now()<this.punchReady||this.climb||this.mantle)return;this.punchCd=.45,this.punchReady=performance.now()+420,this.facing=this.yaw,this.me.root.rotation.y=this.yaw,this.me.cancelEmote(),this.me.punch(),le.play("swing");let e=Math.sin(this.yaw),t=Math.cos(this.yaw),n=this.pos.x+e*.75,i=this.pos.z+t*.75,r=this.pos.y+1.2,o=this.colliders().find(a=>!a.disabled&&n>a.min.x-.3&&n<a.max.x+.3&&i>a.min.z-.3&&i<a.max.z+.3&&r>a.min.y&&r<a.max.y+.3);if(o){let a=[...this.world.props.values()].some(c=>c.type==="barrel"&&c.collider===o);setTimeout(()=>{le.play("punchSurface",{mat:a?"barrel":o.mat}),this.fx.dust(this.v3.set(n,r,i),2,o.mat==="wood"?9071171:10525328,.3),this.addTrauma(.15)},110)}this.kick.pitch-=.015,this.kick.roll+=.01*this.me.punchSide,this.sendState(!0),this.room.send("punch")}selectSlot(e){e===this.slot||this.dead||(this.slot=e,this.reloadT=0,this.cancelHeal(),this.me.setWeapon(e),this.room.send("weapon",e),le.play("equip"),this.renderHotbar())}useSlot(){this.slot==="pistol"?this.fire():this.slot==="bandage"?this.startHeal():this.tryPunch()}renderHotbar(){let e=Oe.binds,t=[["fists","\u270A","Poings",""],["pistol","\u{1F52B}","Pistolet",`${this.mag}/\u221E`],["bandage","\u{1FA79}","Bandage",`\xD7${this.bandages}`]];this.dom.hotbar.innerHTML=t.map(([n,i,r,o],a)=>`<div class="hb-slot ${this.slot===n?"on":""} ${n==="bandage"&&!this.bandages?"empty":""}"><kbd>${wr(e["slot"+(a+1)])}</kbd><div class="hb-ico">${i}</div><div class="hb-name">${r}</div><div class="hb-extra">${o}</div></div>`).join(""),this.dom.ammo.classList.toggle("hidden",this.slot!=="pistol"),this.dom.ammo.innerHTML=this.reloadT>0?'<span class="muted">Rechargement\u2026</span>':`<b>${this.mag}</b><span class="muted"> / \u221E</span>`}startReload(){this.slot!=="pistol"||this.reloadT>0||this.mag>=rs.mag||(this.reloadT=rs.reload,this.reloadEnd=performance.now()+rs.reload*1e3,le.play("reload"),this.renderHotbar())}fire(){let e=performance.now();if(this.reloadT>0||e<this.nextShot||this.climb||this.mantle||this.heal)return;if(this.mag<=0){le.play("dryfire"),this.startReload();return}this.mag--,this.nextShot=e+rs.cooldown,this.faceT=.6,this.facing=this.yaw,this.me.root.rotation.y=this.yaw,this.me.cancelEmote();let t=this.camera,n=t.getWorldDirection(this.v1),i=Math.hypot(this.vel.x,this.vel.z)>1,r=this.aiming?.004:.03+(i?.02:0)+(this.onGround?0:.04);n.x+=(Math.random()-.5)*2*r,n.y+=(Math.random()-.5)*2*r,n.z+=(Math.random()-.5)*2*r,n.normalize();let o=this.v2.copy(t.position).addScaledVector(n,this.camDist),a=rs.range;this.ray.set(o,n),this.ray.far=rs.range;let c=this.ray.intersectObjects(this.world.solids,!1)[0];c&&(a=c.distance);for(let d of this.remotes.values()){if(d.state.dead)continue;let f=sS(o,n,d.char.root.position,d.state.anim);f!=null&&f<a&&(a=f)}if(n.y<0){let d=-o.y/n.y;d>0&&d<a&&(a=d)}let l=o.clone().addScaledVector(n,a);this.me.setWeapon("pistol"),this.me.root.updateMatrixWorld(!0);let h=this.me.muzzleWorld(new C);h.distanceTo(this.pos)>2.2&&h.set(this.pos.x,this.pos.y+1.35,this.pos.z);let u=l.clone().sub(h).normalize();this.room.send("shoot",{o:{x:+h.x.toFixed(3),y:+h.y.toFixed(3),z:+h.z.toFixed(3)},d:{x:+u.x.toFixed(4),y:+u.y.toFixed(4),z:+u.z.toFixed(4)}}),this.fx.shot(h,l),le.play("gunshot"),this.me.recoil(),this.kick.pitch+=this.aiming?.025:.04,this.kick.roll+=(Math.random()-.5)*.02,this.addTrauma(.12),this.dom.cross.classList.remove("fire"),this.dom.cross.offsetWidth,this.dom.cross.classList.add("fire"),this.mag===0&&setTimeout(()=>this.startReload(),250),this.renderHotbar()}startHeal(){if(!(this.heal||this.dead||!this.onGround||this.climb||this.mantle||this.slide)){if(!this.bandages){le.play("error");return}if(this.hp>=100){le.play("back");return}Math.hypot(this.vel.x,this.vel.z)>.6||(this.heal={t:0,start:performance.now()},this.room.send("heal:start"),le.play("bandage"),this.me.cancelEmote(),this.dom.healBar.classList.remove("hidden"),this.dom.healFill.style.width="0%")}}cancelHeal(){this.heal&&(this.heal=null,this.room.send("heal:cancel"),this.dom.healBar.classList.add("hidden"))}startSlide(){let e=new C(this.vel.x,0,this.vel.z);e.lengthSq()<1||(e.normalize(),this.slide={t:0,dir:e},this.slideCd=os.cooldown,this.crouching=!0,this.cancelHeal(),this.vel.x=e.x*os.speed,this.vel.z=e.z*os.speed,le.play("slide",{mat:this.groundMat}),this.addTrauma(.15),this.dip-=.05)}colliders(){return this.world.colliders}columnTop(e,t,n){let i=e.max.y,r=!0;for(;r;){r=!1;for(let o of this.colliders())o.disabled||o.min.y>i+.05||o.max.y<=i+.01||t<o.min.x||t>o.max.x||n<o.min.z||n>o.max.z||(i=o.max.y,r=!0)}return i}supportAt(e,t,n){return this.colliders().some(i=>!i.disabled&&Math.abs(i.max.y-n)<.06&&e>i.min.x+.05&&e<i.max.x-.05&&t>i.min.z+.05&&t<i.max.z-.05)}blockedAt(e,t,n,i=md){let r=dn*.9;return this.colliders().some(o=>{if(o.disabled||o.min.y>=t+i||o.max.y<=t+.05)return!1;let a=Bt(e,o.min.x,o.max.x),c=Bt(n,o.min.z,o.max.z);return(e-a)**2+(n-c)**2<r*r})}groundAt(e,t=e.y+Br+.01){let n=0,i="asphalt";for(let r of this.colliders()){if(r.disabled||r.max.y>t||r.max.y<=n)continue;let o=Bt(e.x,r.min.x,r.max.x),a=Bt(e.z,r.min.z,r.max.z);(e.x-o)**2+(e.z-a)**2<(dn*.9)**2&&(n=r.max.y,i=r.mat)}return{y:n,mat:i}}findLedge(e){let t=this.pos,n=t.y,i=null;for(let r of this.colliders()){if(r.disabled||!r.climbable||r.max.y<=n+Br+.02||r.min.y>n+Br+.05)continue;let o=Bt(t.x,r.min.x,r.max.x),a=Bt(t.z,r.min.z,r.max.z),c=t.x-o,l=t.z-a,h=Math.hypot(c,l);if(h<1e-4||h-dn>tS)continue;let u=c/h,d=l/h;if(-(e.x*u+e.z*d)<.55)continue;let f=this.columnTop(r,o-u*.2,a-d*.2),g=f-n;if(g>Jb||g<=Br)continue;let _=null,y=!1,m=o-u*(dn+.3),w=a-d*(dn+.3),A=Math.abs(u)>Math.abs(d)?r.max.x-r.min.x:r.max.z-r.min.z;if(!(A<1&&g<=Fo&&f===r.max.y)&&this.supportAt(m,w,f))_=new C(m,f,w);else if(g<=Fo){let L=o-u*(A+dn+.2),P=a-d*(A+dn+.2);_=new C(L,this.groundAt({x:L,y:n,z:P},n+.5).y,P),y=!0}else continue;this.blockedAt(_.x,_.y,_.z)||(!i||h<i.dist)&&(i={b:r,n:{x:u,z:d},contact:{x:o,z:a},top:f,h:g,to:_,vault:y,dist:h,mat:r.mat})}return i&&(i.cost=i.h<=Fo?ss.vault:ss.climb,i.ok=!0),i}startClimb(e){this.climbSlow=this.exhausted||this.stamina<e.cost,this.drainStamina(e.cost),this.crouching=!1,this.slide=null,this.me.cancelEmote(),this.cancelHeal(),this.facing=Math.atan2(-e.n.x,-e.n.z),this.me.root.rotation.y=this.facing,le.play("grab",{mat:e.mat}),e.h<=Fo?this.startMantle(e.to,e.vault,e.top):(this.climb={L:e,t:0},this.vel.set(0,0,0)),this.ledge=null}startMantle(e,t=!1,n=0){this.mantle={from:this.pos.clone(),to:e.clone(),t:0,vault:t,peak:n,dur:t?.42:eS},this.climb=null,this.vel.set(0,0,0),le.play("mantle",{mat:this.groundAt(e,e.y+.05).mat})}flashDamage(e){let t=this.dom.vignette;t.style.transition="none",t.style.opacity=String(Math.min(1,.5+e/40)),requestAnimationFrame(()=>{t.style.transition="opacity .7s",t.style.opacity="0"});let n=this.dom.dmg;n.textContent=`-${e}`,n.classList.remove("show"),n.offsetWidth,n.classList.add("show")}updateHpUi(e){let t=this.dom,n=this.hp;t.hp.style.width=n+"%",t.hpText.textContent=n,e||n>=this.shownHp?(t.hpLag.style.transition="none",t.hpLag.style.width=n+"%"):(t.hpRow.classList.remove("hurt"),t.hpRow.offsetWidth,t.hpRow.classList.add("hurt"),clearTimeout(this.lagTimer),this.lagTimer=setTimeout(()=>{t.hpLag.style.transition="width .6s ease-in",t.hpLag.style.width=this.hp+"%"},450)),t.hpRow.classList.toggle("low",n>0&&n<=35),this.shownHp=n}addTrauma(e){this.trauma=Math.min(1,this.trauma+e)}startRagdoll(e,t){let n=e.root.position.clone();n.y+=yd;let i=t.clone();i.y=0;let r=new C(0,1,0).cross(i.lengthSq()>.01?i.normalize():new C(1,0,0));r.applyAxisAngle(new C(0,1,0),-e.root.rotation.y);let o=r.multiplyScalar(4+t.length()*.6).add(new C((Math.random()-.5)*3,(Math.random()-.5)*3,(Math.random()-.5)*3));e.startRagdoll(),this.ragdolls.set(e,{c:n,v:t.clone(),q:new Pt,w:o,t:0,lastHit:-1,grounded:!1}),le.play("whoosh",this.spatial(n))}stopRagdoll(e){this.ragdolls.delete(e)&&e.stopRagdoll()}stepRagdolls(e){let t=new Pt,n=new C,i=new C(0,1,0);for(let[r,o]of this.ragdolls){o.t+=e;let a=3,c=e/a,l=.24,h=!1;for(let f=0;f<a;f++){o.v.y-=Pm*c,o.c.addScaledVector(o.v,c),o.c.y<l&&(o.c.y=l,o.v.y<0&&this.ragImpact(r,o,i.clone(),-o.v.y,"asphalt",null),h=!0);for(let g of this.colliders()){if(g.disabled)continue;let _=Bt(o.c.x,g.min.x,g.max.x),y=Bt(o.c.y,g.min.y,g.max.y),m=Bt(o.c.z,g.min.z,g.max.z);n.set(o.c.x-_,o.c.y-y,o.c.z-m);let w=n.length(),A=n.y>.5*w?l:.32;if(w>=A)continue;let M=w>1e-5?n.divideScalar(w).clone():i.clone();o.c.set(_,y,m).addScaledVector(M,A);let L=o.v.dot(M);L<0&&this.ragImpact(r,o,M,-L,g.mat,g),M.y>.7&&(h=!0)}}let u=o.w.length();u>.001&&(t.setFromAxisAngle(n.copy(o.w).divideScalar(u),u*e),o.q.premultiply(t));let d=o.v.length();if(h){if(o.w.multiplyScalar(Math.pow(.02,e)),d<3){let f=i.clone().applyQuaternion(o.q),g=new C(0,0,1).applyQuaternion(o.q),_=new C(f.x,0,f.z);_.lengthSq()<1e-4&&_.set(0,0,1),_.normalize();let y=new C(0,g.y>=0?1:-1,0),m=new C().crossVectors(_,y),w=new Pt().setFromRotationMatrix(new Ye().makeBasis(m,_,y));o.q.slerp(w,Math.min(1,e*5))}}else o.w.multiplyScalar(Math.pow(.6,e));r.setRagdollEnergy(Bt(d/7,.05,1)),r.root.position.set(o.c.x,o.c.y-yd,o.c.z),r.pivot.position.set(0,yd,0),r.pivot.quaternion.copy(o.q)}}ragImpact(e,t,n,i,r,o){let a=i>9&&r==="metal"?.55:.3,c=t.v.dot(n);t.v.addScaledVector(n,-(1+a)*c);let l=t.v.clone().addScaledVector(n,-t.v.dot(n));if(t.v.addScaledVector(l,-.25),i<2.5||t.t-t.lastHit<.12)return;t.lastHit=t.t;let h=t.c.clone(),u=this.spatial(h);if(i>9&&o&&r==="metal"){le.play("bigImpact",{...u,vol:Math.max(u.vol,.4)}),this.fx.dust(h.clone().addScaledVector(n,-.3),14,9077108),this.fx.sparks(h.clone().addScaledVector(n,-.3).setY(h.y-.5),25,16765072,8),this.fx.wobble(o.mesh,.06+Math.min(.15,i*.008)),t.w.add(new C((Math.random()-.5)*16,(Math.random()-.5)*16,(Math.random()-.5)*16));let d=h.distanceTo(this.camera.position);this.addTrauma(Bt(.9-d/25,0,.9)),e===this.me&&(this.kick.roll+=.2,this.addTrauma(.5))}else le.play("body",{...u,mat:r,k:Bt(i/12,0,1)})}update(e){if(e=Math.min(e,.05),this.punchCd=Math.max(0,this.punchCd-e),this.wheel.open)this.updateWheel();else if(this.lookEnabled){let n=6e-4+Oe.sensitivity/100*.004,i=this.aiming?.55:1;this.yaw-=this.mouse.dx*n*i,this.pitch-=this.mouse.dy*n*i,this.pitch=Bt(this.pitch,-1.25,1.1)}this.mouse.dx=this.mouse.dy=0,this.dead?this.ledge=null:this.simulate(e),this.ragdolls.has(this.me)||this.me.root.position.copy(this.pos),this.me.update(e,Math.hypot(this.vel.x,this.vel.z)),this.updateRemotes(e),this.stepRagdolls(e),this.fx.update(e);let t=performance.now()/1e3;for(let n of this.pickups.values())n.rotation.y=t*1.5+n.userData.phase,n.position.y=.45+Math.sin(t*2.5+n.userData.phase)*.08;this.updateCamera(e),this.updateHud(e),this.sendT+=e,this.sendT>=nS&&this.sendState()}simulate(e){let t=new C(Math.sin(this.yaw),0,Math.cos(this.yaw)),n=new C(-Math.cos(this.yaw),0,Math.sin(this.yaw)),i=(this.isDown("right")?1:0)-(this.isDown("left")?1:0),r=(this.isDown("forward")?1:0)-(this.isDown("back")?1:0),o=t.clone().multiplyScalar(r).add(n.multiplyScalar(i));o.lengthSq()>0&&o.normalize();let a=o.lengthSq()>0&&!this.wheel.open;if(this.stun=Math.max(0,this.stun-e),this.aiming=this.isDown("aim")&&!this.climb&&!this.mantle,this.me.emoting&&(a||!this.onGround)&&this.me.cancelEmote(),this.slideCd=Math.max(0,this.slideCd-e),this.slide){this.slide.t+=e;let L=Math.max(os.min,os.speed*Math.exp(-this.slide.t*os.decay));a&&this.slide.dir.lerp(o,Math.min(1,e*1.5)).normalize(),this.vel.x=this.slide.dir.x*L,this.vel.z=this.slide.dir.z*L,(this.slide.t>os.max||L<=os.min||!this.onGround)&&(this.slide=null)}if((this.isDown("crouch")||this.slide)&&this.onGround&&!this.climb&&!this.mantle?this.crouching=!0:this.crouching&&!this.blockedAt(this.pos.x,this.pos.y+gd-.05,this.pos.z,md-gd+.05)&&(this.crouching=!1),this.mantle){let L=this.mantle;L.t+=e;let P=Math.min(1,L.t/L.dur);if(L.vault)this.pos.x=Rn.lerp(L.from.x,L.to.x,P),this.pos.z=Rn.lerp(L.from.z,L.to.z,P),this.pos.y=Rn.lerp(L.from.y,L.to.y,P)+Math.sin(P*Math.PI)*Math.max(.2,L.peak-Math.max(L.from.y,L.to.y)+.2);else{let D=1-(1-Math.min(1,P*1.7))**2,B=P<.45?0:(P-.45)/.55;this.pos.set(Rn.lerp(L.from.x,L.to.x,B),Rn.lerp(L.from.y,L.to.y,D),Rn.lerp(L.from.z,L.to.z,B))}this.me.setState("climb"),this.anim="climb",this.regenStamina(e),P>=1&&(this.pos.copy(L.to),this.mantle=null,this.onGround=!0,this.vel.set(0,0,0),this.groundMat=this.groundAt(this.pos).mat,le.play("land",{mat:this.groundMat,k:.2}),this.me.land(.3));return}if(this.climb){let L=this.climb.L;this.climb.t+=e,this.pos.x+=(L.contact.x+L.n.x*(dn+.03)-this.pos.x)*Math.min(1,e*12),this.pos.z+=(L.contact.z+L.n.z*(dn+.03)-this.pos.z)*Math.min(1,e*12),this.pos.y+=Qb*(this.climbSlow?.55:1)*e,this.climbSnd-=e,this.climbSnd<=0&&(this.climbSnd=.18,le.play("climb",{mat:L.mat})),this.me.setState("climb"),this.anim="climb",this.staminaIdle=0,(this.pos.y+1>=L.top||this.climb.t>2)&&this.startMantle(L.to);return}let l=this.isDown("sprint")&&a&&r>0&&!this.aiming&&!this.crouching&&!this.exhausted&&this.stamina>0,h=l&&this.onGround,u=this.crouching?Oo.crouch:this.aiming?Oo.aim:l?Oo.sprint:Oo.jog,d=this.stun>0?1.5:this.onGround?14:3.5,f=a&&!this.heal?o.x*u:0,g=a&&!this.heal?o.z*u:0;this.slide||(this.vel.x+=(f-this.vel.x)*Math.min(1,d*e),this.vel.z+=(g-this.vel.z)*Math.min(1,d*e)),this.heal&&(a||!this.onGround||this.isDown("jump")?this.cancelHeal():(this.heal.t=(performance.now()-this.heal.start)/1e3,this.dom.healFill.style.width=Math.min(100,this.heal.t/Lm*100)+"%",this.heal.t>=Lm&&(this.room.send("heal:finish"),this.heal=null,this.dom.healBar.classList.add("hidden")))),this.reloadT>0&&performance.now()>=this.reloadEnd&&(this.reloadT=0,this.mag=rs.mag,this.renderHotbar()),h?this.drainStamina(ss.sprint*e):this.regenStamina(e);let _=this.onGround,y=this.vel.y;if(this.vel.y-=Pm*e,this.moveAndCollide(e),!_&&this.onGround){let L=Bt((-y-3)/12,0,1);y<-3&&(le.play("land",{mat:this.groundMat,k:L}),this.me.land(L),this.dip-=.05+L*.25,this.addTrauma(L*.35)),this.stepDist=0}this.onGround?this.airTime=0:this.airTime+=e,this.ledge=!this.onGround&&a&&!this.crouching&&this.stun<=0?this.findLedge(o):null;let m=Math.hypot(this.vel.x,this.vel.z);this.faceT=Math.max(0,this.faceT-e),this.aiming||this.punchCd>.2||this.faceT>0||this.heal?this.facing=this.yaw:a&&m>.5&&this.stun<=0&&(this.facing=Math.atan2(this.vel.x,this.vel.z));let w=this.facing-this.me.root.rotation.y;w=Math.atan2(Math.sin(w),Math.cos(w));let A=w*Math.min(1,e*(this.aiming?30:14));if(this.me.root.rotation.y+=A,this.me.setLean(h?.16:m>3?.06:0,Bt(-A/Math.max(e,.001)*.03,-.18,.18)*(m/Oo.sprint)),this.me.setAimPitch(this.aiming||this.faceT>0?this.pitch:this.pitch*.4),this.me.setAiming((this.aiming||this.faceT>0)&&this.slot==="pistol"),this.onGround&&m>1){this.stepDist+=m*e;let L=h?2.4:this.crouching?1.1:this.aiming?1.3:1.9;this.stepDist>L&&(this.stepDist=0,this.slide||le.play("step",{mat:this.groundMat,run:h||m>4.5,crouch:this.crouching,vol:this.aiming?.6:1}))}let M="idle";!this.onGround&&this.airTime>.12?M=this.vel.y>0?"jump":"fall":this.me.emoting?M="emote":this.slide?M="slide":this.heal?M="heal":this.crouching?M=m>.4?"crouchwalk":"crouch":m>.4?M=this.aiming?"aim":h?"sprint":m<3.5?"walk":"run":this.aiming&&(M="aim"),this.anim=M,M!=="emote"&&this.me.setState(M)}drainStamina(e){this.stamina=Math.max(0,this.stamina-e),this.staminaIdle=0,this.stamina<=0&&(this.exhausted=!0)}regenStamina(e){this.staminaIdle+=e,this.staminaIdle>ss.delay&&(this.stamina=Math.min(ss.max,this.stamina+ss.regen*e)),this.exhausted&&this.stamina>=ss.recover&&(this.exhausted=!1)}moveAndCollide(e){let t=this.pos,n=this.colliders(),i=this.crouching?gd:md,r=t.y;t.x+=this.vel.x*e,t.z+=this.vel.z*e;for(let c=0;c<2;c++)for(let l of n){if(l.disabled||l.max.y<=t.y+Br||l.min.y>=t.y+i)continue;let h=Bt(t.x,l.min.x,l.max.x),u=Bt(t.z,l.min.z,l.max.z),d=t.x-h,f=t.z-u,g=d*d+f*f;if(g>=dn*dn)continue;let _,y,m;if(g>1e-8){let A=Math.sqrt(g);_=d/A,y=f/A,m=dn-A}else{let A=[[t.x-l.min.x,-1,0],[l.max.x-t.x,1,0],[t.z-l.min.z,0,-1],[l.max.z-t.z,0,1]].sort((M,L)=>M[0]-L[0])[0];_=A[1],y=A[2],m=A[0]+dn}t.x+=_*m,t.z+=y*m;let w=this.vel.x*_+this.vel.z*y;w<0&&(this.vel.x-=w*_,this.vel.z-=w*y)}t.y+=this.vel.y*e;let o=0,a="asphalt";for(let c of n){if(c.disabled)continue;let l=Bt(t.x,c.min.x,c.max.x),h=Bt(t.z,c.min.z,c.max.z);(t.x-l)**2+(t.z-h)**2>=(dn*.9)**2||(c.max.y<=r+Br+.01&&c.max.y>o?(o=c.max.y,a=c.mat):this.vel.y>0&&c.min.y>=r+i-.05&&t.y+i>c.min.y&&(t.y=c.min.y-i,this.vel.y=0))}t.y<=o||this.onGround&&this.vel.y<=0&&t.y-o<.25?(t.y=o,this.vel.y<0&&(this.vel.y=0),this.onGround=!0,this.groundMat=a):this.onGround=!1}updateRemotes(e){let t=1-Math.exp(-e*14);for(let n of this.remotes.values()){let i=n.char.root;if(!this.ragdolls.has(n.char)){i.position.distanceToSquared(n.target)>100?i.position.copy(n.target):i.position.lerp(n.target,t);let h=n.ry-i.rotation.y;h=Math.atan2(Math.sin(h),Math.cos(h)),i.rotation.y+=h*t}let r=Math.hypot(i.position.x-n.last.x,i.position.z-n.last.z);n.last.copy(i.position),n.char.update(e,r/Math.max(e,.001));let o=n.state.anim;if(!n.state.dead&&["walk","run","sprint","aim","crouchwalk"].includes(o)){n.stepDist+=r;let h=o==="sprint"?2.4:o==="crouchwalk"?1.1:1.9;if(n.stepDist>h){n.stepDist=0;let u=this.spatial(i.position);le.play("step",{...u,vol:u.vol*.75,mat:this.groundAt(i.position).mat,run:o==="sprint"||o==="run",crouch:o==="crouchwalk"})}}let a=i.position.clone();a.y+=o==="crouch"||o==="crouchwalk"?1.6:2.05;let c=a.distanceTo(this.camera.position);a.project(this.camera);let l=a.z<1&&c<45&&!n.state.dead;n.tag.style.display=l?"":"none",l&&(n.tag.style.left=`${(a.x*.5+.5)*innerWidth}px`,n.tag.style.top=`${(-a.y*.5+.5)*innerHeight}px`,n.tag.style.opacity=String(Math.max(.35,1-c/45)))}}updateCamera(e){let t=this.camera,n=this.ragdolls.get(this.me),i=this.anim==="sprint",r=Math.hypot(this.vel.x,this.vel.z),o=n?4.2:this.aiming?1.5:this.crouching?2.8:3.3,a=n?0:this.aiming?.62:.55,c=this.aiming?Oe.fov*(this.slot==="pistol"?.55:.62):Oe.fov+(i?8:this.slide?12:0);this.fov+=(c-this.fov)*Math.min(1,e*10),Math.abs(t.fov-this.fov)>.01&&(t.fov=this.fov,t.updateProjectionMatrix());let l=this.slide?.85:this.crouching?1.08:1.55,h=n?n.c.clone().add(new C(0,.4,0)):new C(this.pos.x,this.pos.y+l,this.pos.z),u=this.camPivot,d=Math.min(1,e*(n?8:30));u.x+=(h.x-u.x)*d,u.z+=(h.z-u.z)*d,u.y+=(h.y-u.y)*Math.min(1,e*(n?8:18));let f=0,g=0,_=0;if(this.onGround&&r>1&&!n){this.bobPhase+=e*r*1.65;let J=i?1:this.crouching?.35:.55;f=Math.abs(Math.sin(this.bobPhase))*.045*J,g=Math.sin(this.bobPhase)*.03*J,_=Math.sin(this.bobPhase)*.012*J}i&&(this.trauma=Math.max(this.trauma,.12)),this.dip+=(0-this.dip)*Math.min(1,e*7),this.kick.pitch*=Math.pow(.002,e),this.kick.roll*=Math.pow(.004,e),this.trauma=Math.max(0,this.trauma-e*1.1),this.shakeT+=e;let y=this.trauma*this.trauma*(Oe.cameraShake/100),m=this.shakeT,w=(J,Z)=>Math.sin(m*J)*.6+Math.sin(m*Z+1.3)*.4,A=y*.05*w(37,61),M=y*.05*w(41,53),L=y*.07*w(29,47),P=this.pitch+this.kick.pitch+A,D=this.yaw+M,B=Math.cos(P),R=new C(Math.sin(D)*B,Math.sin(P),Math.cos(D)*B),T=new C(-Math.cos(D),0,Math.sin(D)),F=u.clone().addScaledVector(T,a+g);F.y+=f+this.dip;let $=o;this.ray.set(F,R.clone().negate()),this.ray.far=o+.3;let W=this.ray.intersectObjects(this.world.solids,!1)[0];W&&($=Math.max(.3,W.distance-.3)),this.camDist+=($-this.camDist)*Math.min(1,e*($<this.camDist?30:8)),t.position.copy(F).addScaledVector(R,-this.camDist),t.position.y<.2&&(t.position.y=.2),t.rotation.set(P,D+Math.PI,this.kick.roll+L+_,"YXZ");let X=this.world.sun;X.target.position.set(u.x,0,u.z),X.position.copy(X.target.position).add(this.world.sunOffset)}updateHud(e){this.dom.st.style.width=this.stamina+"%",this.dom.stWrap.classList.toggle("exhausted",this.exhausted),this.dom.cross.classList.toggle("aim",this.aiming);let t=this.ledge,n=this.dom.prompt;if(t&&!this.climb&&!this.mantle&&!this.dead){n.classList.remove("hidden"),n.classList.toggle("tired",!t.ok);let a=t.vault?"Enjamber":t.h<=Fo?"Monter":"Escalader",c=`<kbd>${wr(Oe.binds.jump)}</kbd> ${a}`;n.innerHTML!==c&&(n.innerHTML=c)}else n.classList.add("hidden");let i=!this.dead&&this.hp<=35;i&&(this.heartT-=e,this.heartT<=0&&(this.heartT=.55+this.hp/60,le.play("heartbeat",{vol:.8})));let r=this.dead?.25:i?.45+this.hp/70:1,o=r<.99?`saturate(${r.toFixed(2)})`:"";this.dom.canvas.style.filter!==o&&(this.dom.canvas.style.filter=o)}renderHints(){let e=Oe.binds,t=(n,...i)=>`<div>${i.map(r=>`<kbd>${wr(r)}</kbd>`).join("")}<span>${n}</span></div>`;this.dom.hints.innerHTML='<div class="hints-title">COMMANDES</div>'+t("Se d\xE9placer",e.forward,e.left,e.back,e.right)+t("Sprint",e.sprint)+t("Sauter (en l'air contre un rebord : escalader)",e.jump)+t("S'accroupir (en sprint : glissade)",e.crouch)+t("Viser",e.aim)+t("Frapper / tirer / utiliser",e.attack)+t("Inventaire",e.slot1,e.slot2,e.slot3)+t("Recharger",e.reload)+t("Bandage direct",e.heal)+t("Emotes",e.emote)+t("Plein \xE9cran","F11")}sendState(e){this.sendT=0,!(this.dead&&!e)&&this.room.send("state",{x:+this.pos.x.toFixed(3),y:+this.pos.y.toFixed(3),z:+this.pos.z.toFixed(3),ry:+this.me.root.rotation.y.toFixed(3),pitch:+this.pitch.toFixed(2),anim:this.anim})}render(){this.renderer.render(this.scene,this.camera)}dispose(){for(let[e,t]of Object.entries(this.handlers))window.removeEventListener(e,t);for(let e of this.remotes.values())e.char.dispose(),e.tag.remove();this.remotes.clear(),this.ragdolls.clear(),this.me.dispose(),this.fx.clear();for(let e of this.pickups.values())e.removeFromParent();this.pickups.clear(),this.dom.healBar.classList.add("hidden"),this.dom.feed.innerHTML="",this.dom.death.classList.add("hidden"),this.dom.prompt.classList.add("hidden"),this.dom.canvas.style.filter="",this.dom.vignette.style.opacity="0",clearTimeout(this.lagTimer),this.closeWheel(!1)}};function sS(s,e,t,n){let i=n==="crouch"||n==="crouchwalk",r=n==="slide",o=r?.8:i?1:1.45,a=r?.9:i?1.17:1.63,c=null,l=s.x-t.x,h=s.z-t.z,u=e.x*e.x+e.z*e.z;if(u>1e-9){let w=l*e.x+h*e.z,A=l*l+h*h-.36*.36,M=w*w-u*A;if(M>=0){let L=(-w-Math.sqrt(M))/u,P=s.y+e.y*L;L>0&&P>=t.y&&P<=t.y+o&&(c=L)}}let d=s.x-t.x,f=s.y-(t.y+a),g=s.z-t.z,_=d*e.x+f*e.y+g*e.z,y=d*d+f*f+g*g-.22*.22,m=_*_-y;if(m>=0){let w=-_-Math.sqrt(m);w>0&&(c==null||w<c)&&(c=w)}return c}var Hn=s=>document.getElementById(s),Nc=s=>String(s).replace(/[&<>"']/g,e=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[e]);function _n(s,e="info",{actions:t=[],timeout:n=4e3,sound:i}={}){let r=document.createElement("div");r.className=`toast ${e}`;let o=document.createElement("span");o.textContent=s,r.appendChild(o);for(let a of t){let c=document.createElement("button");c.className=`mini ${a.cls||""}`,c.textContent=a.label,c.onclick=()=>{le.play("click"),a.onClick(),r.remove()},r.appendChild(c)}return Hn("toasts").appendChild(r),le.play(i||(e==="error"?"error":"notify"),{vol:e==="error"?1:.6}),setTimeout(()=>r.remove(),n),r}var ti=null;function Uc(s){Hn("settings").classList.remove("hidden"),Bo(),le.play("open"),s&&Hn("settings").querySelector(`[data-stab="${s}"]`)?.click()}function Dc(){ko(),Hn("settings").classList.add("hidden"),le.play("close")}var Ps=()=>!Hn("settings").classList.contains("hidden");function Is(s,e,t,n,i=""){return`<div class="set-row"><label>${e}</label><div class="ctrl"><input type="range" min="${t}" max="${n}" value="${Oe[s]}" data-key="${s}"><span class="val">${Oe[s]}${i}</span></div></div>`}function Bo(){Hn("stab-graphics").innerHTML=`<div class="set-row"><label>Qualit\xE9 graphique</label><div class="seg" data-key="quality">${Object.entries(Ts).map(([s,e])=>`<button data-v="${s}" class="${Oe.quality===s?"on":""}">${e.label}</button>`).join("")}</div></div><div class="set-row"><label>Limite de FPS</label><div class="seg" data-key="fpsCap">${Lp.map(s=>`<button data-v="${s}" class="${Oe.fpsCap===s?"on":""}">${s||"\u221E"}</button>`).join("")}</div></div><div class="set-row"><label>Synchro verticale (VSync)${Bn?"":'<span class="note">version PC uniquement</span>'}</label>${Bn?`<button class="toggle ${Oe.vsync?"on":""}" data-key="vsync"></button>`:'<span class="muted">Impos\xE9e par le navigateur</span>'}</div>`+Is("renderScale","R\xE9solution de rendu",50,100,"%")+Is("fov","Champ de vision",60,100,"\xB0")+Is("sensitivity","Sensibilit\xE9 de la souris",1,100)+`<div class="set-row"><label>Plein \xE9cran <span class="muted">(F11)</span></label><button class="toggle ${Oe.fullscreen?"on":""}" data-key="fullscreen"></button></div>`+Is("cameraShake","Effets de cam\xE9ra (secousses)",0,100,"%")+`<div class="set-row"><label>Afficher les FPS</label><button class="toggle ${Oe.showFps?"on":""}" data-key="showFps"></button></div><div class="set-row"><label>Afficher le ping</label><button class="toggle ${Oe.showPing?"on":""}" data-key="showPing"></button></div><div class="set-row"><label>Afficher le frame time</label><button class="toggle ${Oe.showFrameTime?"on":""}" data-key="showFrameTime"></button></div>`,Hn("stab-audio").innerHTML=Is("volMaster","Volume g\xE9n\xE9ral",0,100,"%")+Is("volSfx","Effets sonores",0,100,"%")+Is("volMusic","Musique",0,100,"%"),Hn("stab-controls").innerHTML=Pp.map(([s,e])=>`<div class="set-row"><label>${e}</label><button class="keybind" data-bind="${s}">${Nc(wr(Oe.binds[s]))}</button></div>`).join("")+'<div class="set-row"><label>Menu</label><span class="muted">\xC9chap (fixe)</span></div><div class="set-foot"><button class="btn small" id="resetBinds">R\xE9initialiser les touches</button></div>'}function ko(){ti&&(window.removeEventListener("keydown",ti.key,!0),window.removeEventListener("mousedown",ti.mouse,!0),ti.btn.classList.remove("listening"),ti=null,Bo())}function rS(s){ko();let e=s.dataset.bind;s.classList.add("listening"),s.textContent="Appuie sur une touche\u2026";let t=n=>{for(let[i,r]of Object.entries(Oe.binds))r===n&&i!==e&&(Oe.binds[i]=Oe.binds[e]);Oe.binds[e]=n,Ti("binds"),le.play("click"),ko()};ti={btn:s,key:n=>{if(n.preventDefault(),n.stopPropagation(),n.code==="Escape")return ko();t(n.code)},mouse:n=>{n.target===s&&n.button===0||(n.preventDefault(),n.stopPropagation(),t("Mouse"+n.button))}},setTimeout(()=>{ti&&(window.addEventListener("keydown",ti.key,!0),window.addEventListener("mousedown",ti.mouse,!0))},0)}function Dm(){let s=Hn("settings");s.addEventListener("input",e=>{let t=e.target.dataset.key;t&&(Oe[t]=Number(e.target.value),e.target.nextElementSibling.textContent=e.target.value+(t==="fov"?"\xB0":t==="sensitivity"?"":"%"),Ti(t))}),s.addEventListener("click",e=>{let t=e.target.closest("button");if(t){if(t.classList.contains("stab")){s.querySelectorAll(".stab").forEach(n=>n.classList.toggle("active",n===t)),s.querySelectorAll(".stab-view").forEach(n=>n.classList.toggle("hidden",n.id!=="stab-"+t.dataset.stab)),ko(),le.play("click");return}if(t.parentElement?.classList.contains("seg")){let n=t.parentElement.dataset.key;Oe[n]=n==="fpsCap"?Number(t.dataset.v):t.dataset.v,Ti(t.parentElement.dataset.key),Bo(),le.play("click");return}if(t.classList.contains("toggle")){Oe[t.dataset.key]=!Oe[t.dataset.key],Ti(t.dataset.key),Bo(),le.play("click");return}if(t.classList.contains("keybind")){rS(t),le.play("click");return}if(t.id==="resetBinds"){Oe.binds={...dc},Ti("binds"),Bo(),le.play("back");return}t.id==="settingsClose"&&Dc()}}),s.addEventListener("mousedown",e=>{e.target===s&&Dc()})}var Nm=()=>!!ti;function Um(s,{party:e,onAction:t}){let n=Hn("friendList");n.innerHTML="";let i=new Set((e?.members||[]).map(c=>c.id)),r=(c,l,h)=>{if(!l.length)return;let u=document.createElement("div");u.className="fl-title",u.textContent=`${c} (${l.length})`,n.appendChild(u);for(let d of l)n.appendChild(h(d))},o=(c,l,h,u)=>{let d=document.createElement("div");d.className="friend",d.innerHTML=`<span class="dot ${h}"></span><div class="finfo"><span class="fname">${Nc(c.name)}</span><div class="fstatus">${l}</div></div><div class="factions"></div>`;let f=d.querySelector(".factions");for(let[g,_,y,m]of u){let w=document.createElement("button");w.className=`mini ${_}`,w.textContent=g,m&&(w.title=m),w.onclick=()=>{le.play("click"),t(y,c)},f.appendChild(w)}return d};r("DEMANDES RE\xC7UES",s.incoming,c=>o(c,"Veut devenir ton ami","",[["Accepter","ok","accept"],["Refuser","danger","decline"]]));let a=[...s.friends].sort((c,l)=>l.online-c.online||c.name.localeCompare(l.name));if(r("AMIS",a,c=>{let l=[],h=i.has(c.id);c.online&&!h&&l.push(["Inviter","accent","invite","L'inviter dans ton salon"]),c.online&&!h&&c.partyPublic&&l.push(["Rejoindre","ok","join","Son salon est public"]),l.push(["\u2715","","remove","Retirer de mes amis"]);let u=c.online?c.status==="playground"?"En Playground":"Dans le lobby":"Hors ligne";return h?u+=" \xB7 dans ton salon":c.online&&c.partySize>1&&(u+=` \xB7 salon ${c.partyPublic?"public":"priv\xE9"} (${c.partySize})`),o(c,u,c.online?c.status==="playground"?"playground":"online":"",l)}),r("DEMANDES ENVOY\xC9ES",s.outgoing,c=>o(c,"En attente\u2026","",[["Annuler","","decline"]])),!s.incoming.length&&!s.friends.length&&!s.outgoing.length){let c=document.createElement("div");c.className="empty",c.textContent="Aucun ami pour l'instant. Ajoute quelqu'un avec son pseudo.",n.appendChild(c)}}function xd(s,e,t,n){if(s.innerHTML="",!e)return;let i=e.leader===t;for(let r of e.members){let o=document.createElement("div");o.className="pm";let a=r.status==="playground"?"En jeu":"Lobby";if(o.innerHTML=`<span class="dot ${r.status==="playground"?"playground":"online"}"></span><span class="pm-name">${Nc(r.name)}${r.id===t?" <span class='muted'>(toi)</span>":""}</span>${r.leader?'<span class="crown" title="Chef du salon">\u265B</span>':""}<span class="pm-status">${a}</span>`,i&&r.id!==t){let c=document.createElement("button");c.className="mini danger",c.textContent="Exclure",c.onclick=()=>{le.play("click"),n(r)},o.appendChild(c)}s.appendChild(o)}}function Om(s,e){let t=Hn("publicList");if(t.innerHTML="",!s.length){t.innerHTML=`<div class="empty">Aucun salon public pour l'instant.</div>`;return}for(let n of s){let i=document.createElement("div");i.className="pub",i.innerHTML=`<span class="dot ${n.inGame?"playground":"online"}"></span><span class="pub-name">Salon de <b>${Nc(n.leader)}</b> \xB7 ${n.size} joueur${n.size>1?"s":""}${n.inGame?" \xB7 en jeu":""}</span>`;let r=document.createElement("button");r.className="mini ok",r.textContent="Rejoindre",r.onclick=()=>{le.play("click"),e(n)},i.appendChild(r),t.appendChild(i)}}var ke=s=>document.getElementById(s),Ut=(s,e=!0)=>ke(s).classList.toggle("hidden",!e),Hr=ke("scene"),Ii=new Fa({canvas:Hr,antialias:!!(Ts[Oe.quality]||Ts.high).aa,powerPreference:"high-performance",stencil:!1});Ii.outputColorSpace=At;Ii.toneMapping=qh;Ii.toneMappingExposure=1;Ii.shadowMap.enabled=!0;Ii.shadowMap.type=Xh;var Vn=new zt(Oe.fov,innerWidth/innerHeight,.05,500);function kc(){let s=Ts[Oe.quality]||Ts.high;Ii.setPixelRatio(Math.min(devicePixelRatio,s.pixelRatio)*Oe.renderScale/100),Ii.setSize(innerWidth,innerHeight,!1),Vn.aspect=innerWidth/innerHeight,Vn.updateProjectionMatrix();let e=t=>{t&&(t.castShadow=s.shadows>0,s.shadows&&t.shadow.mapSize.x!==s.shadows&&(t.shadow.mapSize.set(s.shadows,s.shadows),t.shadow.map?.dispose(),t.shadow.map=null))};e(Gn?.world.sun),e(as?.key),Ut("perf",Oe.showFps||Oe.showPing||Oe.showFrameTime)}addEventListener("resize",kc);fc(s=>{if(s!=="fullscreenSync"){if(s==="vsync"&&Bn){let e=window.__TAURI__?.core?.invoke;e?.("set_vsync",{on:Oe.vsync}).then(()=>_n("VSync modifi\xE9e : red\xE9marre le jeu pour l'appliquer.","info",{timeout:1e4,actions:[{label:"Red\xE9marrer",cls:"accent",onClick:()=>e("restart_app")}]})).catch(t=>_n("VSync : "+t,"error"))}s==="fullscreen"&&lu(Oe.fullscreen),kc(),s==="binds"&&Gn?.renderHints()}});addEventListener("keydown",s=>{s.code==="F11"&&(s.preventDefault(),Oe.fullscreen=!Oe.fullscreen,Ti("fullscreen"))},!0);document.addEventListener("fullscreenchange",()=>{if(Bn)return;let s=!!document.fullscreenElement;s&&navigator.keyboard?.lock?.(["Escape","ControlLeft","KeyW"]).catch(()=>{}),s!==Oe.fullscreen&&(Oe.fullscreen=s,Ti("fullscreenSync"))});Bn&&(addEventListener("contextmenu",s=>s.preventDefault()),addEventListener("keydown",s=>{(s.code==="F5"||(s.ctrlKey||s.metaKey)&&["KeyR","KeyF","KeyP","KeyG","KeyU","KeyJ","KeyW"].includes(s.code))&&s.preventDefault()},!0));var Dt="splash",Gn=null,as=null,ni=null,Vo={friends:[],incoming:[],outgoing:[]},Gt=null,oS=[],Vr=!1,Bm="playground";(async()=>(Dm(),ke("splashStatus").textContent="Chargement du personnage\u2026",await Promise.all([Am(),Em(s=>{ke("splashBar").style.width=Math.round(s*100)+"%"})]),ke("splashBar").style.width="100%",as=Im(),ni=new ns,ni.root.rotation.y=-.35,as.scene.add(ni.root),kc(),ke("splashStatus").textContent="Pr\xEAt",Ut("splashBtn"),requestAnimationFrame(Xm)))();ke("splashBtn").onclick=()=>{Oe.fullscreen&&lu(!0),le.init(),le.play("play"),le.startMusic(),Ut("splash",!1),Qe.savedName?zc(Qe.savedName):km()};function km(s=""){Dt="login",Ut("login"),ke("loginError").textContent=s,ke("loginName").value=Qe.savedName||"",setTimeout(()=>ke("loginName").focus(),50)}ke("loginForm").onsubmit=s=>{s.preventDefault();let e=ke("loginName").value.trim();if(!/^[\p{L}\p{N}_-]{3,16}$/u.test(e)){ke("loginError").textContent="3 \xE0 16 caract\xE8res : lettres, chiffres, _ et -",le.play("error");return}le.play("click"),Ut("login",!1),zc(e)};var zo=0;async function zc(s){zo||Ci("Connexion au serveur\u2026");try{let e=await Qe.connectSocial(s);e.onMessage("me",t=>{ke("meName").textContent=t.name,ke("myHandle").textContent=t.name,ke("renameInput").value=t.name,ni?.setSkin(Gr||t.skin),Hc()}),e.onMessage("pong",$m),e.onMessage("friends",t=>{Vo=t,Bc()}),e.onMessage("party",t=>{Gt=t,wd(),Bc(),zm()}),e.onMessage("parties",t=>{oS=t,Om(t,n=>Qe.social?.send("party:join",n.id))}),e.onMessage("toast",t=>_n(t.text,t.type)),e.onMessage("partyInvite",t=>_n(`${t.from} t'invite dans son salon${t.inGame?" (en jeu)":""}`,"invite",{timeout:2e4,actions:[{label:"Rejoindre",cls:"ok",onClick:()=>Qe.social?.send("party:accept",t.partyId)}]})),e.onMessage("party:goto",({roomId:t,by:n})=>{Qe.game?.roomId!==t&&(_n(`${n||"Le chef"} lance la partie\u2026`,"info",{timeout:2500}),Gm(t))}),e.onLeave(t=>{if(t===4001){_n("Ton compte s'est connect\xE9 ailleurs.","error");return}t!==1e3&&Dt!=="quit"&&(_n("Connexion perdue, reconnexion\u2026","error"),setTimeout(()=>aS(),3e3))}),zo=0,Ci(!1),Dt==="game"?Qe.setStatus("playground",Qe.game?.roomId):Sd()}catch(e){Ci(!1);let t=String(e?.message||e);/pseudo/i.test(t)?km(t):(console.error("Connexion \xE9chou\xE9e :",e),zo++,Ci(zo<3?"R\xE9veil du serveur\u2026 (jusqu'\xE0 1 minute)":`Le serveur ne r\xE9pond pas encore\u2026 essai ${zo}
(${t.slice(0,80)})`),setTimeout(()=>zc(s),4e3))}}async function aS(){try{await zc(Qe.me?.name||Qe.savedName)}catch{}}function Ci(s){Ut("loading",!!s),s&&(ke("loadingText").textContent=s)}function Sd(){Dt="lobby",Ut("lobby"),Ut("hud",!1),document.body.classList.remove("menu-open"),le.stopAmbience(),le.startMusic(),Qe.setStatus("lobby"),Hc(),wd(),Ed(),zm()}document.querySelectorAll(".tab").forEach(s=>s.onclick=()=>{document.querySelectorAll(".tab").forEach(e=>e.classList.toggle("active",e===s)),Ut("tab-play",s.dataset.tab==="play"),Ut("tab-skins",s.dataset.tab==="skins"),Ut("partyPanel",s.dataset.tab==="play"),le.play("click"),s.dataset.tab!=="skins"&&(Gr=null,ni?.setSkin(Qe.me?.skin||"default"),Hc())});ke("playerChip").onclick=()=>{le.play("click"),Uc("account")};ke("renameForm").onsubmit=s=>{s.preventDefault();let e=ke("renameInput").value.trim();if(!/^[\p{L}\p{N}_-]{3,16}$/u.test(e)){_n("3 \xE0 16 caract\xE8res : lettres, chiffres, _ et -","error");return}e!==Qe.me?.name&&(Qe.social?.send("rename",e),le.play("click"))};ke("renameInput").addEventListener("keydown",s=>{s.code!=="Escape"&&s.stopPropagation()});document.querySelectorAll(".mode-card").forEach(s=>s.onclick=()=>{s.disabled||(document.querySelectorAll(".mode-card").forEach(e=>e.classList.toggle("selected",e===s)),Bm=s.dataset.mode,le.play("click"))});ke("playBtn").onclick=async()=>{if(Bm!=="playground"||!Gt)return;if(!(Gt.leader===Qe.me?.id)){Gt.roomId?(le.play("play"),Gm(Gt.roomId)):le.play("error");return}le.play("play"),Ci("Cr\xE9ation du Playground\u2026");try{let e=await Qe.createPlayground(Gt.privacy);Vm(e),Qe.social?.send("party:start",{roomId:e.roomId})}catch(e){Ci(!1),_n("Impossible de cr\xE9er la partie : "+(e?.message||e),"error")}};ke("friendsBtn").onclick=()=>{le.play("click"),Ls("friends")};ke("settingsBtn").onclick=()=>{le.play("click"),Uc()};ke("partyInviteBtn").onclick=()=>{le.play("click"),Ls("friends")};ke("partyLeaveBtn").onclick=()=>{le.play("back"),Qe.social?.send("party:leave")};ke("pubRefresh").onclick=()=>{le.play("click"),Ed()};for(let s of["privacySeg","privacySeg2"])ke(s).addEventListener("click",e=>{let t=e.target.closest("button")?.dataset.v;!t||!Gt||Gt.leader!==Qe.me?.id||(le.play("click"),Qe.social?.send("party:privacy",t))});document.addEventListener("mouseover",s=>{let e=s.target.closest?.("button:not(:disabled)");e&&!e.contains(s.relatedTarget)&&le.play("hover")});function Ed(){Dt==="lobby"&&Qe.social?.send("parties:list")}setInterval(Ed,6e3);function wd(){if(!Gt)return;let s=Qe.me?.id,e=Gt.leader===s,t=i=>Qe.social?.send("party:kick",i.id);xd(ke("partyMembers"),Gt,s,t),xd(ke("partyMembers2"),Gt,s,t);for(let i of["privacySeg","privacySeg2"])ke(i).querySelectorAll("button").forEach(r=>{r.classList.toggle("on",r.dataset.v===Gt.privacy),r.disabled=!e});Ut("partyLeaveBtn",Gt.members.length>1);let n=ke("playBtn");n.classList.toggle("waiting",!e&&!Gt.roomId),n.textContent=e?"JOUER":Gt.roomId?"REJOINDRE LA PARTIE":"EN ATTENTE DU CHEF"}var Gr=null,cS='<svg class="lock" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 0 1 6 0v3z"/></svg>',lS=s=>"#"+s.toString(16).padStart(6,"0");function Hc(){let s=ke("skinGrid");s.innerHTML="";let e=Qe.me?.skins||["default"],t=Qe.me?.skin||"default",n=Gr||t;for(let a of No){let c=!e.includes(a.id),l=document.createElement("button");l.className=`skin ${c?"locked":""} ${a.id===t?"equipped":""} ${a.id===n?"previewing":""}`,l.innerHTML=`<div class="art">${wm(lS(a.color===16777215?9146236:a.color))}</div>${c?cS:""}<div class="skin-name">${a.name}</div><div class="skin-state">${a.id===t?"\xC9QUIP\xC9":c?"VERROUILL\xC9":"D\xC9BLOQU\xC9"}</div><div class="rar" style="background:${a.rar}"></div>`,l.onclick=()=>{le.play("click"),Gr=a.id,ni?.setSkin(a.id),ni?.playEmote("victory"),Hc()},s.appendChild(l)}let i=No.find(a=>a.id===n)||No[0],r=!e.includes(i.id);ke("skinDetailName").textContent=i.name,ke("skinDetailState").textContent=i.id===t?"\xC9quip\xE9":r?"Verrouill\xE9 \u2014 aper\xE7u seulement":"D\xE9bloqu\xE9";let o=ke("skinSelectBtn");o.disabled=r||i.id===t,o.textContent=i.id===t?"\xC9QUIP\xC9":r?"\u{1F512} VERROUILL\xC9":"S\xC9LECTIONNER"}ke("skinSelectBtn").onclick=()=>{Gr&&(Qe.social?.send("skin:select",Gr),le.play("click"))};var zr=new Map,Fm=[[-1.9,-.5,.35],[1.9,-.5,-.35],[-3.4,-1.3,.5]];function zm(){if(!as)return;let s=(Gt?.members||[]).filter(e=>e.id!==Qe.me?.id).slice(0,Fm.length);for(let[e,t]of zr)s.some(n=>n.id===e)||(t.char.dispose(),t.label.remove(),zr.delete(e));s.forEach((e,t)=>{let n=zr.get(e.id);n||(n={char:new ns(e.skin),label:document.createElement("div")},n.label.className="lobby-name",ke("lobbyNames").appendChild(n.label),as.scene.add(n.char.root),zr.set(e.id,n),n.char.playEmote("wave")),n.char.skin!==e.skin&&n.char.setSkin(e.skin);let[i,r,o]=Fm[t];n.char.root.position.set(i,0,r),n.char.root.rotation.y=o,n.label.innerHTML=`${e.leader?'<span class="crown">\u265B</span> ':""}${e.name.replace(/[<>&]/g,"")}`})}function Hm(){let s=new C;for(let e of zr.values())s.copy(e.char.root.position),s.y+=2.05,s.project(Vn),e.label.style.display=Dt==="lobby"&&s.z<1?"":"none",e.label.style.left=`${(s.x*.5+.5)*innerWidth}px`,e.label.style.top=`${(-s.y*.5+.5)*innerHeight}px`}function Vm(s){Ci(!1),Vr=!1,Dt="game",Ut("lobby",!1),Ut("hud"),Wo(!0),Hm(),le.stopMusic(),le.startAmbience(),le.play("spawn"),Gn=new Lc({renderer:Ii,camera:Vn,room:s,mySessionId:s.sessionId}),s.onMessage("pong",$m),kc(),Qe.setStatus("playground",s.roomId),s.onLeave(e=>{Vr||Dt!=="game"||(_n(e===4001?"Tu as rejoint cette partie ailleurs.":"D\xE9connect\xE9 de la partie.","error"),Wm())}),Bc(),Vc(),si()}async function Gm(s){if(Qe.game?.roomId!==s){Ci("Connexion \xE0 la partie\u2026"),Gn&&(Vr=!0,await Qe.leaveGame(),Td());try{Vm(await Qe.joinPlayground(s))}catch(e){Ci(!1);let t=String(e?.message||"");_n(/privée/i.test(t)?"Partie priv\xE9e : il te faut une invitation.":"Partie introuvable ou pleine.","error"),Dt!=="lobby"&&Sd()}}}function Td(){Gn?.dispose(),Gn=null,document.pointerLockElement&&document.exitPointerLock()}function Wm(){Td(),Wo(!0),Sd()}async function hS(){Vr=!0,le.play("back"),await Qe.leaveGame(),Wm()}var Ad=new URLSearchParams(location.search).has("debug");Ad&&(window.__dbg={get game(){return Gn},net:Qe,get party(){return Gt}});var ii=()=>!ke("escPanel").classList.contains("hidden"),Wr=()=>document.pointerLockElement===Hr||Ad&&Dt==="game"&&!ii();function Vc(){if(!(Dt!=="game"||Wr()||ii()||Ps()))try{Hr.requestPointerLock({unadjustedMovement:!0})?.catch?.(()=>{try{Hr.requestPointerLock()?.catch?.(()=>{})}catch{}})}catch{try{Hr.requestPointerLock()}catch{}}}function si(){let s=Dt==="game"&&!ii()&&!Ps()&&(Ad||document.hasFocus());Gn?.setInput(s,s&&Wr()),Ut("lockHint",s&&!Wr()),document.body.classList.toggle("menu-open",Dt==="game"&&ii())}document.addEventListener("pointerlockchange",()=>{Dt==="game"&&!Wr()&&!Vr&&!ii()&&!Ps()&&setTimeout(()=>{Dt==="game"&&!Wr()&&document.hasFocus()&&!ii()&&!Ps()&&Ls(),si()},120),si()});addEventListener("focus",()=>{si()});addEventListener("blur",()=>si());document.addEventListener("mousedown",s=>{Dt!=="game"||Wr()||ii()||Ps()||(s.target===Hr||ke("hud").contains(s.target))&&Vc()});function Ls(s="main"){let e=Dt==="game";if(Dt!=="game"&&Dt!=="lobby")return;let t=ii();Ut("escPanel"),document.querySelectorAll("#escPanel [data-only=game]").forEach(n=>n.classList.toggle("hidden",!e)),ke("escContext").textContent=e?"En partie \xB7 Playground":"Lobby",Ut("escMain",s==="main"),Ut("escFriends",s==="friends"),s==="friends"&&(Bc(),wd()),t||le.play("open"),document.pointerLockElement&&document.exitPointerLock(),si()}function Wo(s){ii()&&(Ut("escPanel",!1),s||le.play("close"),si())}function uS(){Wo(),Vc()}ke("escPanel").addEventListener("click",s=>{let e=s.target.closest("[data-act]")?.dataset.act;if(e)switch(le.play("click"),e){case"resume":uS();break;case"friends":Ls("friends");break;case"back":Ls("main");break;case"settings":Uc(),si();break;case"leave":hS();break;case"quit":dS();break}});var bd=!1;document.addEventListener("keydown",s=>{if(!(s.code!=="Escape"||Nm()||s.repeat)){if(s.preventDefault(),Ps()){Dc(),si();return}if(!(Dt!=="game"&&Dt!=="lobby"))if(ii()){if(!ke("escFriends").classList.contains("hidden")){Ls("main");return}Wo(),bd=Dt==="game"}else Ls()}});document.addEventListener("keyup",s=>{s.code==="Escape"&&bd&&(bd=!1,setTimeout(Vc,30))});new MutationObserver(si).observe(ke("settings"),{attributes:!0,attributeFilter:["class"]});async function dS(){Dt="quit",Vr=!0,le.stopMusic(),le.stopAmbience(),await Qe.leaveGame();try{await Qe.social?.leave(!0)}catch{}Td(),Wo(!0),Ut("lobby",!1),Ut("hud",!1),Ut("quitScreen"),Ap()}function Bc(){let s=Vo.incoming.length,e=Vo.friends.filter(t=>t.online).length;ke("friendsBadge").textContent=s,Ut("friendsBadge",s>0),ke("escFriendsCount").textContent=`${e}/${Vo.friends.length}`+(s?` \xB7 ${s} demande${s>1?"s":""}`:""),Um(Vo,{party:Gt,onAction:fS})}function fS(s,e){let t=Qe.social;t&&(s==="accept"&&t.send("friend:accept",e.id),s==="decline"&&t.send("friend:decline",e.id),s==="remove"&&confirm(`Retirer ${e.name} de tes amis ?`)&&t.send("friend:remove",e.id),s==="invite"&&t.send("party:invite",e.id),s==="join"&&e.partyId&&t.send("party:join",e.partyId))}ke("addFriendForm").onsubmit=s=>{s.preventDefault();let e=ke("addFriendInput").value.trim();e&&(Qe.social?.send("friend:request",e),ke("addFriendInput").value="",le.play("click"))};ke("copyHandle").onclick=()=>{navigator.clipboard?.writeText(ke("myHandle").textContent),_n("Identifiant copi\xE9","ok",{timeout:1500,sound:"click"})};for(let s of["addFriendInput","loginName"])ke(s).addEventListener("keydown",e=>{e.code!=="Escape"&&e.stopPropagation()});var Go=null;function $m(s){typeof s=="number"&&(Go=performance.now()-s)}setInterval(()=>{let s=Qe.game||Qe.social;if(s?.connection?.isOpen)try{s.send("ping",performance.now())}catch{}},1500);var vd=performance.now(),Oc=0,Fc=0,_d=0,Ho=0,Md=6;function Xm(s){if(requestAnimationFrame(Xm),Oe.fpsCap>0&&s-vd<1e3/Oe.fpsCap-.4)return;let e=s-vd,t=Math.min(.1,e/1e3);if(vd=s,Dt==="game"&&Gn)Gn.update(t),Gn.render();else if(as){let n=s/1e3;ni.update(t);for(let r of zr.values())r.char.update(t);Hm(),Md-=t,Md<=0&&(Md=9+Math.random()*6,ni.emoting||ni.playEmote(zn[Math.floor(Math.random()*zn.length)].id)),as.ring.material.color.setHSL(.11,.85,.5+.08*Math.sin(n*2));let i=innerWidth<900;Vn.position.set((i?0:-.6)+Math.sin(n*.25)*.08,1.35+Math.sin(n*.4)*.03,4.6),Vn.lookAt(i?0:-.2,1,0),Vn.rotation.z=0,Vn.fov!==40&&(Vn.fov=40,Vn.updateProjectionMatrix()),Ii.render(as.scene,Vn)}if(Fc++,Oc+=e,_d+=e,Ho=Math.max(Ho,e),Oc>=500){let n=[],i=Math.round(Fc*1e3/Oc),r=(o,a,c)=>o>=c?"bad":o>=a?"warn":"";Oe.showFps&&n.push(`<span class="${i<30?"bad":i<55?"warn":""}">${i} FPS</span>`),Oe.showPing&&n.push(`<span class="${Go==null?"":r(Go,80,150)}">Ping ${Go==null?"\u2014":Math.round(Go)+" ms"}</span>`),Oe.showFrameTime&&n.push(`<span class="${r(Ho,25,50)}">Frame ${(_d/Fc).toFixed(1)} ms \xB7 max ${Ho.toFixed(1)}</span>`),ke("perf").innerHTML=n.join(""),Fc=0,Oc=0,_d=0,Ho=0}}
