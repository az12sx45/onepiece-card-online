import {makeAtlasFighter} from '../atlas-fighter.mjs';
import {normalTechniques} from '../normal-techniques.mjs';
const tap=[3,13,54,63],voice=[0,12,70,84],note=[-11,-9,22,18];
function melody(frame,speed,life,damage,speedY=0){
 return {anim:'fx_note',atFrame:frame,offset:[29,49],speed,speedY,life,box:note,fps:9,weak:true,
   hit:{damage,guard:'mid',hitstun:21,blockstun:12,push:10,hitstop:6,spark:'heavy'}};
}
export const uta=makeAtlasFighter({id:'uta',name:'美音',title:'世界歌姬',color:'#e17cab',throws:['轉身換拍','謝幕背投'],throwDamage:84,
 stats:{health:930,walk:1.72,back:1.5,dash:4.5,backdash:[4.1,2.2],jump:[2.5,7.4],gravity:.32,width:14,height:70,crouchHeight:43,neck:54},
 techniques:[...normalTechniques([
 ['拍點掌',23,38,3,3,6],['切分拍',28,44,4,3,6],['落拍',39,50,6,4,9],['高音掌',34,35,5,3,8],
 ['低拍',23,37,4,3,7],['滑步踢',53,57,7,4,11],['強拍',58,50,8,4,11],['延音步',64,58,8,5,12],
 ['倒拍',58,53,8,4,10],['升八度',55,44,7,4,11],['空拍',27,39,4,3,6],['下行音',55,50,7,4,11]]),
 ['airSpecial','空中跳音',[5,10,11,6],[5,5,4,13],[],{projectile:melody(2,3.6,45,64,-1.6)}],
 ['specialN','跳躍音符',[8,10,11,0],[6,6,4,12],[],{projectile:melody(2,3.7,68,65)}],
 ['specialF','延音推進',[8,14,15,0],[6,7,5,14],[],{projectile:melody(2,5.2,59,78)}],
 ['specialB','退場換拍',[7,14,2,9,0],[4,4,4,4,11],[[3,63,tap]],{motion:[[0,-4.1,0],[2,0,0]],invuln:[1,1]}],
 ['specialU','高音滑奏',[6,10,11,5,6],[5,4,5,6,12],[[2,71,[0,34,49,100],{launch:[1.8,5.7]}]]],
 ['specialD','低音踏點',[8,6,12,8],[5,6,5,10],[[2,65,[0,0,68,31],{guard:'low'}]]],
 ['ultimate','副歌齊奏',[10,14,11,15,0],[5,6,5,6,13],[[2,47,voice,{push:0,hitstun:41}]],{cost:100,superFreeze:33,projectile:melody(3,5.1,82,155)}],
 ['ultimate2','終曲・安可',[14,10,11,10,11,15,0],[5,5,4,4,5,6,16],[[2,47,voice,{hitstun:52,push:0}],[4,54,voice,{hitstun:51,push:1}]],{cost:200,superFreeze:46,projectile:melody(5,5.4,90,192)}]
 ]});
uta.manifest.anims.fx_note={frames:[[0,432,32,32,16,16,0]],fps:9,loop:true};
