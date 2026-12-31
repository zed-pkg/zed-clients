//! The only test in this file, because it changes the environment.

use std::io::{Read, Write};
use std::net::TcpListener;

#[test]
fn a_registry_on_this_machine_is_reached_without_the_proxy() {
    let proxy = TcpListener::bind("127.0.0.1:0").unwrap();
    let proxy_address = proxy.local_addr().unwrap();
    let registry = TcpListener::bind("127.0.0.1:0").unwrap();
    let registry_address = registry.local_addr().unwrap();
    for name in ["HTTP_PROXY", "http_proxy", "ALL_PROXY"] {
        // SAFETY: no other thread is running yet.
        unsafe { std::env::set_var(name, format!("http://{proxy_address}")) };
    }
    let answer = |listener: TcpListener, status: &'static str| {
        std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let _ = stream.read(&mut [0_u8; 4096]).unwrap();
            write!(
                stream,
                "HTTP/1.1 {status}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
            )
            .unwrap();
        })
    };
    // Neither thread is joined: only one of the two gets a visitor.
    answer(proxy, "502 Bad Gateway");
    answer(registry, "404 Not Found");
    let client = zed_client::Client::new(format!("http://{registry_address}"))
        .unwrap()
        .with_token("local");
    let error = client.claim_org("acme").unwrap_err().to_string();
    assert!(error.contains("404"), "{error}");
}
