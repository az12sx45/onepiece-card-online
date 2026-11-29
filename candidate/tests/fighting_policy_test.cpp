#include "../native/po_fighting_policy.h"
#include <iostream>
static unsigned checks=0;
#define CHECK(test) do {++checks;if(!(test)){std::cerr << "FAIL line " << __LINE__ << "\n";return 1;}} while(false)
int main() {
    using namespace po_fighting;
    CHECK(identifier("event-1:match.2_native"));CHECK(!identifier(""));CHECK(!identifier("../x/y"));
    CHECK(!identifier(std::string(97,'x')));CHECK(!identifier("a\nb"));CHECK(!identifier("room?secret=x"));
    for(const char *s:{"online","local","versusCpu","cpuVsCpu"})CHECK(mode(s));
    CHECK(!mode("ranked"));CHECK(!mode("ONLINE"));CHECK(role("host"));CHECK(role("guest"));CHECK(role("spectator"));CHECK(!role("admin"));
    for(const char *s:{"ready","room-created","match-started","match-result","closed","error"})CHECK(message_type(s));
    CHECK(!message_type("BOARD_GAME_STATE"));CHECK(!message_type("executeJavaScript"));
    CHECK(winner(0));CHECK(winner(1));CHECK(winner(2));CHECK(!winner(-1));CHECK(!winner(3));
    CHECK(owned_entry("https","onepiece-card-online.onrender.com",0,"/board-fighting/index.html",false,false));
    CHECK(owned_entry("https","onepiece-card-online.onrender.com",443,"/board-fighting/index.html",false,false));
    CHECK(!owned_entry("http","onepiece-card-online.onrender.com",0,"/board-fighting/index.html",false,false));
    CHECK(!owned_entry("https","onepiece-card-online.onrender.com.evil.test",0,"/board-fighting/index.html",false,false));
    CHECK(!owned_entry("https","onepiece-card-online.onrender.com",444,"/board-fighting/index.html",false,false));
    CHECK(!owned_entry("https","onepiece-card-online.onrender.com",0,"/start.html",false,false));
    CHECK(!owned_entry("https","onepiece-card-online.onrender.com",0,"/board-fighting/index.html",true,false));
    CHECK(!owned_entry("https","onepiece-card-online.onrender.com",0,"/board-fighting/index.html",false,true));
    CHECK(resource_url("https","onepiece-card-online.onrender.com",443,"/board-fighting/client.js",false));
    CHECK(!resource_url("https","onepiece-card-online.onrender.com",443,"/api/session",false));
    CHECK(resource_url("https","onepiece-card-online.onrender.com",443,"/api/board-fighting/provider",false));
    CHECK(!resource_url("https","onepiece-card-online.onrender.com",443,"/api/board-fighting/provider-other",false));
    CHECK(!resource_url("https","onepiece-card-online.onrender.com",443,"/board-fighting-evil/client.js",false));
    CHECK(resource_url("https","www.one-piexel.gg",443,"/api/ice",false));
    CHECK(resource_url("https","www.one-piexel.gg",0,"/assets/core.js",false));
    CHECK(!resource_url("http","www.one-piexel.gg",80,"/assets/core.js",false));
    CHECK(!resource_url("https","www.one-piexel.gg.evil.test",443,"/assets/core.js",false));
    CHECK(!resource_url("https","www.one-piexel.gg",443,"/assets/core.js",true));
    CHECK(resource_url("https","0.peerjs.com",443,"/peerjs/id",false));
    CHECK(resource_url("wss","0.peerjs.com",443,"/peerjs",false));
    CHECK(!resource_url("wss","0.peerjs.com",444,"/peerjs",false));
    CHECK(!resource_url("https","0.peerjs.com",443,"/peerjs-evil",false));
    CHECK(!resource_url("ws","0.peerjs.com",443,"/peerjs",false));
    CHECK(!resource_url("wss","unknown.test",443,"/peerjs",false));
    CHECK(resource_url("blob","",0,"",false));CHECK(resource_url("data","",0,"",false));
    CHECK(!resource_url("file","",0,"/private/secret",false));CHECK(!resource_url("javascript","",0,"",false));
    std::cout << "PASS " << checks << " compiled native policy checks\n";
}
