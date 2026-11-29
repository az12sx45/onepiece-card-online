#pragma once
#import <Foundation/Foundation.h>
#include <cmath>
#include "po_fighting_policy.h"

static BOOL POFightingKeys(NSDictionary *value, NSArray<NSString *> *allowed, NSArray<NSString *> *required) {
    if (![value isKindOfClass:NSDictionary.class]) return NO;
    for (id key in value) if (![key isKindOfClass:NSString.class] || ![allowed containsObject:key]) return NO;
    for (NSString *key in required) if (!value[key]) return NO;
    return YES;
}
static BOOL POFightingNumber(id value, NSInteger minimum, NSInteger maximum) {
    return [value isKindOfClass:NSNumber.class] && CFGetTypeID((__bridge CFTypeRef)value) != CFBooleanGetTypeID() &&
        std::isfinite([value doubleValue]) && [value doubleValue] == [value integerValue] &&
        [value integerValue] >= minimum && [value integerValue] <= maximum;
}
static BOOL POFightingText(id value, NSUInteger maximum, BOOL identifier) {
    if (![value isKindOfClass:NSString.class] || ![value length] || [value length] > maximum) return NO;
    NSString *text = value;
    for (NSUInteger i = 0; i < text.length; ++i) { unichar ch = [text characterAtIndex:i]; if (ch < 32 || ch == 127) return NO; }
    return !identifier || po_fighting::identifier(std::string(text.UTF8String ?: ""), (unsigned)maximum);
}
static BOOL POFightingRoom(id value) { return value == NSNull.null || POFightingText(value, 64, YES); }
static NSDictionary *POFightingParse(NSString *text) {
    if (![text isKindOfClass:NSString.class]) return nil;
    NSData *data = [text dataUsingEncoding:NSUTF8StringEncoding];
    if (!data || data.length > po_fighting::maximum_json_bytes) return nil;
    id value = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    return [value isKindOfClass:NSDictionary.class] ? value : nil;
}
static NSString *POFightingJSON(id value) {
    NSData *data = [NSJSONSerialization dataWithJSONObject:value options:0 error:nil];
    return data ? [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding] : nil;
}
static BOOL POFightingPlayer(id value) {
    return POFightingKeys(value, @[@"playerId",@"name",@"controller",@"character"], @[@"playerId",@"name",@"controller"]) &&
        POFightingText(value[@"playerId"], 96, YES) && POFightingText(value[@"name"], 64, NO) &&
        [@[@"human",@"cpu"] containsObject:value[@"controller"]] &&
        (!value[@"character"] || POFightingText(value[@"character"],128,YES));
}
static BOOL POFightingRequest(NSDictionary *value) {
    return POFightingKeys(value, @[@"protocol",@"eventId",@"matchId",@"role",@"mode",@"roomCode",@"p1",@"p2",@"providerVersion"],
                         @[@"protocol",@"eventId",@"matchId",@"role",@"mode",@"roomCode",@"p1",@"p2"]) &&
        POFightingNumber(value[@"protocol"], 1, 1) && POFightingText(value[@"eventId"], 96, YES) &&
        POFightingText(value[@"matchId"], 96, YES) && [@[@"host",@"guest",@"spectator"] containsObject:value[@"role"]] &&
        [@[@"online",@"local",@"versusCpu",@"cpuVsCpu"] containsObject:value[@"mode"]] &&
        POFightingRoom(value[@"roomCode"]) && POFightingPlayer(value[@"p1"]) && POFightingPlayer(value[@"p2"]) &&
        ![value[@"p1"][@"playerId"] isEqual:value[@"p2"][@"playerId"]] &&
        (!value[@"providerVersion"] || POFightingText(value[@"providerVersion"],128,YES));
}
static BOOL POFightingEntryURL(NSURL *url) {
    return url && po_fighting::owned_entry(std::string(url.scheme.UTF8String ?: ""), std::string(url.host.UTF8String ?: ""),
        url.port ? url.port.intValue : 0, std::string(url.path.UTF8String ?: ""), url.user != nil || url.password != nil, url.query.length > 0);
}
static BOOL POFightingBindingShape(NSDictionary *binding, BOOL room) {
    NSMutableArray *keys=[@[@"protocol",@"eventId",@"matchId",@"nonce"] mutableCopy]; if (room) [keys addObject:@"roomCode"];
    if (!POFightingKeys(binding,keys,keys) || !POFightingNumber(binding[@"protocol"],1,1)) return NO;
    for (NSString *key in @[@"eventId",@"matchId",@"nonce"]) if (!POFightingText(binding[key],96,YES)) return NO;
    return !room || POFightingText(binding[@"roomCode"],64,YES);
}
static BOOL POFightingBinding(NSDictionary *request, NSDictionary *binding, BOOL room) {
    if (!POFightingBindingShape(binding,room) || !request) return NO;
    for (NSString *key in @[@"eventId",@"matchId",@"nonce"]) if (![binding[key] isEqual:request[key]]) return NO;
    return !room || POFightingText(binding[@"roomCode"],64,YES);
}
static NSArray *POFightingResourceRules(void) {
    return @[
        @{@"trigger":@{@"url-filter":@".*"},@"action":@{@"type":@"block"}},
        @{@"trigger":@{@"url-filter":@"^https://onepiece-card-online\\.onrender\\.com/board-fighting/"},@"action":@{@"type":@"ignore-previous-rules"}},
        @{@"trigger":@{@"url-filter":@"^https://onepiece-card-online\\.onrender\\.com/api/board-fighting/provider$"},@"action":@{@"type":@"ignore-previous-rules"}},
        @{@"trigger":@{@"url-filter":@"^https://www\\.one-piexel\\.gg/"},@"action":@{@"type":@"ignore-previous-rules"}},
        @{@"trigger":@{@"url-filter":@"^https://0\\.peerjs\\.com/peerjs$"},@"action":@{@"type":@"ignore-previous-rules"}},
        @{@"trigger":@{@"url-filter":@"^https://0\\.peerjs\\.com/peerjs[/?]"},@"action":@{@"type":@"ignore-previous-rules"}},
        @{@"trigger":@{@"url-filter":@"^https://0\\.peerjs\\.com:443/peerjs$"},@"action":@{@"type":@"ignore-previous-rules"}},
        @{@"trigger":@{@"url-filter":@"^https://0\\.peerjs\\.com:443/peerjs[/?]"},@"action":@{@"type":@"ignore-previous-rules"}},
        @{@"trigger":@{@"url-filter":@"^wss://0\\.peerjs\\.com/peerjs$"},@"action":@{@"type":@"ignore-previous-rules"}},
        @{@"trigger":@{@"url-filter":@"^wss://0\\.peerjs\\.com/peerjs[/?]"},@"action":@{@"type":@"ignore-previous-rules"}},
        @{@"trigger":@{@"url-filter":@"^wss://0\\.peerjs\\.com:443/peerjs$"},@"action":@{@"type":@"ignore-previous-rules"}},
        @{@"trigger":@{@"url-filter":@"^wss://0\\.peerjs\\.com:443/peerjs[/?]"},@"action":@{@"type":@"ignore-previous-rules"}},
        @{@"trigger":@{@"url-filter":@"^blob:"},@"action":@{@"type":@"ignore-previous-rules"}},
        @{@"trigger":@{@"url-filter":@"^data:"},@"action":@{@"type":@"ignore-previous-rules"}}
    ];
}
static BOOL POFightingData(NSString *type, NSDictionary *data, NSDictionary *request) {
    if ([data isKindOfClass:NSDictionary.class] && request[@"providerVersion"] &&
        [@[@"ready",@"match-started",@"match-result"] containsObject:type] && ![data[@"providerVersion"] isEqual:request[@"providerVersion"]]) return NO;
    NSArray *identity = @[@"mode",@"p1Character",@"p2Character",@"stage",@"providerVersion"];
    if ([type isEqual:@"match-started"] || [type isEqual:@"match-result"]) {
        NSMutableArray *keys = [identity mutableCopy]; if ([type isEqual:@"match-result"]) [keys addObject:@"winnerSide"];
        NSArray *required=[type isEqual:@"match-result"]?keys:@[@"mode",@"providerVersion"];
        if (!POFightingKeys(data, keys, required) || ![data[@"mode"] isEqual:request[@"mode"]] || !POFightingText(data[@"providerVersion"],128,YES)) return NO;
        for (NSString *key in @[@"p1Character",@"p2Character",@"stage",@"providerVersion"])
            if (data[key] && !([type isEqual:@"match-started"] && [data[key] isKindOfClass:NSString.class] && ![data[key] length]) && !POFightingText(data[key], 128, YES)) return NO;
        return ![type isEqual:@"match-result"] || POFightingNumber(data[@"winnerSide"], 0, 2);
    }
    if ([type isEqual:@"ready"])
        return POFightingKeys(data, @[@"providerVersion",@"locale"], @[@"providerVersion",@"locale"]) && POFightingText(data[@"providerVersion"],128,YES) && [data[@"locale"] isEqual:@"zh-TW"];
    if ([type isEqual:@"room-created"])
        return [request[@"mode"] isEqual:@"online"] && [request[@"role"] isEqual:@"host"] &&
            POFightingKeys(data,@[@"roomCode"],@[@"roomCode"]) && POFightingText(data[@"roomCode"],64,YES);
    if ([type isEqual:@"closed"])
        return POFightingKeys(data,@[@"reason"],@[@"reason"]) && POFightingText(data[@"reason"],96,YES);
    if ([type isEqual:@"error"])
        return POFightingKeys(data,@[@"code",@"message"],@[@"code",@"message"]) && POFightingText(data[@"code"],96,YES) && POFightingText(data[@"message"],1024,NO);
    return NO;
}

