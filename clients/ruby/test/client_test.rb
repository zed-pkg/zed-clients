# frozen_string_literal: true

require "minitest/autorun"
require_relative "../lib/zed_pkg_client"

class ZedPkgClientTest < Minitest::Test
  def test_rejects_credentials_in_registry_url
    assert_raises(ArgumentError) { ZedPkg::Client.new(registry_url: "https://u:p@example.com") }
  end

  def test_accepts_https_registry_url
    assert_instance_of ZedPkg::Client, ZedPkg::Client.new(registry_url: "https://example.com/api/")
  end

  def test_a_token_needs_https_or_this_machine
    %w[http://10.0.0.5 http://127.300.1.1 http://registry http://r.internal].each do |url|
      assert_raises(ArgumentError) { ZedPkg::Client.new(registry_url: url, token: "t") }
      ZedPkg::Client.new(registry_url: url)
      ZedPkg::Client.new(registry_url: url, token: "t", allow_insecure_transport: true)
    end
    %w[http://localhost:8080 http://127.0.0.1:8080 http://[::1]:8080].each do |url|
      ZedPkg::Client.new(registry_url: url, token: "t")
    end
  end
end
