// 옛 즐겨찾기 키를 견줄 때 쓰는 짧은 해시(32비트 FNV-1a, 16진수). 부르는 곳: 엘리베이터옮기기.js, 인쇄검사.js
const 짧은해시 = k => { let h = 2166136261; for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619) >>> 0; return h.toString(16); };
module.exports = { 짧은해시 };
