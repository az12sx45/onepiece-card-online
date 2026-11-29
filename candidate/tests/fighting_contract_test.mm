#import <Foundation/Foundation.h>
#include "../native/po_fighting_contract.h"
#include <iostream>
static unsigned checks=0;
#define CHECK(test) do {++checks;if(!(test)){std::cerr << "FAIL line " << __LINE__ << "\n";return 1;}} while(false)
int main(int argc,char **argv) { @autoreleasepool {
    NSDictionary *request=@{@"protocol":@1,@"eventId":@"event-1",@"matchId":@"match-1",@"role":@"host",@"mode":@"versusCpu",@"roomCode":NSNull.null,
        @"p1":@{@"playerId":@"p1",@"name":@"玩家一",@"controller":@"human"},@"p2":@{@"playerId":@"p2",@"name":@"玩家二",@"controller":@"cpu"}};
    CHECK(POFightingRequest(request));
    {NSMutableDictionary *x=[request mutableCopy];x[@"providerVersion"]=@"known-v1";CHECK(POFightingRequest(x));x[@"providerVersion"]=@[];CHECK(!POFightingRequest(x));}
    for (id protocol in @[@YES,@NO,@2,@"1",@1.5]) {NSMutableDictionary *x=[request mutableCopy];x[@"protocol"]=protocol;CHECK(!POFightingRequest(x));}
    for (NSString *key in @[@"secret",@"token",@"url",@"nonce"]) {NSMutableDictionary *x=[request mutableCopy];x[key]=@"forbidden";CHECK(!POFightingRequest(x));}
    {NSMutableDictionary *x=[request mutableCopy];x[@"p2"]=x[@"p1"];CHECK(!POFightingRequest(x));}
    {NSMutableDictionary *x=[request mutableCopy];x[@"eventId"]=@"event\nother";CHECK(!POFightingRequest(x));}
    {NSMutableDictionary *x=[request mutableCopy];[x removeObjectForKey:@"p1"];CHECK(!POFightingRequest(x));}
    CHECK(!POFightingParse(@"[]"));CHECK(!POFightingParse(@"{"));CHECK(!POFightingParse([@"x" stringByPaddingToLength:8193 withString:@"x" startingAtIndex:0]));
    NSMutableDictionary *bound=[request mutableCopy];bound[@"nonce"]=@"native-nonce-1";
    NSDictionary *binding=@{@"protocol":@1,@"eventId":@"event-1",@"matchId":@"match-1",@"nonce":@"native-nonce-1"};
    CHECK(POFightingBinding(bound,binding,NO));CHECK(!POFightingBinding(bound,binding,YES));
    for(NSString *key in @[@"eventId",@"matchId",@"nonce"]) {NSMutableDictionary *x=[binding mutableCopy];x[key]=@"wrong";CHECK(!POFightingBinding(bound,x,NO));}
    {NSMutableDictionary *x=[binding mutableCopy];[x removeObjectForKey:@"nonce"];CHECK(!POFightingBinding(bound,x,NO));}
    {NSMutableDictionary *x=[binding mutableCopy];x[@"roomCode"]=@"ABCD-1234";CHECK(POFightingBinding(bound,x,YES));x[@"roomCode"]=@"bad?url";CHECK(!POFightingBinding(bound,x,YES));}
    CHECK(POFightingData(@"ready",@{@"providerVersion":@"sha256-known",@"locale":@"zh-TW"},request));
    {NSMutableDictionary *pinned=[request mutableCopy];pinned[@"providerVersion"]=@"expected-v1";CHECK(!POFightingData(@"ready",@{@"providerVersion":@"wrong-v2",@"locale":@"zh-TW"},pinned));CHECK(POFightingData(@"ready",@{@"providerVersion":@"expected-v1",@"locale":@"zh-TW"},pinned));}
    CHECK(!POFightingData(@"ready",@{@"providerVersion":@"sha256-known",@"locale":@"en"},request));
    CHECK(!POFightingData(@"ready",@{@"providerVersion":@"sha256-known"},request));
    CHECK(!POFightingData(@"ready",@{@"providerVersion":@"sha256-known",@"locale":@"zh-TW",@"gameState":@{}},request));
    CHECK(POFightingData(@"match-started",@{@"providerVersion":@"sha256-known",@"mode":@"versusCpu"},request));
    CHECK(POFightingData(@"match-started",@{@"providerVersion":@"sha256-known",@"mode":@"versusCpu",@"p1Character":@"",@"stage":@""},request));
    NSMutableDictionary *result=[@{@"mode":@"versusCpu",@"p1Character":@"luffy",@"p2Character":@"zoro",@"stage":@"ryugu",@"providerVersion":@"sha256-known",@"winnerSide":@1} mutableCopy];
    CHECK(POFightingData(@"match-result",result,request));
    for(id side in @[@YES,@NO,@(-1),@3,@1.5,@"1"]) {result[@"winnerSide"]=side;CHECK(!POFightingData(@"match-result",result,request));}
    for(id side in @[@0,@1,@2]) {result[@"winnerSide"]=side;CHECK(POFightingData(@"match-result",result,request));}
    result[@"mode"]=@"online";CHECK(!POFightingData(@"match-result",result,request));result[@"mode"]=@"versusCpu";
    result[@"stage"]=@"";CHECK(!POFightingData(@"match-result",result,request));
    CHECK(POFightingData(@"closed",@{@"reason":@"cancelled"},request));CHECK(!POFightingData(@"closed",@{},request));
    CHECK(POFightingData(@"error",@{@"code":@"network-failed",@"message":@"連線失敗"},request));
    CHECK(!POFightingData(@"error",@{@"code":@"network-failed"},request));
    CHECK(!POFightingData(@"error",@{@"code":@"network-failed",@"message":[@"x" stringByPaddingToLength:1025 withString:@"x" startingAtIndex:0]},request));
    CHECK(!POFightingData(@"BOARD_GAME_STATE",@{},request));
    CHECK(!POFightingData(@"room-created",@{@"roomCode":@"ABCD"},request));
    NSMutableDictionary *online=[request mutableCopy];online[@"mode"]=@"online";
    CHECK(POFightingData(@"room-created",@{@"roomCode":@"ABCD"},online));online[@"role"]=@"guest";CHECK(!POFightingData(@"room-created",@{@"roomCode":@"ABCD"},online));
    CHECK(POFightingEntryURL([NSURL URLWithString:@"https://onepiece-card-online.onrender.com/board-fighting/index.html"]));
    for(NSString *url in @[@"http://onepiece-card-online.onrender.com/board-fighting/index.html",@"https://onepiece-card-online.onrender.com/start.html",@"https://user@onepiece-card-online.onrender.com/board-fighting/index.html",@"https://onepiece-card-online.onrender.com/board-fighting/index.html?secret=x",@"https://onepiece-card-online.onrender.com.evil.test/board-fighting/index.html"])
        CHECK(!POFightingEntryURL([NSURL URLWithString:url]));
    std::cout << "PASS " << checks << " actual Foundation contract checks\n";
    if(argc!=3){std::cerr<<"Pass shared character fixture and result path\n";return 2;}
    NSData *fixture=[NSData dataWithContentsOfFile:[NSString stringWithUTF8String:argv[1]]];
    NSDictionary *vectors=[NSJSONSerialization JSONObjectWithData:fixture options:0 error:nil];
    if(![vectors isKindOfClass:NSDictionary.class]||![vectors[@"vectors"] isKindOfClass:NSArray.class])return 2;
    NSMutableArray *results=[NSMutableArray new];BOOL all=YES;
    for(NSDictionary *row in vectors[@"vectors"]){
        BOOL expected=[row[@"accept"] boolValue],observed=POFightingRequest(row[@"request"]);all=all&&expected==observed;
        [results addObject:@{@"id":row[@"id"],@"expected":@(expected),@"observed":@(observed)}];
    }
    NSDictionary *vectorReport=@{@"passed":@(all),@"vectors":results,@"scope":@"Actual Foundation request-shape validation only; no provider roster or UIKit runtime acceptance."};
    NSData *resultData=[NSJSONSerialization dataWithJSONObject:vectorReport options:NSJSONWritingPrettyPrinted error:nil];
    if(![resultData writeToFile:[NSString stringWithUTF8String:argv[2]] atomically:YES])return 2;
    std::cout<<(all?"PASS ":"FAIL ")<<results.count<<" shared character request vectors under actual Foundation\n";
    if(!all)return 1;
} }
