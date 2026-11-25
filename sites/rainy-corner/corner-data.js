import {tr} from './corner-i18n.js';

export const PALETTE=Object.freeze({
  sky:'#dce8e4',night:'#182b42',paper:'#f5eedf',ink:'#283c38',pavement:'#c7c3b7',curb:'#d8d3c7',road:'#4c5355',
  blue:'#187f98',cyan:'#72cbd0',orange:'#ce674c',yellow:'#d4a45d',berry:'#795168',mint:'#698b7b',
  wood:'#805333',lightWood:'#b99062',leaf:'#4b773c',leafLight:'#83a653',metal:'#303e3c',white:'#fcf8ed'
});
// The inner-corner neighbors step back so the diagonal mart entrance stays open.
export const STREET=Object.freeze({size:28.5,center:2.25,pavingSize:22,pavingCenter:-.75});
export const TREE_SITES=Object.freeze([[-2.1,8.7,6,1],[9.1,.2,18,1],[-10.85,-9.95,31,.72]]);
export const SHOPS=Object.freeze([
  {id:'mart',number:'01',name:'听雨便利店',short:'便利店',english:'TINGYU MART',tag:'总有一盏灯，为你亮着。',color:PALETTE.blue,accent:PALETTE.cyan,x:-6,z:-6,rotation:0,height:9.1,roof:'flat'},
  {id:'coffee',number:'02',name:'日常咖啡',short:'咖啡店',english:'DAILY COFFEE',tag:'把时间，留给一杯咖啡。',color:PALETTE.yellow,accent:PALETTE.paper,x:0,z:-8,rotation:0,height:7.05,roof:'gable'},
  {id:'diner',number:'03',name:'夜半食堂',short:'深夜食堂',english:'AFTER HOURS',tag:'晚一点，也有热乎的一餐。',color:PALETTE.orange,accent:PALETTE.paper,x:6,z:-6,rotation:0,height:8.6,roof:'flat'},
  {id:'bar',number:'04',name:'微醺俱乐部',short:'酒吧',english:'BLUE HOUR',tag:'今晚的故事，慢慢说。',color:PALETTE.berry,accent:'#d5b491',x:-8,z:0,rotation:Math.PI/2,height:7.3,roof:'flat'},
  {id:'room',number:'05',name:'下一间 · 留白',short:'待装修',english:'YOUR NEXT IDEA',tag:'留一间空房，等一个好点子。',color:PALETTE.mint,accent:PALETTE.paper,x:-6,z:6,rotation:Math.PI/2,height:6.25,roof:'gable'}
].map(shop=>({...shop,name:tr(shop.name),short:tr(shop.short),tag:tr(shop.tag)})));
