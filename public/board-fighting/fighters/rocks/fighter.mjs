import {makeAtlasFighter} from '../atlas-fighter.mjs';
import {normalTechniques} from '../normal-techniques.mjs';
const edge=[4,9,81,77],wide=[-8,1,87,88],high=[-3,30,61,111];
export const rocks=makeAtlasFighter({id:'rocks',name:'洛克斯',title:'洛克斯海賊團船長',color:'#b84650',throws:['船長擒摔','反舷背投'],throwDamage:113,
 stats:{health:1085,walk:1.47,back:1.16,dash:4.5,backdash:[3.4,2.1],jump:[2.3,7.05],gravity:.37,width:17,height:83,crouchHeight:55,neck:64},
 techniques:[...normalTechniques([
 ['刀柄短突',31,48,4,3,7],['反刃',36,54,5,3,7],['橫斷',48,70,7,4,10],['揚刃',42,49,6,4,9],
 ['船舷低刺',28,49,4,3,7],['砍纜',66,73,8,5,12],['劈舵',78,72,9,5,13],['破陣直切',82,82,10,5,13],
 ['旋刃',72,70,9,5,12],['裂帆上斬',72,55,8,5,12],['空中刺',34,51,4,3,7],['落刃',73,70,8,5,11]]),
 ['airSpecial','黑帆墜斬',[5,10,11,6],[6,5,5,13],[[2,90,[2,-12,75,65]]]],
 ['specialN','黑潮二段',[8,10,9,11,0],[6,5,4,5,12],[[2,34,edge,{push:1,hitstun:35}],[3,63,wide]]],
 ['specialF','奪舵突進',[2,8,15,9,0],[5,5,5,4,14],[[2,96,edge]],{motion:[[0,4.7,0],[2,0,0]]}],
 ['specialB','逆潮斬',[7,3,10,11,0],[4,5,5,5,12],[[3,86,wide]],{motion:[[0,-2.9,0],[1,0,0]]}],
 ['specialU','斬風上揚',[6,10,11,5,6],[5,5,5,6,12],[[2,89,high,{launch:[2.2,6.1]}]]],
 ['specialD','海床掠刃',[6,8,12,6],[5,5,5,12],[[2,83,[1,0,82,32],{guard:'low'}]]],
 ['ultimate','霸氣・斷潮',[8,10,14,15,0],[5,6,6,6,15],[[3,233,[0,1,104,91],{spark:'big',push:26,shake:5}]],{cost:100,superFreeze:38}],
 ['ultimate2','王座斬擊',[14,2,9,10,11,15,0],[5,4,4,5,4,6,17],[[2,50,edge,{push:0,hitstun:48}],[4,57,wide,{push:1,hitstun:49}],[5,208,[0,0,109,96],{spark:'big',launch:[4.8,6]}]],{cost:200,superFreeze:48,motion:[[1,5.2,0],[2,0,0]]}]
 ]});
