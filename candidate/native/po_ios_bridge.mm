#import <Foundation/Foundation.h>
#import <Security/Security.h>
#import <UIKit/UIKit.h>
#import <AVFoundation/AVFoundation.h>
#include <cmath>
#include <functional>
#include <godot_cpp/godot.hpp>
#include <godot_cpp/classes/ref_counted.hpp>
#include <godot_cpp/core/class_db.hpp>
#include <godot_cpp/variant/string.hpp>
#include "po_marineford_store.h"
#include "po_ios_launcher.h"
#include "po_ios_web_game.h"
#include "po_ios_fighting.h"

using namespace godot;
static NSString *ns(const String &value) { return [NSString stringWithUTF8String:value.utf8().get_data()]; }
static String gs(NSString *value) { return String(value.UTF8String ?: ""); }
static String json(id value) {
    NSData *data=[NSJSONSerialization dataWithJSONObject:value options:0 error:nil];
    return gs(data ? [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding] : @"{\"ok\":false}");
}
static void ui(const std::function<void()> &fn) {
    if ([NSThread isMainThread]) fn(); else dispatch_sync(dispatch_get_main_queue(), ^{fn();});
}
static NSMutableDictionary *key_query(NSString *account) {
    return [@{(__bridge id)kSecClass:(__bridge id)kSecClassGenericPassword,
              (__bridge id)kSecAttrService:@"tw.rihdi.po.native.session.v1",
              (__bridge id)kSecAttrAccount:account} mutableCopy];
}
static NSDictionary *read_key(NSString *key, bool &ok) {
    NSMutableDictionary *query=key_query(key);
    query[(__bridge id)kSecReturnData]=@YES;
    query[(__bridge id)kSecMatchLimit]=(__bridge id)kSecMatchLimitOne;
    CFTypeRef raw=nullptr;
    OSStatus status=SecItemCopyMatching((__bridge CFDictionaryRef)query,&raw);
    ok=status==errSecSuccess||status==errSecItemNotFound;
    if(status==errSecItemNotFound)return @{};
    if(status!=errSecSuccess)return nil;
    NSData *data=CFBridgingRelease(raw);
    id result=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    ok=[result isKindOfClass:[NSDictionary class]];
    return ok ? result : nil;
}
static bool save_key(NSString *key, NSDictionary *value) {
    NSData *data=[NSJSONSerialization dataWithJSONObject:value options:0 error:nil];
    if(!data)return false;
    NSMutableDictionary *query=key_query(key);
    NSDictionary *attributes=@{(__bridge id)kSecValueData:data,
        (__bridge id)kSecAttrAccessible:(__bridge id)kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly};
    OSStatus status=SecItemUpdate((__bridge CFDictionaryRef)query,(__bridge CFDictionaryRef)attributes);
    if(status==errSecItemNotFound){[query addEntriesFromDictionary:attributes];status=SecItemAdd((__bridge CFDictionaryRef)query,nullptr);}
    return status==errSecSuccess;
}

@interface POVideoSurface : UIView
@property(nonatomic,strong) AVPlayer *player;
@property(nonatomic,strong) AVPlayerLayer *video;
@property(nonatomic,strong) UILabel *caption;
@property(nonatomic,strong) UILabel *kicker;
@property(nonatomic,strong) CAGradientLayer *shade;
@property(nonatomic,strong) CAGradientLayer *vignette;
@property(nonatomic) BOOL futureSight;
@property(nonatomic) BOOL started;
@property(nonatomic) BOOL ended;
@property(nonatomic) BOOL seeking;
@property(nonatomic) double startSeconds;
@end
@implementation POVideoSurface
- (void)finished:(NSNotification *)notification { if(notification.object==self.player.currentItem)self.ended=YES; }
- (void)dealloc { [[NSNotificationCenter defaultCenter] removeObserver:self]; }
- (void)layoutSubviews {
    [super layoutSubviews]; self.video.frame=self.bounds;
    CGFloat scale=MIN(self.bounds.size.width/960.0,self.bounds.size.height/432.0);
    self.shade.frame=self.bounds;self.vignette.frame=self.bounds;
    self.caption.frame=CGRectMake(24*scale,self.bounds.size.height-84*scale,self.bounds.size.width-48*scale,60*scale);
    self.kicker.frame=CGRectMake(24*scale,self.bounds.size.height-113*scale,self.bounds.size.width-48*scale,24*scale);
    if(self.futureSight){
        NSShadow *shadow=[[NSShadow alloc] init];shadow.shadowColor=UIColor.blackColor;shadow.shadowBlurRadius=14*scale;shadow.shadowOffset=CGSizeMake(0,3*scale);
        NSString *title=self.caption.text?:@"";
        self.caption.attributedText=[[NSAttributedString alloc] initWithString:title attributes:@{NSFontAttributeName:[UIFont boldSystemFontOfSize:42*scale],NSKernAttributeName:@(5.04*scale),NSShadowAttributeName:shadow}];
        self.kicker.attributedText=[[NSAttributedString alloc] initWithString:@"見聞色霸氣" attributes:@{NSFontAttributeName:[UIFont boldSystemFontOfSize:16*scale],NSKernAttributeName:@(5.12*scale),NSShadowAttributeName:shadow}];
    }
}
@end

class PoIOSBridge : public RefCounted {
    GDCLASS(PoIOSBridge,RefCounted);
    __strong POVideoSurface *surface=nil;
    __strong PODownloader *downloader=nil;
    __strong POLauncher *launcher=nil;
    __strong POWebGame *webGame=nil;
    __strong POFightingWebGame *fighting=nil;
    __strong POMarinefordStore *marineford=nil;
    __strong NSString *marinefordSharedRoot=nil;
protected:
    static void _bind_methods() {
        ClassDB::bind_method(D_METHOD("session_request","method","arguments"),&PoIOSBridge::session_request);
        ClassDB::bind_method(D_METHOD("display_scale"),&PoIOSBridge::display_scale);
        ClassDB::bind_method(D_METHOD("video_play","configuration"),&PoIOSBridge::video_play);
        ClassDB::bind_method(D_METHOD("video_pause"),&PoIOSBridge::video_pause);
        ClassDB::bind_method(D_METHOD("video_remove"),&PoIOSBridge::video_remove);
        ClassDB::bind_method(D_METHOD("video_opacity","value"),&PoIOSBridge::video_opacity);
        ClassDB::bind_method(D_METHOD("video_volume","value"),&PoIOSBridge::video_volume);
        ClassDB::bind_method(D_METHOD("video_state"),&PoIOSBridge::video_state);
        ClassDB::bind_method(D_METHOD("download_begin","identifier","digest","destination","size"),&PoIOSBridge::download_begin);
        ClassDB::bind_method(D_METHOD("opfa_exclude_from_backup","directory"),&PoIOSBridge::opfa_exclude_from_backup);
        ClassDB::bind_method(D_METHOD("download_opfa_begin","identifier","digest","destination","size","engine"),&PoIOSBridge::download_opfa_begin);
        ClassDB::bind_method(D_METHOD("download_poll","identifier"),&PoIOSBridge::download_poll);
        ClassDB::bind_method(D_METHOD("download_forget","identifier"),&PoIOSBridge::download_forget);
        ClassDB::bind_method(D_METHOD("launcher_show","reload"),&PoIOSBridge::launcher_show);
        ClassDB::bind_method(D_METHOD("launcher_hide"),&PoIOSBridge::launcher_hide);
        ClassDB::bind_method(D_METHOD("launcher_games_changed"),&PoIOSBridge::launcher_games_changed);
        ClassDB::bind_method(D_METHOD("launcher_game_failed"),&PoIOSBridge::launcher_game_failed);
        ClassDB::bind_method(D_METHOD("launcher_requests"),&PoIOSBridge::launcher_requests);
        ClassDB::bind_method(D_METHOD("launcher_reply","identifier","result"),&PoIOSBridge::launcher_reply);
        ClassDB::bind_method(D_METHOD("web_game_open","game_id"),&PoIOSBridge::web_game_open);
        ClassDB::bind_method(D_METHOD("web_game_active"),&PoIOSBridge::web_game_active);
        ClassDB::bind_method(D_METHOD("fighting_available"),&PoIOSBridge::fighting_available);
        ClassDB::bind_method(D_METHOD("fighting_set_local_pack","origin","version","installed"),&PoIOSBridge::fighting_set_local_pack);
        ClassDB::bind_method(D_METHOD("fighting_online_active"),&PoIOSBridge::fighting_online_active);
        ClassDB::bind_method(D_METHOD("fighting_open","request_json"),&PoIOSBridge::fighting_open);
        ClassDB::bind_method(D_METHOD("fighting_poll","binding_json"),&PoIOSBridge::fighting_poll);
        ClassDB::bind_method(D_METHOD("fighting_close","binding_json"),&PoIOSBridge::fighting_close);
        ClassDB::bind_method(D_METHOD("fighting_update_room","binding_json"),&PoIOSBridge::fighting_update_room);
        ClassDB::bind_method(D_METHOD("fighting_active"),&PoIOSBridge::fighting_active);
        ClassDB::bind_method(D_METHOD("marineford_request","method"),&PoIOSBridge::marineford_request);
        ClassDB::bind_method(D_METHOD("marineford_shared_media","root"),&PoIOSBridge::marineford_shared_media);
        ClassDB::bind_method(D_METHOD("open_settings"),&PoIOSBridge::open_settings);
        ClassDB::bind_method(D_METHOD("share_png","base64"),&PoIOSBridge::share_png);
    }
public:
    bool share_png(const String &base64) {
        if(base64.length()>16*1024*1024)return false;
        NSData *bytes=[[NSData alloc] initWithBase64EncodedString:ns(base64) options:0];
        UIImage *image=bytes?[UIImage imageWithData:bytes]:nil;if(!image||image.size.width>4096||image.size.height>4096)return false;
        bool opened=false;ui([&]{
            UIViewController *controller=nil;
            for(UIScene *scene in UIApplication.sharedApplication.connectedScenes)
                if([scene isKindOfClass:UIWindowScene.class]&&scene.activationState==UISceneActivationStateForegroundActive)
                    for(UIWindow *window in ((UIWindowScene *)scene).windows)if(window.isKeyWindow)controller=window.rootViewController;
            while(controller.presentedViewController)controller=controller.presentedViewController;
            if(!controller)return;
            UIActivityViewController *share=[[UIActivityViewController alloc] initWithActivityItems:@[image] applicationActivities:nil];
            share.popoverPresentationController.sourceView=controller.view;
            share.popoverPresentationController.sourceRect=CGRectMake(CGRectGetMidX(controller.view.bounds),CGRectGetMidY(controller.view.bounds),1,1);
            [controller presentViewController:share animated:YES completion:nil];opened=true;
        });return opened;
    }
    ~PoIOSBridge() override { [downloader close]; video_remove(); ui([&]{[fighting closeReason:@"host-dispose"];fighting=nil;[marineford close];marineford=nil;[webGame close];webGame=nil;[launcher close];launcher=nil;}); }
    void fighting_set_local_pack(const String &origin,const String &version,bool installed){
        NSString *address=ns(origin),*provider=ns(version);
        if(address.length&&[address rangeOfString:@"^http://127[.]0[.]0[.]1:[0-9]{1,5}\\z" options:NSRegularExpressionSearch].location==NSNotFound)return;
        NSURL *parsed=[NSURL URLWithString:address];
        if(installed&&(!parsed.port||parsed.port.intValue<1||parsed.port.intValue>65535||![provider hasPrefix:@"opfa-install-v1:"]||provider.length>128))return;
        ui([&]{
            if(!fighting)fighting=[POFightingWebGame new];
            fighting.localOrigin=address;fighting.localVersion=provider;fighting.localInstalled=installed;
        });
    }
    bool fighting_online_active(){bool value=false;ui([&]{value=fighting.active&&[fighting.request[@"mode"] isEqual:@"online"];});return value;}
    bool fighting_available(){if(@available(iOS 11.0,*))return true;return false;}
    bool fighting_active(){bool value=false;ui([&]{value=fighting.active;});return value;}
    String fighting_open(const String &request_json){
        NSDictionary *request=POFightingParse(ns(request_json));String value;
        ui([&]{
            if(webGame.gameId.length){value=json(@{@"opened":@NO,@"error":@"another-game-active"});return;}
            if(!fighting)fighting=[POFightingWebGame new];
            value=json([fighting open:request]);
        });return value;
    }
    String fighting_poll(const String &binding_json){
        NSDictionary *binding=POFightingParse(ns(binding_json));String value;
        ui([&]{value=json([fighting poll:binding]?:@[]);});return value;
    }
    String fighting_close(const String &binding_json){
        NSDictionary *binding=POFightingParse(ns(binding_json));String value;
        ui([&]{value=json([fighting close:binding]?:@{@"closed":@NO});});return value;
    }
    String fighting_update_room(const String &binding_json){
        NSDictionary *binding=POFightingParse(ns(binding_json));String value;
        ui([&]{value=json([fighting updateRoom:binding]?:@{@"updated":@NO});});return value;
    }
    String web_game_active(){String value;ui([&]{value=gs(webGame.gameId);});return value;}
    void marineford_shared_media(const String &root) {
        NSString *path=ns(root).stringByStandardizingPath;
        if([path hasPrefix:[NSHomeDirectory().stringByStandardizingPath stringByAppendingString:@"/"]])
            ui([&]{if(!marineford)marinefordSharedRoot=path;});
    }
    POMarinefordStore *marineford_store() {
        if(!marineford){
            NSURL *support=[NSFileManager.defaultManager URLsForDirectory:NSApplicationSupportDirectory
                inDomains:NSUserDomainMask].firstObject;
            NSString *root=[support URLByAppendingPathComponent:@"po-marineford-media-v1" isDirectory:YES].path;
            if(!root.length)return nil;
            marineford=[[POMarinefordStore alloc] initWithRoot:root transport:[PODownloader new]];
            marineford.sharedRoot=marinefordSharedRoot;
            __weak POLauncher *retainedLauncher=launcher;
            marineford.changed=^{[retainedLauncher notifyGameState];};
        }
        return marineford;
    }
    String marineford_request(const String &method) {
        String result;
        ui([&]{
            POMarinefordStore *store=marineford_store();
            if(method=="state"){
                [store refresh];
                result=json([store state]?:@{@"status":@"error",@"message":@"無法讀取 App 素材儲存空間。"});
                return;
            }
            BOOL active=[webGame.gameId isEqual:@"marineford"];
            BOOL ok=(method=="installGame"&&!active&&[store install])||
                (method=="cancelInstall"&&[store cancel])||
                (method=="uninstallGame"&&!active&&[store uninstall]);
            result=json(ok?@{@"ok":@YES}:@{@"ok":@NO,@"error":active?@"請先結束遊戲。":@"素材處理中，請稍後再試。"});
        });
        return result;
    }
    bool web_game_open(const String &game_id){
        if(fighting_active())return false;
        bool ok=false;NSDictionary *session=read_key(@"session",ok);if(!ok)return false;
        NSDictionary *device=read_key(@"device",ok);if(!ok)return false;
        bool opened=false;ui([&]{
            if(!webGame){webGame=[POWebGame new];__weak POLauncher *retainedLauncher=launcher;webGame.returnToLauncher=^{[retainedLauncher show:NO];};}
            NSString *game=ns(game_id);
            if([game isEqual:@"marineford"]&&!webGame.web){
                if(webGame.gameId.length)return;
                __weak POWebGame *target=webGame;
                __weak POLauncher *source=launcher;
                NSDictionary *retainedSession=session;
                NSString *deviceId=device[@"deviceId"];
                POMarinefordStore *programStore=marineford_store();
                opened=[programStore prepareLaunch:^(POMarinefordScheme *scheme){
                    POWebGame *view=target;
                    if(![view.gameId isEqual:@"marineford"]||view.web)return;
                    view.gameId=nil;
                    if(scheme&&[view open:game session:retainedSession device:deviceId marinefordAssets:scheme]){
                        __weak POMarinefordStore *store=programStore;
                        NSDictionary *runningPackage=scheme.package;
                        view.revalidateProgram=^(void (^completion)(BOOL)){
                            BOOL began=[store prepareLaunchPackage:runningPackage completion:^(POMarinefordScheme *verified){completion(verified!=nil);}];
                            if(!began)completion(NO);
                        };
                        [source hide];
                    }else if(scheme)
                        [source notifyGameLaunchFailed];
                }];
                if(opened)webGame.gameId=game;
            }else{
                opened=[webGame open:game session:session device:device[@"deviceId"] marinefordAssets:nil];
                if(opened)[launcher hide];
            }
        });return opened;
    }
    bool open_settings(){bool available=false;ui([&]{NSURL *url=[NSURL URLWithString:UIApplicationOpenSettingsURLString];available=[UIApplication.sharedApplication canOpenURL:url];if(available)[UIApplication.sharedApplication openURL:url options:@{} completionHandler:nil];});return available;}
    bool launcher_show(bool reload){bool ok=false;ui([&]{[fighting closeReason:@"launcher-return"];if(!launcher)launcher=[POLauncher new];ok=[launcher show:reload];});return ok;}
    void launcher_hide(){ui([&]{[launcher hide];});}
    void launcher_games_changed(){ui([&]{[launcher notifyGameState];});}
    void launcher_game_failed(){ui([&]{[launcher notifyGameLaunchFailed];});}
    String launcher_requests(){String value;ui([&]{value=json([launcher takeRequests]?:@[]);});return value;}
    void launcher_reply(const String &identifier,const String &result){
        id parsed=[NSJSONSerialization JSONObjectWithData:[ns(result) dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
        if(![parsed isKindOfClass:NSDictionary.class])return;
        ui([&]{[launcher reply:ns(identifier) result:parsed];});
    }
    bool download_begin(const String &identifier,const String &digest,const String &destination,int64_t size){
        if(!downloader)downloader=[[PODownloader alloc] init];
        return [downloader begin:ns(identifier) digest:ns(digest) destination:ns(destination) size:size];
    }
    bool opfa_exclude_from_backup(const String &directory){
        NSString *folder=[ns(directory) stringByStandardizingPath];
        if(![folder hasPrefix:[NSHomeDirectory().stringByStandardizingPath stringByAppendingString:@"/"]]||
           ![folder hasSuffix:@"/po-opfa-assets/v1"])return false;
        return [[NSURL fileURLWithPath:folder isDirectory:YES] setResourceValue:@YES forKey:NSURLIsExcludedFromBackupKey error:nullptr];
    }
    bool download_opfa_begin(const String &identifier,const String &digest,const String &destination,int64_t size,bool engine){
        NSString *sha=ns(digest);
        if(sha.length!=64||[sha rangeOfString:@"^[a-f0-9]{64}\\z" options:NSRegularExpressionSearch].location==NSNotFound)return false;
        NSString *relative=[NSString stringWithFormat:@"/po-opfa-assets/v1/blobs/sha256/%@/%@.part",[sha substringToIndex:2],sha];
        NSString *file=[ns(destination) stringByStandardizingPath];
        if(![file hasSuffix:relative])return false;
        if(!downloader)downloader=[[PODownloader alloc] init];
        if(!engine)return [downloader begin:ns(identifier) digest:sha destination:file size:size];
        NSString *address=[@"https://game-assets.rihdi.tw/board-fighting/ikemen/sha256/" stringByAppendingString:sha];
        return [downloader beginURL:address identifier:ns(identifier) destination:file limit:size exact:YES];
    }
    String download_poll(const String &identifier){return json([downloader poll:ns(identifier)]?:@{@"state":@"failed"});}
    void download_forget(const String &identifier){[downloader forget:ns(identifier)];}
    String session_request(const String &method,const String &arguments) {
        NSDictionary *failure=@{@"ok":@NO,@"error":@"secure_storage_unavailable"};
        if(arguments.length()>131072)return json(failure);
        id input=[NSJSONSerialization JSONObjectWithData:[ns(arguments) dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
        if(![input isKindOfClass:[NSDictionary class]])return json(failure);
        bool ok=false;
        if(method=="getNativeState") {
            NSDictionary *device=read_key(@"device",ok);if(!ok)return json(failure);
            if(!device[@"deviceId"]){device=@{@"deviceId":[@"ios-" stringByAppendingString:NSUUID.UUID.UUIDString]};if(!save_key(@"device",device))return json(failure);}
            NSDictionary *session=read_key(@"session",ok);if(!ok)return json(failure);
            return json(@{@"ok":@YES,@"account":session[@"account"]?:NSNull.null,@"secret":session[@"secret"]?:@"",
                @"appVersion":[@"iOS " stringByAppendingString:[NSBundle.mainBundle objectForInfoDictionaryKey:@"CFBundleVersion"]?:@""],
                @"deviceId":device[@"deviceId"],@"preferences":@{@"gameDisplayMode":@"fullscreen",@"minimizeToTrayOnGameLaunch":@NO}});
        }
        if(method=="saveSession") {
            NSDictionary *account=input[@"account"];NSString *secret=input[@"secret"];
            if(![account isKindOfClass:NSDictionary.class]||![secret isKindOfClass:NSString.class]||secret.length==0||secret.length>8192)return json(failure);
            NSMutableDictionary *clean=[NSMutableDictionary dictionary];
            for(NSString *field in @[@"username",@"userId",@"name",@"avatar",@"launcherAvatar",@"title",@"coins",@"needsDisplayName"]){if(account[field])clean[field]=account[field];}
            return json(save_key(@"session",@{@"account":clean,@"secret":secret})?@{@"ok":@YES}:failure);
        }
        if(method=="clearSession") {
            ui([&]{[webGame close];});
            OSStatus result=SecItemDelete((__bridge CFDictionaryRef)key_query(@"session"));
            return json(result==errSecSuccess||result==errSecItemNotFound ? @{@"ok":@YES}:failure);
        }
        return json(failure);
    }
    double display_scale() { double value=1;ui([&]{value=UIScreen.mainScreen.scale;});return value; }
    bool video_play(const String &configuration) {
        id config=[NSJSONSerialization JSONObjectWithData:[ns(configuration) dataUsingEncoding:NSUTF8StringEncoding] options:0 error:nil];
        if(![config isKindOfClass:NSDictionary.class]||![config[@"file"] isKindOfClass:NSString.class])return false;
        NSString *path=[config[@"file"] stringByStandardizingPath];
        if(![path hasPrefix:[NSHomeDirectory() stringByAppendingString:@"/"]]||![[NSFileManager defaultManager] fileExistsAtPath:path])return false;
        bool success=false;
        ui([&]{
            UIWindow *window=nil;
            for(UIScene *scene in UIApplication.sharedApplication.connectedScenes){
                if([scene isKindOfClass:UIWindowScene.class] && scene.activationState==UISceneActivationStateForegroundActive){
                    for(UIWindow *candidate in ((UIWindowScene *)scene).windows)if(candidate.isKeyWindow){window=candidate;break;}
                }
            }
            if(!window)return;
            [surface.player pause];[surface removeFromSuperview];
            surface=[[POVideoSurface alloc] initWithFrame:window.bounds];
            surface.userInteractionEnabled=NO;surface.backgroundColor=UIColor.blackColor;
            surface.autoresizingMask=UIViewAutoresizingFlexibleWidth|UIViewAutoresizingFlexibleHeight;
            surface.player=[AVPlayer playerWithURL:[NSURL fileURLWithPath:path]];
            [[NSNotificationCenter defaultCenter] addObserver:surface selector:@selector(finished:) name:AVPlayerItemDidPlayToEndTimeNotification object:surface.player.currentItem];
            surface.player.muted=[config[@"muted"] boolValue];
            surface.video=[AVPlayerLayer playerLayerWithPlayer:surface.player];
            surface.video.videoGravity=[config[@"cover"] boolValue]?AVLayerVideoGravityResizeAspectFill:AVLayerVideoGravityResizeAspect;
            [surface.layer addSublayer:surface.video];
            surface.futureSight=[config[@"futureSight"] boolValue];
            if(surface.futureSight){
                surface.shade=[CAGradientLayer layer];
                surface.shade.colors=@[(id)[UIColor colorWithWhite:0 alpha:87.0/255].CGColor,(id)UIColor.clearColor.CGColor,(id)UIColor.clearColor.CGColor,(id)[UIColor colorWithWhite:0 alpha:209.0/255].CGColor];
                surface.shade.locations=@[@0,@0.26,@0.68,@1];[surface.layer addSublayer:surface.shade];
                surface.vignette=[CAGradientLayer layer];surface.vignette.type=kCAGradientLayerRadial;
                surface.vignette.startPoint=CGPointMake(0.5,0.44);surface.vignette.endPoint=CGPointMake(1,1);
                surface.vignette.colors=@[(id)UIColor.clearColor.CGColor,(id)UIColor.clearColor.CGColor,(id)[UIColor colorWithRed:38.0/255 green:0 blue:16.0/255 alpha:0.2].CGColor,(id)[UIColor colorWithRed:2.0/255 green:0 blue:7.0/255 alpha:209.0/255].CGColor];
                surface.vignette.locations=@[@0,@0.36,@0.68,@1];[surface.layer addSublayer:surface.vignette];
            }
            surface.caption=[[UILabel alloc] initWithFrame:CGRectZero];
            surface.caption.text=[config[@"title"] isKindOfClass:NSString.class]?config[@"title"]:@"";
            surface.caption.textColor=UIColor.whiteColor;surface.caption.textAlignment=NSTextAlignmentCenter;
            surface.caption.font=[UIFont boldSystemFontOfSize:20];surface.caption.numberOfLines=2;
            [surface addSubview:surface.caption];
            surface.kicker=[[UILabel alloc] initWithFrame:CGRectZero];surface.kicker.textAlignment=NSTextAlignmentCenter;
            surface.kicker.textColor=[UIColor colorWithRed:1 green:142.0/255 blue:168.0/255 alpha:1];
            [surface addSubview:surface.kicker];
            surface.startSeconds=MAX(0,[config[@"start"] doubleValue]);surface.seeking=YES;
            [window addSubview:surface];[surface setNeedsLayout];success=true;
        });
        return success;
    }
    void video_pause(){ui([&]{[surface.player pause];});}
    void video_remove(){ui([&]{[surface.player pause];[surface removeFromSuperview];surface=nil;});}
    void video_opacity(double value){ui([&]{surface.alpha=MAX(0,MIN(1,value));});}
    void video_volume(double value){ui([&]{surface.player.volume=MAX(0,MIN(1,value));});}
    String video_state(){
        NSDictionary *state=@{@"readyState":@0};
        ui([&]{
            if(!surface)return;
            AVPlayer *player=surface.player;AVPlayerItem *item=player.currentItem;
            bool ready=item.status==AVPlayerItemStatusReadyToPlay;
            double duration=CMTimeGetSeconds(item.duration);if(!std::isfinite(duration))duration=0;
            if(ready&&surface.seeking){surface.seeking=NO;[player seekToTime:CMTimeMakeWithSeconds(MIN(surface.startSeconds,MAX(0,duration-0.1)),600)];[player play];}
            double position=CMTimeGetSeconds(player.currentTime);if(!std::isfinite(position))position=0;
            if(player.timeControlStatus==AVPlayerTimeControlStatusPlaying)surface.started=YES;
            bool ended=surface.ended;
            state=@{@"duration":@(duration),@"currentTime":@(position),@"width":@(item.presentationSize.width),@"height":@(item.presentationSize.height),
                @"readyState":@(ready?4:0),@"paused":@(player.rate==0),@"started":@(surface.started),@"ended":@(ended),@"failed":@(item.status==AVPlayerItemStatusFailed)};
        });
        return json(state);
    }
};

static void initialize(ModuleInitializationLevel level){if(level==MODULE_INITIALIZATION_LEVEL_SCENE)ClassDB::register_class<PoIOSBridge>();}
static void terminate(ModuleInitializationLevel){}
extern "C" GDExtensionBool GDE_EXPORT po_ios_bridge_init(GDExtensionInterfaceGetProcAddress get_proc,GDExtensionClassLibraryPtr library,GDExtensionInitialization *initialization){
    GDExtensionBinding::InitObject init(get_proc,library,initialization);
    init.register_initializer(initialize);init.register_terminator(terminate);init.set_minimum_library_initialization_level(MODULE_INITIALIZATION_LEVEL_SCENE);return init.init();
}
