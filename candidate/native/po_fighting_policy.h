#pragma once
#include <string>

// Shared by the Objective-C++ implementation and the host-independent native
// policy test. This is a capability boundary, not verification of a winner.
namespace po_fighting {
constexpr unsigned maximum_json_bytes = 8192;
constexpr unsigned maximum_queue_entries = 64;
inline bool identifier(const std::string &s, unsigned maximum = 96) {
    if (s.empty() || s.size() > maximum) return false;
    for (unsigned char c : s)
        if (!((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
              (c >= '0' && c <= '9') || c == '-' || c == '_' || c == '.' || c == ':')) return false;
    return true;
}
inline bool mode(const std::string &s) {
    return s == "online" || s == "local" || s == "versusCpu" || s == "cpuVsCpu";
}
inline bool role(const std::string &s) { return s == "host" || s == "guest" || s == "spectator"; }
inline bool message_type(const std::string &s) {
    return s == "ready" || s == "room-created" || s == "match-started" ||
           s == "match-result" || s == "closed" || s == "error";
}
inline bool winner(int side) { return side >= 0 && side <= 2; }
inline bool owned_entry(const std::string &scheme, const std::string &host,
                        int port, const std::string &path, bool credentials,
                        bool query) {
    return scheme == "https" && host == "onepiece-card-online.onrender.com" &&
           (port == 0 || port == 443) && path == "/board-fighting/index.html" &&
           !credentials && !query;
}
inline bool resource_url(const std::string &scheme, const std::string &host,
                         int port, const std::string &path, bool credentials) {
    if (credentials) return false;
    if (scheme == "blob" || scheme == "data") return true;
    if (port != 0 && port != 443) return false;
    if (host == "0.peerjs.com" && (scheme == "https" || scheme == "wss"))
        return path == "/peerjs" || path.rfind("/peerjs/", 0) == 0;
    if (scheme != "https") return false;
    return (host == "onepiece-card-online.onrender.com" &&
           (path.rfind("/board-fighting/", 0) == 0 || path == "/api/board-fighting/provider")) || host == "www.one-piexel.gg";
}
}
