#pragma once
#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#include <cmath>
#include "po_fighting_contract.h"
#include "po_fighting_bootstrap.h"
#include "po_fighting_ledger.h"

static NSString *const POFightingEntry = @"https://onepiece-card-online.onrender.com/board-fighting/index.html";
// Fixed provider/PeerJS origins are configured below; this is a policy
// capability flag, not a claim that an online iPhone match was tested.
static const BOOL POFightingOnlineConfigured = YES;

@class POFightingWebGame;
@class POFightingContainerController;
@interface POFightingMessageProxy : NSObject <WKScriptMessageHandler>
@property(nonatomic,weak) POFightingWebGame *owner;
@end

@interface POFightingWebGame : NSObject <WKNavigationDelegate,WKUIDelegate> {
    po_fighting::EventLedger _ledger;
}
@property(nonatomic,strong) UIView *surface;
@property(nonatomic,strong) WKWebView *web;
@property(nonatomic,strong) UILabel *status;
@property(nonatomic,strong) NSDictionary *request;
@property(nonatomic,strong) NSMutableSet<NSString *> *seen;
@property(nonatomic,strong) POFightingMessageProxy *messageProxy;
@property(nonatomic,strong) POFightingContainerController *containerController;
@property(nonatomic,weak) UIViewController *ownerController;
@property(nonatomic) BOOL active;
@property(nonatomic,copy) NSString *localOrigin;
@property(nonatomic,copy) NSString *localVersion;
@property(nonatomic,copy) NSURL *documentURL;
@property(nonatomic) BOOL localInstalled;
- (NSDictionary *)open:(NSDictionary *)request;
- (NSArray *)poll:(NSDictionary *)binding;
- (NSDictionary *)close:(NSDictionary *)binding;
- (NSDictionary *)updateRoom:(NSDictionary *)binding;
- (void)receive:(WKScriptMessage *)message;
- (void)closeReason:(NSString *)reason;
- (void)releaseInputs:(NSString *)reason;
- (void)finish;
@end

@interface POFightingContainerController : UIViewController
@property(nonatomic,weak) POFightingWebGame *owner;
@property(nonatomic) BOOL attached;
@property(nonatomic) BOOL visibleOnce;
@end

@implementation POFightingContainerController
- (void)didMoveToParentViewController:(UIViewController *)parent {
    [super didMoveToParentViewController:parent];BOOL detached=_attached&&!parent;_attached=parent!=nil;
    if(detached&&_owner.active)[_owner closeReason:@"owner-disappeared"];
}
- (void)viewDidAppear:(BOOL)animated { [super viewDidAppear:animated];_visibleOnce=YES; }
- (void)viewDidDisappear:(BOOL)animated { [super viewDidDisappear:animated];if(_visibleOnce&&_owner.active)[_owner closeReason:@"owner-disappeared"]; }
- (void)viewWillTransitionToSize:(CGSize)size withTransitionCoordinator:(id<UIViewControllerTransitionCoordinator>)coordinator {
    [super viewWillTransitionToSize:size withTransitionCoordinator:coordinator];[_owner releaseInputs:@"orientationchange"];
}
- (NSArray<UIKeyCommand *> *)keyCommands { return @[[UIKeyCommand keyCommandWithInput:UIKeyInputEscape modifierFlags:0 action:@selector(closeFighting:)]]; }
- (void)closeFighting:(UIKeyCommand *)command { [_owner finish]; }
@end

@implementation POFightingMessageProxy
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message { [_owner receive:message]; }
@end

@implementation POFightingWebGame
- (instancetype)init { if ((self=[super init])) { _seen=[NSMutableSet new]; } return self; }
- (BOOL)binding:(NSDictionary *)binding room:(BOOL)room {
    return POFightingBinding(_request,binding,room);
}
- (NSDictionary *)message:(NSString *)type data:(NSDictionary *)data {
    return @{@"protocol":@1,@"eventId":_request[@"eventId"],@"matchId":_request[@"matchId"],@"nonce":_request[@"nonce"],@"type":type,@"data":data};
}
- (void)enqueue:(NSString *)type data:(NSDictionary *)data {
    if (_request) _ledger.host_event(std::string(POFightingJSON([self message:type data:data]).UTF8String));
}
- (void)releaseInputs:(NSString *)reason {
    NSString *json=POFightingJSON(@{@"reason":reason});
    NSString *script=[NSString stringWithFormat:@"window.dispatchEvent(new CustomEvent('po-fighting-release-inputs',{detail:%@}));document.querySelectorAll('audio,video').forEach(m=>m.pause());",json];
    [_web evaluateJavaScript:script completionHandler:nil];[_web endEditing:YES];[_web resignFirstResponder];
}
- (void)closeReason:(NSString *)reason {
    if (!_active) return;
    NSString *closed=POFightingJSON([self message:@"closed" data:@{@"reason":reason}]);
    [self releaseInputs:reason];_active=NO;
    [[NSNotificationCenter defaultCenter] removeObserver:self];
    _containerController.owner=nil;
    if(_containerController.parentViewController)[_containerController willMoveToParentViewController:nil];
    [_web stopLoading];_web.navigationDelegate=nil;_web.UIDelegate=nil;
    [_web.configuration.userContentController removeScriptMessageHandlerForName:@"poFighting"];
    [_web.configuration.userContentController removeAllUserScripts];
    [_web removeFromSuperview];[_surface removeFromSuperview];
    if(_containerController.parentViewController)[_containerController removeFromParentViewController];
    _web=nil;_surface=nil;_status=nil;_messageProxy=nil;_containerController=nil;_ownerController=nil;
    // The parent Godot/root controller remains in place. Publish closed only
    // after its child view, WebView and handlers have actually been removed.
    _ledger.close(std::string(closed.UTF8String));_request=nil;
}
- (void)fail:(NSString *)code { if (!_active) return; [self enqueue:@"error" data:@{@"code":code,@"message":@"格鬥視窗無法繼續，請返回航海錄後重試。"}];[self closeReason:code]; }
- (void)finish { [self closeReason:@"native-close"]; }
- (void)inactive:(NSNotification *)notification { [self closeReason:@"app-inactive"]; }
- (void)rotated:(NSNotification *)notification { if (_active) [self releaseInputs:@"orientationchange"]; }
- (BOOL)matchesDocument:(NSURL *)url {
    return url && !url.user && !url.password && !url.query && !url.fragment && [url.absoluteString isEqual:_documentURL.absoluteString];
}
- (NSDictionary *)open:(NSDictionary *)request {
    if (!POFightingRequest(request)) return @{@"opened":@NO,@"error":@"invalid-request"};
    if (_active) return @{@"opened":@NO,@"error":@"opening-active"};
    NSString *version=request[@"providerVersion"];
    BOOL usesLocal=[version hasPrefix:@"opfa-install-v1:"];
    if(usesLocal && (!_localInstalled || !_localOrigin.length || ![version isEqual:_localVersion]))
        return @{@"opened":@NO,@"error":@"請先從下載管理安裝或修復 OPFA 格鬥素材。"};
    NSString *origin=usesLocal?_localOrigin:@"https://onepiece-card-online.onrender.com";
    _documentURL=[NSURL URLWithString:[origin stringByAppendingString:@"/board-fighting/index.html"]];
    if ([request[@"mode"] isEqual:@"online"] && !POFightingOnlineConfigured) return @{@"opened":@NO,@"error":@"online-signaling-unverified"};
    if (@available(iOS 11.0,*)) {} else { return @{@"opened":@NO,@"error":@"unsupported-webkit"}; }
    UIWindow *window=nil;
    for (UIScene *scene in UIApplication.sharedApplication.connectedScenes)
        if ([scene isKindOfClass:UIWindowScene.class] && scene.activationState==UISceneActivationStateForegroundActive)
            for (UIWindow *candidate in ((UIWindowScene *)scene).windows) if (candidate.isKeyWindow) window=candidate;
    if (!window) return @{@"opened":@NO,@"error":@"no-active-window"};
    UIViewController *owner=window.rootViewController;
    if(!owner||owner.presentedViewController||!owner.view.window)return @{@"opened":@NO,@"error":@"owner-unavailable"};
    NSMutableDictionary *bound=[request mutableCopy];bound[@"nonce"]=NSUUID.UUID.UUIDString;
    _request=[bound copy];[_seen removeAllObjects];_active=YES;
    _ledger.open({std::string([_request[@"eventId"] UTF8String]),std::string([_request[@"matchId"] UTF8String]),std::string([_request[@"nonce"] UTF8String])});
    _ownerController=owner;_containerController=[POFightingContainerController new];_containerController.owner=self;
    _surface=[[UIView alloc] initWithFrame:owner.view.bounds];_surface.autoresizingMask=UIViewAutoresizingFlexibleWidth|UIViewAutoresizingFlexibleHeight;
    _surface.backgroundColor=UIColor.blackColor;_containerController.view=_surface;
    [owner addChildViewController:_containerController];[owner.view addSubview:_surface];[_containerController didMoveToParentViewController:owner];
    _status=[UILabel new];_status.translatesAutoresizingMaskIntoConstraints=NO;_status.text=@"正在開啟格鬥場…";_status.textColor=UIColor.whiteColor;_status.textAlignment=NSTextAlignmentCenter;[_surface addSubview:_status];
    [NSLayoutConstraint activateConstraints:@[[_status.centerXAnchor constraintEqualToAnchor:_surface.centerXAnchor],[_status.centerYAnchor constraintEqualToAnchor:_surface.centerYAnchor]]];
    UIButton *close=[UIButton buttonWithType:UIButtonTypeSystem];close.translatesAutoresizingMaskIntoConstraints=NO;[close setTitle:@"返回航海錄" forState:UIControlStateNormal];[close setTitleColor:UIColor.whiteColor forState:UIControlStateNormal];close.backgroundColor=[UIColor colorWithWhite:0 alpha:.65];
    [close addTarget:self action:@selector(finish) forControlEvents:UIControlEventTouchUpInside];[_surface addSubview:close];
    [NSLayoutConstraint activateConstraints:@[[close.topAnchor constraintEqualToAnchor:_surface.safeAreaLayoutGuide.topAnchor constant:4],[close.trailingAnchor constraintEqualToAnchor:_surface.safeAreaLayoutGuide.trailingAnchor constant:-6],[close.widthAnchor constraintEqualToConstant:100],[close.heightAnchor constraintEqualToConstant:36]]];
    WKWebViewConfiguration *configuration=[WKWebViewConfiguration new];
    configuration.websiteDataStore=[WKWebsiteDataStore nonPersistentDataStore];configuration.processPool=[WKProcessPool new];
    configuration.allowsInlineMediaPlayback=YES;configuration.mediaTypesRequiringUserActionForPlayback=WKAudiovisualMediaTypeNone;
    configuration.applicationNameForUserAgent=@"PO_FIGHTING_IOS/1";
    NSString *bootstrap=[[NSString stringWithUTF8String:POFightingBootstrap] stringByReplacingOccurrencesOfString:@"__PO_FIGHTING_REQUEST__" withString:POFightingJSON(_request)];
    bootstrap=[bootstrap stringByReplacingOccurrencesOfString:@"__PO_FIGHTING_ORIGIN__" withString:[NSString stringWithFormat:@"'%@'",origin]];
    [configuration.userContentController addUserScript:[[WKUserScript alloc] initWithSource:bootstrap injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
    _messageProxy=[POFightingMessageProxy new];_messageProxy.owner=self;
    [configuration.userContentController addScriptMessageHandler:_messageProxy name:@"poFighting"];
    WKWebView *web=[[WKWebView alloc] initWithFrame:CGRectZero configuration:configuration];web.translatesAutoresizingMaskIntoConstraints=NO;web.navigationDelegate=self;web.UIDelegate=self;web.multipleTouchEnabled=YES;
    web.scrollView.scrollEnabled=NO;web.scrollView.bounces=NO;web.scrollView.contentInsetAdjustmentBehavior=UIScrollViewContentInsetAdjustmentNever;
    web.allowsBackForwardNavigationGestures=NO;_web=web;[_surface insertSubview:web atIndex:0];
    [NSLayoutConstraint activateConstraints:@[[web.topAnchor constraintEqualToAnchor:_surface.topAnchor],[web.leadingAnchor constraintEqualToAnchor:_surface.leadingAnchor],[web.trailingAnchor constraintEqualToAnchor:_surface.trailingAnchor],[web.bottomAnchor constraintEqualToAnchor:_surface.bottomAnchor]]];
    [[NSNotificationCenter defaultCenter] addObserver:self selector:@selector(inactive:) name:UIApplicationWillResignActiveNotification object:nil];
    [[NSNotificationCenter defaultCenter] addObserver:self selector:@selector(rotated:) name:UIDeviceOrientationDidChangeNotification object:nil];
    NSMutableArray *rules=[POFightingResourceRules() mutableCopy];
    if(usesLocal){
        NSIndexSet *remoteRules=[rules indexesOfObjectsPassingTest:^BOOL(NSDictionary *rule, NSUInteger index, BOOL *stop) {
            NSString *filter=rule[@"trigger"][@"url-filter"];
            if([filter containsString:@"onrender"] || [filter containsString:@"one-piexel"])return YES;
            return ![request[@"mode"] isEqual:@"online"] && [filter containsString:@"peerjs"];
        }];
        [rules removeObjectsAtIndexes:remoteRules];
        NSString *localFilter=[NSString stringWithFormat:@"^http://127[.]0[.]0[.]1:%@/board-fighting/",_documentURL.port];
        [rules addObject:@{@"trigger":@{@"url-filter":localFilter},@"action":@{@"type":@"ignore-previous-rules"}}];
    }
    NSString *nonce=_request[@"nonce"];__weak POFightingWebGame *weakSelf=self;
    [[WKContentRuleListStore defaultStore] compileContentRuleListForIdentifier:(usesLocal?@"po-fighting-local-v1":@"po-fighting-static-v1") encodedContentRuleList:POFightingJSON(rules) completionHandler:^(WKContentRuleList *list,NSError *error) {
        POFightingWebGame *owner=weakSelf;if (!owner.active || ![owner.request[@"nonce"] isEqual:nonce] || owner.web!=web) return;
        if (!list || error) { [owner fail:@"resource-policy-unavailable"];return; }
        [web.configuration.userContentController addContentRuleList:list];
        [web loadRequest:[NSURLRequest requestWithURL:owner.documentURL cachePolicy:NSURLRequestReloadIgnoringLocalCacheData timeoutInterval:30]];
    }];
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW,30*NSEC_PER_SEC),dispatch_get_main_queue(),^{
        POFightingWebGame *owner=weakSelf;if (owner.active && [owner.request[@"nonce"] isEqual:nonce] && ![owner.seen containsObject:@"ready"]) [owner fail:@"viewer-ready-timeout"];
    });
    return @{@"opened":@YES,@"nonce":nonce};
}
- (NSArray *)poll:(NSDictionary *)binding {
    if (!POFightingBindingShape(binding,NO)) return @[];
    auto messages=_ledger.poll({std::string([binding[@"eventId"] UTF8String]),std::string([binding[@"matchId"] UTF8String]),std::string([binding[@"nonce"] UTF8String])});
    NSMutableArray *batch=[NSMutableArray new];for(const auto &message:messages) {NSDictionary *value=POFightingParse([NSString stringWithUTF8String:message.c_str()]);if(value)[batch addObject:value];}return batch;
}
- (NSDictionary *)close:(NSDictionary *)binding {
    if (![self binding:binding room:NO]) return @{@"closed":@NO};
    BOOL existed=_active;[self closeReason:@"board-close"];return @{@"closed":@(existed)};
}
- (NSDictionary *)updateRoom:(NSDictionary *)binding {
    if (!_active || ![self binding:binding room:YES] || ![_request[@"mode"] isEqual:@"online"]) return @{@"updated":@NO};
    NSString *script=[NSString stringWithFormat:@"window.dispatchEvent(new CustomEvent('po-fighting-room-update',{detail:%@}));",POFightingJSON(binding)];
    [_web evaluateJavaScript:script completionHandler:nil];return @{@"updated":@YES};
}
- (void)receive:(WKScriptMessage *)message {
    if (!_active || ![message.name isEqual:@"poFighting"] || message.webView!=_web || !message.frameInfo.isMainFrame || ![self matchesDocument:message.frameInfo.request.URL] || ![self matchesDocument:_web.URL]) return;
    NSDictionary *value=POFightingParse(message.body);
    if (!POFightingKeys(value,@[@"protocol",@"eventId",@"matchId",@"nonce",@"type",@"data"],@[@"protocol",@"eventId",@"matchId",@"nonce",@"type",@"data"]) ||
        !POFightingNumber(value[@"protocol"],1,1) || ![value[@"eventId"] isEqual:_request[@"eventId"]] ||
        ![value[@"matchId"] isEqual:_request[@"matchId"]] || ![value[@"nonce"] isEqual:_request[@"nonce"]] ||
        !POFightingText(value[@"type"],32,YES) || !po_fighting::message_type(std::string([value[@"type"] UTF8String])) ||
        !POFightingData(value[@"type"],value[@"data"],_request)) return;
    NSString *type=value[@"type"];
    if ([@[@"ready",@"match-started",@"match-result"] containsObject:type]) { if ([_seen containsObject:type]) return;[_seen addObject:type]; }
    if ([type isEqual:@"closed"]) { [self closeReason:value[@"data"][@"reason"]?:@"viewer-close"];return; }
    if (!_ledger.push(std::string(POFightingJSON(value).UTF8String))) [self fail:@"message-queue-full"];
}
- (void)webView:(WKWebView *)web decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))handler {
    BOOL allowed=web==_web && action.targetFrame.isMainFrame && [self matchesDocument:action.request.URL];
    handler(allowed?WKNavigationActionPolicyAllow:WKNavigationActionPolicyCancel);
    if (!allowed && action.targetFrame.isMainFrame) [self fail:@"navigation-blocked"];
}
- (void)webView:(WKWebView *)web decidePolicyForNavigationResponse:(WKNavigationResponse *)response decisionHandler:(void (^)(WKNavigationResponsePolicy))handler {
    BOOL allowed=web==_web && response.isForMainFrame && [self matchesDocument:response.response.URL];
    handler(allowed?WKNavigationResponsePolicyAllow:WKNavigationResponsePolicyCancel);
    if (!allowed) [self fail:@"navigation-response-blocked"];
}
- (WKWebView *)webView:(WKWebView *)web createWebViewWithConfiguration:(WKWebViewConfiguration *)configuration forNavigationAction:(WKNavigationAction *)action windowFeatures:(WKWindowFeatures *)features { return nil; }
- (void)webView:(WKWebView *)web didFinishNavigation:(WKNavigation *)navigation { if (web==_web) _status.hidden=YES; }
- (void)webView:(WKWebView *)web didFailProvisionalNavigation:(WKNavigation *)navigation withError:(NSError *)error { if (web==_web && error.code!=NSURLErrorCancelled) [self fail:@"navigation-failed"]; }
- (void)webView:(WKWebView *)web didFailNavigation:(WKNavigation *)navigation withError:(NSError *)error { [self webView:web didFailProvisionalNavigation:navigation withError:error]; }
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)web { if (web==_web) [self fail:@"web-process-terminated"]; }
- (void)webView:(WKWebView *)web requestMediaCapturePermissionForOrigin:(WKSecurityOrigin *)origin initiatedByFrame:(WKFrameInfo *)frame type:(WKMediaCaptureType)type decisionHandler:(void (^)(WKPermissionDecision))handler API_AVAILABLE(ios(15.0)) { handler(WKPermissionDecisionDeny); }
- (void)dealloc { [[NSNotificationCenter defaultCenter] removeObserver:self]; }
@end
