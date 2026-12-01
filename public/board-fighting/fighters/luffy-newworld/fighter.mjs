import {makeAtlasFighter} from '../atlas-fighter.mjs';
const arm=[4,23,74,63],long=[4,20,94,66],low=[3,0,70,28],air=[1,-7,63,53],up=[-2,33,56,104];
export const luffyNewworld=makeAtlasFighter({
 id:'luffy-newworld',name:'魯夫（新世界）',title:'武裝色草帽船長',color:'#dc5445',throws:['橡膠繩索','迴旋背摔'],throwDamage:101,
 stats:{health:1000,walk:1.78,back:1.31,dash:4.74,backdash:[3.5,2.1],jump:[2.65,7.45],gravity:.34,width:15,height:72,crouchHeight:44,neck:57},
 techniques:[
 ['lightA','橡膠短拳',[8,9,8],[4,3,6],[[1,29,[4,22,52,61]]],{chain:['lightB','heavy'],cancelable:true}],
 ['lightB','連環伸拳',[8,9,8,9],[3,3,2,7],[[1,17,arm],[3,19,arm]],{chain:['lightC','specialN'],cancelable:true}],
 ['lightC','武裝色直拳',[8,10,11,0],[4,4,4,10],[[2,46,arm]]],
 ['lightUp','上鉤拳',[6,8,10,0],[4,3,4,8],[[2,39,up]]],
 ['crouchLight','掃腿',[6,12,6],[4,3,7],[[1,28,low]],{chain:['crouchHeavy'],cancelable:true}],
 ['crouchHeavy','橡膠鞭',[6,8,12,6],[6,4,5,12],[[2,62,[3,1,81,31],{launch:[2.5,3]}]]],
 ['heavy','武裝色硬化',[8,10,11,0],[6,5,5,12],[[2,76,arm]]],
 ['heavyFwd','橡膠步槍',[2,8,11,0],[5,5,5,12],[[2,74,long]],{motion:[[0,2.5,0],[2,0,0]]}],
 ['heavyBack','反身掃鞭',[7,8,12,0],[5,4,5,12],[[2,65,[-10,6,69,44]]]],
 ['heavyUp','武裝上擊',[6,10,11,5],[5,5,4,11],[[2,69,up,{launch:[2.1,5.6]}]]],
 ['airLight','空中伸拳',[5,9,5],[4,3,7],[[1,31,arm]]],['airHeavy','橡膠戰斧',[5,10,12,6],[5,5,4,12],[[2,69,air]]],
 ['airSpecial','鷹爪踏擊',[5,14,12,6],[6,5,5,11],[[2,85,air]]],
 ['specialN','橡膠鷹槍',[8,10,11,8],[5,5,5,10],[[2,88,long]]],
 ['specialF','火拳銃',[2,14,15,8],[5,5,6,13],[[2,96,[1,10,87,72],{spark:'fire',push:19}]],{motion:[[1,4.2,0],[2,0,0]]}],
 ['specialB','後撤反打',[7,8,10,11,0],[4,3,4,4,11],[[3,74,arm]],{motion:[[0,-3,0],[1,0,0]]}],
 ['specialU','鷹式上衝',[4,5,10,11,6],[4,4,5,4,12],[[3,83,up,{launch:[2.5,6]}]]],
 ['specialD','鷹鞭',[6,10,12,6],[5,5,5,12],[[2,81,low,{guard:'low'}]]],
 ['ultimate','橡膠灰熊銃',[8,10,14,11,0],[6,6,5,6,16],[[3,224,[0,5,100,95],{spark:'big',launch:[4,5]}]],{cost:100,superFreeze:35}],
 ['ultimate2','武裝色・鷹式機關槍',[8,2,11,9,11,15,0],[5,4,4,4,4,6,17],[[2,36,arm,{hitstun:40,push:1}],[3,37,arm,{hitstun:40,push:1}],[4,42,arm,{hitstun:42,push:1}],[5,179,long,{spark:'fire',launch:[4.2,5.6]}]],{cost:200,superFreeze:48,motion:[[1,4,0],[2,0,0]]}]
 ]});
