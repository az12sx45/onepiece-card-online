#pragma once
#include "po_fighting_policy.h"
#include <deque>
#include <vector>
#include <utility>

namespace po_fighting {
struct Binding {
    std::string event_id, match_id, nonce;
    bool operator==(const Binding &other) const { return event_id==other.event_id && match_id==other.match_id && nonce==other.nonce; }
};
// Used directly by the iOS viewer. Closed openings remain independently pollable
// after scene disposal/reopen, bounded to8 openings *16 terminal messages.
class EventLedger {
    struct Opening { Binding binding; std::deque<std::string> messages; };
    bool running=false;
    Opening current;
    std::deque<Opening> history;
    static std::vector<std::string> drain(std::deque<std::string> &messages) {
        std::vector<std::string> result(messages.begin(),messages.end());messages.clear();return result;
    }
public:
    bool open(const Binding &binding) {
        if(running)return false;
        current=Opening{binding,{}};running=true;return true;
    }
    bool push(const std::string &message) {
        if(!running || message.size()>maximum_json_bytes || current.messages.size()>=maximum_queue_entries)return false;
        current.messages.push_back(message);return true;
    }
    void host_event(const std::string &message) {
        if(running && message.size()<=maximum_json_bytes && current.messages.size()<maximum_queue_entries+2)current.messages.push_back(message);
    }
    void close(const std::string &closed_message) {
        if(!running)return;
        host_event(closed_message);
        while(current.messages.size()>16)current.messages.pop_front();
        history.push_back(std::move(current));while(history.size()>8)history.pop_front();
        current=Opening{};running=false;
    }
    std::vector<std::string> poll(const Binding &binding) {
        if(running && current.binding==binding)return drain(current.messages);
        for(auto it=history.begin();it!=history.end();++it)if(it->binding==binding){auto result=drain(it->messages);history.erase(it);return result;}
        return {};
    }
    bool active() const {return running;}
    unsigned history_openings() const {return static_cast<unsigned>(history.size());}
    unsigned history_messages() const {unsigned count=0;for(const auto &opening:history)count+=static_cast<unsigned>(opening.messages.size());return count;}
};
}
