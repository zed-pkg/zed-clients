defmodule ZedPkgClientTest do
  use ExUnit.Case, async: true

  test "rejects credentials in the registry URL" do
    assert_raise ArgumentError, fn -> ZedPkgClient.new(registry_url: "https://user:pass@example.com") end
  end

  test "accepts an absolute HTTP URL" do
    assert %ZedPkgClient{} = ZedPkgClient.new(registry_url: "http://localhost:8080/api/")
  end

  test "a token needs HTTPS or this machine" do
    for url <- ["http://10.0.0.5", "http://127.300.1.1", "http://registry", "http://r.internal"] do
      assert_raise ArgumentError, fn -> ZedPkgClient.new(registry_url: url, token: "t") end
      assert %ZedPkgClient{} = ZedPkgClient.new(registry_url: url)

      assert %ZedPkgClient{} =
               ZedPkgClient.new(registry_url: url, token: "t", allow_insecure_transport: true)
    end

    for url <- ["http://localhost:8080", "http://127.0.0.1:8080", "http://[::1]:8080"] do
      assert %ZedPkgClient{} = ZedPkgClient.new(registry_url: url, token: "t")
    end
  end

  test "redacts bearer tokens from struct inspection" do
    secret = "den-3450-test-token"
    rendered = inspect(ZedPkgClient.new(token: secret))

    refute rendered =~ secret
    refute rendered =~ "token:"
    assert rendered =~ "ZedPkgClient"
  end
end
