import {makeAtlasFighter} from '../atlas-fighter.mjs';
const jab=[4,20,47,60],claw=[3,15,54,70],low=[3,0,58,30],kick=[2,22,78,72],up=[-2,44,48,105];
export const lucciCp0=makeAtlasFighter({
 id:'lucci-cp0',name:'路基（CP0）',title:'覺醒豹形態',color:'#bb9048',throws:['豹爪擒摔','翻身裂地'],throwDamage:105,
 stats:{health:1005,walk:1.88,back:1.4,dash:5.05,backdash:[3.9,2.3],jump:[2.8,7.5],gravity:.37,width:17,height:78,crouchHeight:47,neck:62},
 techniques:[
 ['lightA','指槍',[8,9,8],[3,2,7],[[1,27,jab]],{chain:['lightB','specialN'],cancelable:true}],
 ['lightB','連指槍',[0,9,8,9],[3,3,2,6],[[1,17,jab],[3,19,jab]],{chain:['lightC'],cancelable:true}],
 ['lightC','豹爪突刺',[2,13,9,0],[4,3,4,10],[[2,43,claw]]],
 ['lightUp','豹牙上挑',[6,10,13,8],[3,4,3,7],[[2,39,up]]],
 ['crouchLight','伏爪',[6,12,6],[3,3,6],[[1,28,low]],{chain:['crouchHeavy'],cancelable:true}],
 ['crouchHeavy','豹尾低掃',[6,8,12,6],[5,4,5,10],[[2,64,low,{launch:[2.4,2.8]}]]],
 ['heavy','嵐腳',[8,10,11,0],[5,4,5,11],[[2,72,kick]]],
 ['heavyFwd','嵐腳・迅斷',[2,10,11,8],[5,4,5,12],[[2,77,kick]],{motion:[[0,3,0],[2,0,0]]}],
 ['heavyBack','豹尾返',[7,8,12,0],[5,4,5,12],[[2,69,[-13,9,66,48]]]],
 ['heavyUp','升空嵐腳',[6,10,11,5],[5,5,4,12],[[2,65,up,{launch:[2.4,6]}]]],
 ['airLight','月步刺',[5,9,5],[3,3,7],[[1,32,jab]]],['airHeavy','空中嵐腳',[5,10,11,6],[5,4,5,11],[[2,67,kick]]],
 ['airSpecial','月步俯衝',[5,2,13,6],[4,4,6,13],[[2,81,[4,-10,63,50]]]],
 ['specialN','手槍',[8,13,9,8],[5,4,4,11],[[2,86,[4,22,66,66],{hitstun:23}]]],
 ['specialF','剃・疾襲',[8,2,13,9,0],[4,4,4,4,13],[[3,89,claw]],{motion:[[1,6.3,0],[3,0,0]]}],
 ['specialB','紙繪・反擊',[7,3,8,9,0],[3,5,4,4,12],[[3,74,jab]],{motion:[[0,-3.6,0],[1,0,0]],invuln:[1,1]}],
 ['specialU','豹躍嵐腳',[4,5,10,11,6],[4,4,4,5,12],[[3,84,up,{launch:[2.2,6]}]]],
 ['specialD','低空剃',[6,2,12,8],[4,4,5,12],[[2,78,low,{guard:'low'}]],{motion:[[1,4.3,0],[2,0,0]]}],
 ['ultimate','六王槍',[8,14,15,7,0],[5,7,5,5,15],[[2,220,[2,5,83,86],{spark:'big',push:23,shake:5}]],{cost:100,superFreeze:34}],
 ['ultimate2','覺醒・最大輪六王槍',[8,2,13,14,15,0],[4,5,4,7,6,18],[[2,48,claw,{hitstun:50,push:1}],[4,249,[0,0,103,96],{launch:[4.6,6.2],spark:'big',shake:7}]],{cost:200,superFreeze:47,motion:[[1,5,0],[2,0,0]]}]
 ]});
