#import <Foundation/Foundation.h>
#import <WebKit/WebKit.h>
#include "../native/po_fighting_contract.h"
int main() { @autoreleasepool {
    __block BOOL done=NO,valid=NO;
    NSString *identifier=[@"po-fighting-policy-test-" stringByAppendingString:NSUUID.UUID.UUIDString];
    [[WKContentRuleListStore defaultStore] compileContentRuleListForIdentifier:identifier encodedContentRuleList:POFightingJSON(POFightingResourceRules()) completionHandler:^(WKContentRuleList *list,NSError *error){
        valid=list!=nil&&error==nil;done=YES;
        if(error)fprintf(stderr,"%s\n",error.localizedDescription.UTF8String);
        [[WKContentRuleListStore defaultStore] removeContentRuleListForIdentifier:identifier completionHandler:nil];
    }];
    NSDate *deadline=[NSDate dateWithTimeIntervalSinceNow:45];
    while(!done && deadline.timeIntervalSinceNow>0) [[NSRunLoop currentRunLoop] runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:.05]];
    if(!done||!valid){fprintf(stderr,"FAIL actual WebKit rule compilation\n");return 1;}
    puts("PASS actual WebKit content rule compilation");return 0;
} }
