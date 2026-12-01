import {makeAtlasFighter} from '../atlas-fighter.mjs';
import {normalTechniques} from '../normal-techniques.mjs';
const tip=[4,12,76,73],smash=[-3,0,82,94],sky=[-2,28,55,113];
export const yamato=makeAtlasFighter({id:'yamato',name:'大和',title:'守護和之國的武士',color:'#69c7c9',throws:['金棒架摔','武士背投'],throwDamage:111,
 stats:{health:1080,walk:1.54,back:1.18,dash:4.45,backdash:[3.3,2.1],jump:[2.3,7.15],gravity:.37,width:17,height:82,crouchHeight:54,neck:65},
 techniques:[...normalTechniques([
 ['短柄突',31,48,4,3,7],['回柄',35,50,5,3,7],['橫掄',47,67,7,4,10],['挑棒',41,46,6,4,8],
 ['蹲柄點地',27,44,4,3,7],['低掃金棒',65,72,8,5,12],['落棒',79,69,10,5,13],['踏步斬擊',82,78,10,5,13],
 ['返身橫棒',74,67,9,5,12],['沖天金棒',71,54,8,5,12],['空中短棒',34,45,4,3,7],['墜擊',72,66,8,5,11]]),
 ['airSpecial','霜落',[5,14,11,6],[5,6,5,14],[[2,89,[1,-10,72,66],{launch:[2.1,3.6]}]]],
 ['specialN','鳴鏑',[8,10,9,11,0],[6,5,4,5,12],[[3,91,tip,{push:21}]]],
 ['specialF','踏雪衝',[6,2,15,8],[5,5,5,14],[[2,93,tip]],{motion:[[1,5,0],[3,0,0]]}],
 ['specialB','冰甲反擊',[3,14,10,11,0],[4,6,5,5,13],[[3,82,smash]],{invuln:[1,1]}],
 ['specialU','冰牙上挑',[6,10,15,5,6],[5,5,5,6,12],[[2,89,sky,{launch:[2.3,6]}]]],
 ['specialD','霜足低掃',[8,14,12,3],[5,6,5,13],[[2,85,[2,0,81,30],{guard:'low'}]]],
 ['ultimate','雷鳴八卦',[8,14,2,15,0],[5,7,4,6,16],[[3,235,[0,2,98,90],{spark:'big',launch:[4.2,5.6]}]],{cost:100,superFreeze:38,motion:[[2,6.2,0],[3,0,0]]}],
 ['ultimate2','冰牙・雷鳴追擊',[14,10,11,2,15,0],[6,6,5,4,7,17],[[2,82,smash,{push:0,hitstun:55}],[4,230,[0,0,104,96],{launch:[4.6,6.4],spark:'big',shake:6}]],{cost:200,superFreeze:49,motion:[[3,4.4,0],[4,0,0]]}]
 ]});
