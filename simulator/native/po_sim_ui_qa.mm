// Separate simulator-only observer. Never changes the original bridge or WebView.
#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#include <godot_cpp/godot.hpp>
#include <godot_cpp/classes/ref_counted.hpp>
#include <godot_cpp/core/class_db.hpp>
#include <godot_cpp/variant/string.hpp>
using namespace godot;

class PoFightingUIKitQA:public RefCounted {
    GDCLASS(PoFightingUIKitQA,RefCounted)
    __weak UIWindow *baseline_window=nil;
    __weak UIViewController *baseline_root=nil;
    __weak UIView *baseline_view=nil;
    NSHashTable<UIView *> *initial_subviews=nil;
    NSUInteger initial_subview_count=0;
    BOOL captured=NO;
    static void find_webs(UIView *view,NSMutableArray<WKWebView *> *found,NSUInteger depth,NSUInteger &visited) {
        if(!view||depth>16||visited++>512)return;
        if([view isKindOfClass:WKWebView.class])[found addObject:(WKWebView *)view];
        for(UIView *child in view.subviews)find_webs(child,found,depth+1,visited);
    }
protected:
    static void _bind_methods(){ClassDB::bind_method(D_METHOD("snapshot","capture"),&PoFightingUIKitQA::snapshot);}
public:
    String snapshot(bool capture){
        __block NSDictionary *result=nil;
        auto inspect=^{
            UIWindow *window=nil;NSUInteger key_windows=0;
            for(UIScene *scene in UIApplication.sharedApplication.connectedScenes)
                if([scene isKindOfClass:UIWindowScene.class]&&scene.activationState==UISceneActivationStateForegroundActive)
                    for(UIWindow *candidate in ((UIWindowScene *)scene).windows)if(candidate.isKeyWindow){window=candidate;key_windows++;}
            UIViewController *root=window.rootViewController;
            if(capture&&!captured&&window&&root&&root.view.window){
                baseline_window=window;baseline_root=root;baseline_view=root.view;captured=YES;
                initial_subviews=[NSHashTable weakObjectsHashTable];for(UIView *view in root.view.subviews)[initial_subviews addObject:view];initial_subview_count=initial_subviews.count;
            }
            BOOL baseline_live=captured&&baseline_window&&baseline_root&&baseline_view&&window&&root;
            NSUInteger children=0;BOOL parent_matches=NO,surface_matches=NO,initial_attached=baseline_live&&initial_subviews.count==initial_subview_count;
            NSMutableArray<WKWebView *> *webs=[NSMutableArray new];NSUInteger visited=0;
            Class fighting=NSClassFromString(@"POFightingContainerController");
            for(UIViewController *child in root.childViewControllers)if(fighting&&[child isKindOfClass:fighting]){
                children++;parent_matches=child.parentViewController==root;surface_matches=child.view.superview==root.view;
                find_webs(child.view,webs,0,visited);
            }
            for(UIView *view in initial_subviews)if(view.superview!=baseline_view)initial_attached=NO;
            WKWebView *web=webs.count==1?webs[0]:nil;NSURL *url=web.URL;
            BOOL exact=url&&[url.absoluteString isEqualToString:@"https://onepiece-card-online.onrender.com/board-fighting/index.html"];
            result=@{@"baselineCaptured":@(captured),@"keyWindowFound":@(window!=nil),@"foregroundKeyWindowCount":@(key_windows),
                @"sameWindow":@(baseline_live&&window==baseline_window),@"sameRootController":@(baseline_live&&root==baseline_root),@"sameRootView":@(baseline_live&&root.view==baseline_view),
                @"originalViewStillInWindow":@(baseline_live&&baseline_view.window==baseline_window),@"initialSubviewsStillAttached":@(initial_attached),
                @"presentedController":@(root.presentedViewController!=nil),@"rootChildCount":@(root.childViewControllers.count),@"fightingChildCount":@(children),
                @"fightingChildParentIsRoot":@(parent_matches),@"fightingSurfaceInRootView":@(surface_matches),@"fightingWebViewCount":@(webs.count),
                @"websiteDataStorePersistent":web?@(web.configuration.websiteDataStore.persistent):(id)NSNull.null,@"entryIsExactFixedURL":@(exact),@"viewNodesInspected":@(visited)};
        };
        if(NSThread.isMainThread)inspect();else dispatch_sync(dispatch_get_main_queue(),inspect);
        NSData *raw=[NSJSONSerialization dataWithJSONObject:result?:@{} options:0 error:nil];NSString *json=[[NSString alloc] initWithData:raw encoding:NSUTF8StringEncoding];
        return String::utf8(json.UTF8String?:"{}");
    }
};
static void initialize(ModuleInitializationLevel level){if(level==MODULE_INITIALIZATION_LEVEL_SCENE)ClassDB::register_class<PoFightingUIKitQA>();}
static void terminate(ModuleInitializationLevel){}
extern "C" GDExtensionBool GDE_EXPORT po_sim_ui_qa_init(GDExtensionInterfaceGetProcAddress proc,GDExtensionClassLibraryPtr library,GDExtensionInitialization *initialization){
    GDExtensionBinding::InitObject init(proc,library,initialization);init.register_initializer(initialize);init.register_terminator(terminate);init.set_minimum_library_initialization_level(MODULE_INITIALIZATION_LEVEL_SCENE);return init.init();
}
