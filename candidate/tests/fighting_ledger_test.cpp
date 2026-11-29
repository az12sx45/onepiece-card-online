#include "../native/po_fighting_ledger.h"
#include <iostream>
static unsigned checks=0;
#define CHECK(test) do {++checks;if(!(test)){std::cerr << "FAIL line " << __LINE__ << "\n";return 1;}} while(false)
int main() {
    using namespace po_fighting;
    EventLedger ledger;Binding first{"event","match","nonce-1"},second{"event","match","nonce-2"};
    CHECK(ledger.open(first));CHECK(!ledger.open(second));CHECK(ledger.push("ready"));
    CHECK(ledger.poll(second).empty());CHECK(ledger.poll(first)==std::vector<std::string>{"ready"});CHECK(ledger.poll(first).empty());
    ledger.close("closed-1");CHECK(!ledger.active());CHECK(ledger.open(second));
    CHECK(ledger.push("new-ready"));CHECK(ledger.poll(first)==std::vector<std::string>{"closed-1"});
    CHECK(ledger.active());CHECK(ledger.poll(first).empty());CHECK(ledger.poll(second)==std::vector<std::string>{"new-ready"});
    CHECK(ledger.poll({"wrong-event","match","nonce-2"}).empty());CHECK(ledger.poll({"event","wrong-match","nonce-2"}).empty());
    ledger.close("closed-2");CHECK(ledger.poll(second)==std::vector<std::string>{"closed-2"});
    CHECK(ledger.history_openings()==0);CHECK(ledger.open({"size","match","nonce"}));
    CHECK(ledger.push(std::string(maximum_json_bytes,'x')));CHECK(!ledger.push(std::string(maximum_json_bytes+1,'x')));
    ledger.close("closed-size");
    EventLedger bounded;
    for(unsigned i=0;i<10;++i){
        CHECK(bounded.open({"event","match","nonce-"+std::to_string(i)}));
        for(unsigned n=0;n<20;++n)CHECK(bounded.push(std::to_string(n)));
        bounded.close("closed-"+std::to_string(i));
        CHECK(bounded.history_openings()<=8);CHECK(bounded.history_messages()<=128);
    }
    CHECK(bounded.history_openings()==8);CHECK(bounded.history_messages()==128);
    CHECK(bounded.poll({"event","match","nonce-0"}).empty());CHECK(bounded.poll({"event","match","nonce-1"}).empty());
    auto retained=bounded.poll({"event","match","nonce-2"});CHECK(retained.size()==16);CHECK(retained.back()=="closed-2");
    CHECK(bounded.history_openings()==7);
    EventLedger overflow;Binding flood{"event","flood","nonce"};CHECK(overflow.open(flood));
    for(unsigned i=0;i<maximum_queue_entries;++i)CHECK(overflow.push("event-"+std::to_string(i)));
    CHECK(!overflow.push("viewer-overflow"));overflow.host_event("queue-error");overflow.close("closed-overflow");
    auto terminal=overflow.poll(flood);CHECK(terminal.size()==16);CHECK(terminal[14]=="queue-error");CHECK(terminal[15]=="closed-overflow");
    CHECK(!overflow.active());CHECK(overflow.open({"event","flood","fresh-nonce"}));CHECK(overflow.poll(flood).empty());
    std::cout << "PASS " << checks << " compiled native event-ledger checks\n";
}
