//! A token needs HTTPS, or a registry on this machine.

use zed_client::{Client, Error};

fn claim(base: &str, allowed: bool) -> Error {
    let client = Client::new(base).unwrap().with_token("token");
    let client = client.with_insecure_transport(allowed);
    // Nothing listens on this port, so a request that is made fails.
    client.claim_org("acme").unwrap_err()
}

#[test]
fn a_token_needs_https_or_this_machine() {
    for base in ["http://10.0.0.5", "http://registry", "http://r.internal"] {
        let error = claim(base, false);
        assert!(matches!(error, Error::InsecureTransport), "{base}: {error}");
    }
    for base in ["http://localhost:1", "http://127.0.0.1:1", "http://[::1]:1"] {
        let error = claim(base, false);
        assert!(matches!(error, Error::Http(_)), "{base}: {error}");
    }
    let error = claim("http://r.localhost:1", true);
    assert!(matches!(error, Error::Http(_)), "{error}");
}
