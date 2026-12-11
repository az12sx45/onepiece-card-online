//go:build js && wasm

package main

import (
	"fmt"
	"net"
	"sync"
	"syscall/js"
)

// Preserve the original engine handshake, frame sync, RNG and result rules.
// The viewer supplies one reliable, ordered channel that is already open.
func init() { voyageLink = openVoyageLink }

func openVoyageLink(host bool) (net.Conn, error) {
	transport := js.Global().Get("VoyageIkemenLink")
	if !transport.Truthy() || transport.Get("host").Bool() != host {
		return nil, fmt.Errorf("missing tournament connection")
	}
	game, wire := net.Pipe()
	inbox := make(chan []byte, 256)
	done := make(chan struct{})
	var once sync.Once
	terminate := func() { once.Do(func() { close(done); wire.Close() }) }
	receive := js.FuncOf(func(_ js.Value, args []js.Value) interface{} {
		if len(args) != 1 {
			terminate()
			return nil
		}
		if !args[0].InstanceOf(js.Global().Get("Uint8Array")) {
			terminate()
			return nil
		}
		n := args[0].Length()
		if n < 1 || n > 65536 {
			terminate()
			return nil
		}
		data := make([]byte, n)
		js.CopyBytesToGo(data, args[0])
		select {
		case <-done:
		case inbox <- data:
		default:
			terminate()
		}
		return nil
	})
	end := js.FuncOf(func(_ js.Value, _ []js.Value) interface{} { terminate(); return nil })
	transport.Call("attach", receive, end)
	go func() {
		defer terminate()
		for {
			select {
			case <-done:
				return
			case packet := <-inbox:
				if _, err := wire.Write(packet); err != nil {
					return
				}
			}
		}
	}()
	go func() {
		defer func() { terminate(); transport.Call("detach"); receive.Release(); end.Release() }()
		block := make([]byte, 16384)
		for {
			n, err := wire.Read(block)
			if err != nil {
				return
			}
			data := js.Global().Get("Uint8Array").New(n)
			js.CopyBytesToJS(data, block[:n])
			if !transport.Call("send", data).Bool() {
				return
			}
		}
	}()
	return game, nil
}
