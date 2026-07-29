#!/usr/bin/env ruby
# frozen_string_literal: true

require "yaml"

ROOT = File.expand_path("..", __dir__)
source_name = ARGV[0] || "0709_唯一最新版_v3.yaml"
target_name = ARGV[1] || "clash-verge-0709_唯一最新版_v3.yaml"
SOURCE = File.expand_path(source_name, ROOT)
TARGET = File.expand_path(target_name, ROOT)

config = YAML.load_file(SOURCE)

# Router/OpenClash-only or Clash-Verge-managed runtime keys.
%w[
  external-controller
  external-ui
  external-ui-name
  external-ui-url
  secret
  port
  socks-port
  redir-port
  tproxy-port
  mixed-port
  authentication
  allow-lan
  bind-address
  ipv6
  mode
  log-level
  tun
].each { |key| config.delete(key) }

File.write(TARGET, YAML.dump(config), mode: "w", perm: 0o600)
puts TARGET
