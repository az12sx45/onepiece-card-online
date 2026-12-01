import {makeAtlasFighter} from '../atlas-fighter.mjs';
const palm=[4,22,45,60],pipe=[5,22,73,65],high=[0,40,52,98],low=[5,0,67,28];
export const sabo=makeAtlasFighter({
 id:'sabo',name:'薩波',title:'革命軍總參謀長',color:'#3f75b5',throws:['龍爪扣腕','翻身卸力'],throwDamage:103,
 stats:{health:1010,walk:1.64,back:1.29,dash:4.5,backdash:[3.6,2.1],jump:[2.4,7.3],gravity:.35,width:15,height:78,crouchHeight:50,neck:60},
 techniques:[
 ['lightA','短管點擊',[8,9,8],[4,3,6],[[1,29,pipe]],{chain:['lightB','heavy'],cancelable:true}],
 ['lightB','管尾回敲',[1,8,9,0],[3,3,3,7],[[2,33,pipe]],{chain:['lightC','specialN'],cancelable:true}],
 ['lightC','龍爪追擊',[8,10,11,0],[4,3,4,9],[[2,42,palm]]],
 ['lightUp','指爪挑擊',[8,10,13,0],[3,3,4,8],[[2,39,high]]],
 ['crouchLight','低位點杖',[6,12,6],[4,3,7],[[1,28,low]],{chain:['crouchHeavy'],cancelable:true}],
 ['crouchHeavy','掃管撂足',[6,8,12,6],[5,5,4,12],[[2,62,low,{launch:[2.4,2.7]}]]],
 ['heavy','鐵管貫擊',[8,1,9,0],[6,4,5,12],[[2,73,pipe]]],
 ['heavyFwd','踏步穿擊',[2,8,9,0],[4,5,4,13],[[2,75,[5,18,80,65]]],{motion:[[0,2.6,0],[2,0,0]]}],
 ['heavyBack','反手封路',[7,8,12,0],[5,4,5,11],[[2,68,[-9,8,71,48]]]],
 ['heavyUp','龍鉤',[6,10,11,5],[5,4,4,11],[[2,65,high,{launch:[2,5.5]}]]],
 ['airLight','空中爪擊',[5,13,5],[4,3,7],[[1,31,palm]]],['airHeavy','墜管',[5,8,12,6],[6,4,5,10],[[2,66,[2,-12,64,52]]]],
 ['airSpecial','炎爪落擊',[5,14,11,6],[6,5,5,13],[[2,85,[3,-12,66,59],{spark:'fire'}]]],
 ['specialN','龍爪拳',[8,10,13,11,0],[6,4,3,5,10],[[2,31,palm,{hitstun:30}],[3,57,palm]]],
 ['specialF','火拳',[8,14,15,0],[6,7,6,13],[[2,102,[4,10,81,76],{spark:'fire',push:20}]],{motion:[[1,2.8,0],[2,0,0]]}],
 ['specialB','回步截擊',[7,8,9,0],[4,5,5,11],[[2,76,pipe]],{motion:[[0,-3.1,0],[1,0,0]]}],
 ['specialU','昇龍鉤爪',[6,10,11,5,6],[5,4,5,5,12],[[2,84,high,{launch:[2.5,6.4]}]]],
 ['specialD','龍之氣息',[8,10,13,12,6],[7,6,4,6,15],[[3,92,[-25,0,87,38],{guard:'low',spark:'big',shake:4}]]],
 ['ultimate','炎龍爪',[14,10,13,11,15,0],[5,4,4,4,6,15],[[2,42,palm,{hitstun:48,push:1}],[4,186,[2,4,89,85],{spark:'fire',launch:[3.2,5]}]],{cost:100,superFreeze:38,motion:[[1,3.5,0],[3,0,0]]}],
 ['ultimate2','火炎龍王',[10,14,2,11,14,15,0],[5,5,4,5,6,6,18],[[3,84,[0,10,81,70],{hitstun:52,push:1,spark:'fire'}],[5,239,[0,0,102,95],{spark:'fire',launch:[4.4,6.2]}]],{cost:200,superFreeze:48,motion:[[2,4.5,0],[3,0,0]]}]
 ]});
