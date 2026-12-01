import {makeAtlasFighter} from '../atlas-fighter.mjs';
import {normalTechniques} from '../normal-techniques.mjs';
const paw=[3,16,54,61],leap=[1,3,65,65],launch={launch:[2,5.8]};
export const carrot=makeAtlasFighter({id:'carrot',name:'凱洛特',title:'毛皮族的電擊兔',color:'#aabf52',throws:['兔爪擒拿','躍身反摔'],throwDamage:87,
 stats:{health:940,walk:2.04,back:1.55,dash:5.3,backdash:[4.2,2.5],jump:[3.1,8.2],gravity:.36,width:13,height:67,crouchHeight:38,neck:50},
 techniques:[...normalTechniques([
 ['兔爪突',23,38,3,3,5],['雙爪拍',27,41,4,3,6],['迴身爪',37,49,5,4,8],['上挑爪',33,37,5,3,7],
 ['低位點爪',23,34,3,3,6],['伏地掃踢',49,59,6,4,10],['蓄電爪',61,48,7,4,10],['飛身撲爪',64,57,7,4,10],
 ['反身爪',54,52,6,4,10],['兔躍踢',57,43,6,5,10],['空中爪',28,40,3,3,6],['飛兔踢',62,59,6,4,9]]),
 ['airSpecial','飛兔電爪',[5,10,15,6],[4,4,5,10],[[2,78,leap]],{motion:[[1,4.8,0],[3,0,0]]}],
 ['specialN','電擊雙爪',[8,10,9,11,0],[4,5,3,4,9],[[2,26,paw,{push:0,hitstun:28}],[3,47,paw]]],
 ['specialF','電氣飛撲',[6,2,15,6],[4,4,5,12],[[2,86,leap]],{motion:[[1,6,0],[3,0,0]]}],
 ['specialB','折返電爪',[7,4,8,11,0],[3,4,4,5,11],[[3,71,paw]],{motion:[[0,-4,0],[2,2.2,0],[3,0,0]]}],
 ['specialU','躍兔升爪',[4,5,10,11,6],[4,4,4,4,12],[[3,75,[-2,20,46,105],launch]]],
 ['specialD','地電掃踢',[6,14,12,6],[4,4,5,10],[[2,71,[3,0,65,27],{guard:'low'}]]],
 ['ultimate','電光連爪',[8,2,9,11,15,0],[4,4,4,4,6,14],[[2,32,paw,{push:0,hitstun:41}],[3,38,paw,{push:0,hitstun:41}],[4,141,leap]],{cost:100,superFreeze:32,motion:[[1,5,0],[2,0,0]]}],
 ['ultimate2','雷兔疾走',[14,2,13,9,11,15,0],[5,5,4,4,4,6,16],[[2,33,paw,{push:0,hitstun:43}],[3,35,paw,{push:0,hitstun:43}],[4,49,paw,{push:1,hitstun:43}],[5,174,leap,launch]],{cost:200,superFreeze:45,motion:[[1,6,0],[2,0,0]]}]
 ]});
